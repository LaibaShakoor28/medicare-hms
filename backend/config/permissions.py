"""
Role-based access control (RBAC) used by every API view.

How it works (simple version for the viva):
  Each ViewSet declares a dictionary called `role_map`, for example
      role_map = {"list": [ADMIN, DOCTOR], "create": [ADMIN], "*": [ADMIN]}
  The key is the action name ("list", "create", "retrieve", "update", "destroy" or
  a custom action) and the value is the list of roles that may call it.
  "*" is the fallback for any action that is not listed.
  This check runs on the SERVER, so a user cannot bypass it by editing the React app.
"""
from rest_framework.permissions import BasePermission

ADMIN = "ADMIN"
DOCTOR = "DOCTOR"
RECEPTIONIST = "RECEPTIONIST"
PATIENT = "PATIENT"

STAFF = [ADMIN, RECEPTIONIST]
ALL_ROLES = [ADMIN, DOCTOR, RECEPTIONIST, PATIENT]


class RoleBasedPermission(BasePermission):
    message = "You do not have permission to perform this action."

    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated):
            return False
        role_map = getattr(view, "role_map", {})
        allowed = role_map.get(getattr(view, "action", None), role_map.get("*"))
        return allowed is not None and user.role in allowed
