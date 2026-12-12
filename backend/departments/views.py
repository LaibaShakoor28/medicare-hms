from rest_framework import status, viewsets
from rest_framework.response import Response

from config.permissions import ADMIN, ALL_ROLES, RoleBasedPermission

from .models import Department
from .serializers import DepartmentSerializer


class DepartmentViewSet(viewsets.ModelViewSet):
    queryset = Department.objects.prefetch_related("doctors__user")
    serializer_class = DepartmentSerializer
    permission_classes = [RoleBasedPermission]
    # Everybody may read departments (patients need them to book); only admin changes them.
    role_map = {"list": ALL_ROLES, "retrieve": ALL_ROLES, "*": [ADMIN]}
    search_fields = ["name", "description"]
    ordering_fields = ["name", "created_at"]

    def destroy(self, request, *args, **kwargs):
        dept = self.get_object()
        # "Delete department when safe": refuse if doctors or appointments still use it.
        if dept.doctors.exists():
            return Response(
                {"detail": f"Cannot delete: {dept.doctors.count()} doctor(s) are assigned to this department."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if dept.appointments.exists():
            return Response(
                {"detail": "Cannot delete: this department has appointment history."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        dept.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
