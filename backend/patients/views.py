from django.db.models import Q
from rest_framework import status, viewsets
from rest_framework.response import Response

from config.permissions import ADMIN, ALL_ROLES, DOCTOR, PATIENT, RECEPTIONIST, RoleBasedPermission

from .filters import PatientFilter
from .models import Patient
from .serializers import PatientSerializer


class PatientViewSet(viewsets.ModelViewSet):
    serializer_class = PatientSerializer
    permission_classes = [RoleBasedPermission]
    role_map = {
        "list": [ADMIN, RECEPTIONIST, DOCTOR],
        "retrieve": ALL_ROLES,
        "create": [ADMIN, RECEPTIONIST],
        "update": [ADMIN, RECEPTIONIST, PATIENT],
        "partial_update": [ADMIN, RECEPTIONIST, PATIENT],
        "destroy": [ADMIN],
    }
    filterset_class = PatientFilter
    search_fields = ["full_name", "patient_id", "phone", "email"]
    ordering_fields = ["full_name", "created_at", "date_of_birth"]

    def get_queryset(self):
        """Row-level security: each role only sees the patients it is allowed to see."""
        user = self.request.user
        qs = Patient.objects.all()
        if user.role in (ADMIN, RECEPTIONIST):
            return qs
        if user.role == DOCTOR:
            # A doctor sees only patients they have an appointment or a record with.
            return qs.filter(
                Q(appointments__doctor__user=user) | Q(medical_records__doctor__user=user)
            ).distinct()
        return qs.filter(user=user)  # patient: own profile only

    def destroy(self, request, *args, **kwargs):
        patient = self.get_object()
        account = patient.user
        patient.delete()
        if account:
            account.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
