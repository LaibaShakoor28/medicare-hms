from decimal import Decimal, InvalidOperation

from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from config.permissions import ADMIN, PATIENT, RECEPTIONIST, STAFF, RoleBasedPermission

from .models import Bill
from .serializers import BillSerializer


class BillViewSet(viewsets.ModelViewSet):
    serializer_class = BillSerializer
    permission_classes = [RoleBasedPermission]
    role_map = {
        "list": STAFF + [PATIENT],
        "retrieve": STAFF + [PATIENT],
        "create": STAFF,
        "update": STAFF,
        "partial_update": STAFF,
        "destroy": [ADMIN],
        "mark_paid": STAFF,
        "mark_unpaid": STAFF,
        "record_payment": STAFF,
    }
    filterset_fields = ["status", "patient", "appointment"]
    search_fields = ["bill_number", "patient__full_name", "patient__patient_id"]
    ordering_fields = ["created_at", "total_amount", "status"]

    def get_queryset(self):
        qs = Bill.objects.select_related("patient", "appointment__doctor__user").prefetch_related("items")
        if self.request.user.role == PATIENT:
            return qs.filter(patient__user=self.request.user)
        return qs

    # ---- payment tracking ---------------------------------------------------
    @action(detail=True, methods=["post"], url_path="mark-paid")
    def mark_paid(self, request, pk=None):
        bill = self.get_object()
        bill.amount_paid = bill.total_amount
        bill.save()  # save() recalculates the status -> PAID
        return Response(self.get_serializer(bill).data)

    @action(detail=True, methods=["post"], url_path="mark-unpaid")
    def mark_unpaid(self, request, pk=None):
        bill = self.get_object()
        bill.amount_paid = Decimal("0.00")
        bill.save()  # -> UNPAID
        return Response(self.get_serializer(bill).data)

    @action(detail=True, methods=["post"], url_path="record-payment")
    def record_payment(self, request, pk=None):
        """Add a (possibly partial) payment, e.g. {"amount": "500.00"}."""
        bill = self.get_object()
        try:
            amount = Decimal(str(request.data.get("amount", "")))
        except InvalidOperation:
            raise ValidationError({"amount": "Enter a valid amount."})
        if amount <= 0:
            raise ValidationError({"amount": "Payment must be greater than zero."})
        if amount > bill.balance:
            raise ValidationError({"amount": f"Payment cannot exceed the outstanding balance ({bill.balance})."})
        bill.amount_paid += amount
        bill.save()  # -> PARTIAL or PAID
        return Response(self.get_serializer(bill).data)
