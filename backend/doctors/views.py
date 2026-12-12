from rest_framework import status, viewsets
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from config.permissions import ADMIN, ALL_ROLES, DOCTOR, RoleBasedPermission

from .models import Doctor
from .serializers import DoctorSerializer

# Fields a doctor may change on their OWN profile (not fee / department).
DOCTOR_SELF_EDIT = {"available_days", "available_from", "available_to", "is_available", "bio", "phone", "qualification"}


class DoctorViewSet(viewsets.ModelViewSet):
    queryset = Doctor.objects.select_related("user", "department")
    serializer_class = DoctorSerializer
    permission_classes = [RoleBasedPermission]
    role_map = {
        "list": ALL_ROLES,
        "retrieve": ALL_ROLES,
        "partial_update": [ADMIN, DOCTOR],
        "*": [ADMIN],
    }
    filterset_fields = ["department", "is_available"]
    search_fields = ["user__first_name", "user__last_name", "specialization", "department__name"]
    ordering_fields = ["user__first_name", "consultation_fee", "experience_years"]

    def partial_update(self, request, *args, **kwargs):
        doctor = self.get_object()
        if request.user.role == DOCTOR:
            if doctor.user_id != request.user.pk:
                raise PermissionDenied("You can only edit your own profile.")
            request._full_data = {k: v for k, v in request.data.items() if k in DOCTOR_SELF_EDIT}
        return super().partial_update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        doctor = self.get_object()
        if doctor.appointments.exists() or doctor.medical_records.exists() or doctor.prescriptions.exists():
            return Response(
                {"detail": "This doctor has appointments or records and cannot be deleted. Mark the doctor as unavailable instead."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        doctor.user.delete()  # also deletes the Doctor profile (CASCADE)
        return Response(status=status.HTTP_204_NO_CONTENT)
