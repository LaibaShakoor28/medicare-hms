from django.contrib.auth import get_user_model
from rest_framework import status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from config.permissions import ADMIN, ALL_ROLES, RoleBasedPermission

from .models import HospitalSetting
from .serializers import (
    ChangePasswordSerializer,
    HospitalSettingSerializer,
    LoginSerializer,
    ProfileUpdateSerializer,
    RegisterSerializer,
    UserAdminSerializer,
    UserSerializer,
)

User = get_user_model()


@api_view(["POST"])
@permission_classes([AllowAny])
def register(request):
    serializer = RegisterSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = serializer.save()
    token, _ = Token.objects.get_or_create(user=user)
    return Response({"token": token.key, "user": UserSerializer(user).data}, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([AllowAny])
def login(request):
    serializer = LoginSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = serializer.validated_data["user"]
    token, _ = Token.objects.get_or_create(user=user)
    return Response({"token": token.key, "user": UserSerializer(user).data})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def logout(request):
    Token.objects.filter(user=request.user).delete()  # the token stops working immediately
    return Response({"detail": "Logged out successfully."})


@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated])
def me(request):
    if request.method == "PATCH":
        s = ProfileUpdateSerializer(request.user, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
    return Response(UserSerializer(request.user).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def change_password(request):
    s = ChangePasswordSerializer(data=request.data, context={"request": request})
    s.is_valid(raise_exception=True)
    request.user.set_password(s.validated_data["new_password"])
    request.user.save()
    Token.objects.filter(user=request.user).delete()
    token = Token.objects.create(user=request.user)  # fresh token after password change
    return Response({"detail": "Password changed successfully.", "token": token.key})


class UserViewSet(viewsets.ModelViewSet):
    """Admin-only user management."""

    queryset = User.objects.all()
    serializer_class = UserAdminSerializer
    permission_classes = [RoleBasedPermission]
    role_map = {"*": [ADMIN]}
    search_fields = ["first_name", "last_name", "email"]
    filterset_fields = ["role", "is_active"]
    ordering_fields = ["first_name", "created_at", "role"]

    def destroy(self, request, *args, **kwargs):
        user = self.get_object()
        if user.pk == request.user.pk:
            return Response({"detail": "You cannot delete your own account."}, status=400)
        if user.role in ("DOCTOR", "PATIENT"):
            return Response(
                {"detail": "Doctors and patients are removed from their own pages. You can deactivate this account instead."},
                status=400,
            )
        user.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    def perform_update(self, serializer):
        if serializer.instance.pk == self.request.user.pk and serializer.validated_data.get("is_active") is False:
            from rest_framework.exceptions import ValidationError

            raise ValidationError({"is_active": "You cannot deactivate your own account."})
        serializer.save()


@api_view(["GET", "PUT"])
@permission_classes([IsAuthenticated])
def hospital_settings(request):
    obj = HospitalSetting.load()
    if request.method == "PUT":
        if request.user.role != ADMIN:
            return Response({"detail": "Only the administrator can change settings."}, status=403)
        s = HospitalSettingSerializer(obj, data=request.data)
        s.is_valid(raise_exception=True)
        s.save()
        return Response(s.data)
    return Response(HospitalSettingSerializer(obj).data)
