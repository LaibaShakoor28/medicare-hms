from django.db.models import Q
from rest_framework import viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError

from config.permissions import ADMIN, DOCTOR, PATIENT, RoleBasedPermission

from .models import MedicalRecord
from .serializers import MedicalRecordSerializer


class MedicalRecordViewSet(viewsets.ModelViewSet):
    serializer_class = MedicalRecordSerializer
    permission_classes = [RoleBasedPermission]
    # Receptionists have NO access to clinical data.
    role_map = {
        "list": [ADMIN, DOCTOR, PATIENT],
        "retrieve": [ADMIN, DOCTOR, PATIENT],
        "create": [ADMIN, DOCTOR],
        "update": [ADMIN, DOCTOR],
        "partial_update": [ADMIN, DOCTOR],
        "destroy": [ADMIN],
    }
    filterset_fields = ["patient", "doctor", "appointment", "consultation_date"]
    search_fields = ["patient__full_name", "patient__patient_id", "diagnosis", "symptoms"]
    ordering_fields = ["consultation_date", "created_at"]

    def get_queryset(self):
        user = self.request.user
        qs = MedicalRecord.objects.select_related("patient", "doctor__user", "doctor__department")
        if user.role == DOCTOR:
            return qs.filter(Q(doctor__user=user) | Q(patient__appointments__doctor__user=user)).distinct()
        if user.role == PATIENT:
            return qs.filter(patient__user=user)
        return qs

    def get_serializer_context(self):
        """Doctors always write records as themselves (cannot impersonate another doctor)."""
        ctx = super().get_serializer_context()
        user = self.request.user
        if user.is_authenticated and user.role == DOCTOR and hasattr(user, "doctor_profile"):
            ctx["forced_doctor"] = user.doctor_profile
        return ctx

    def perform_create(self, serializer):
        forced = serializer.context.get("forced_doctor")
        if forced:
            serializer.save(doctor=forced)
        elif "doctor" in serializer.validated_data:
            serializer.save()
        else:
            raise ValidationError({"doctor": "Select a doctor."})

    def perform_update(self, serializer):
        if self.request.user.role == DOCTOR and serializer.instance.doctor.user_id != self.request.user.pk:
            raise PermissionDenied("You can only edit records that you created.")
        serializer.save()
