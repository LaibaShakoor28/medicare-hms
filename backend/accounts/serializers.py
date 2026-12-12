from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers

from notifications.models import Notification
from notifications.services import notify, staff_users
from patients.models import Patient

from .models import HospitalSetting

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    """Read-only description of a user, returned after login and by /auth/me/."""

    full_name = serializers.CharField(read_only=True)
    patient_pk = serializers.SerializerMethodField()
    doctor_pk = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id", "email", "first_name", "last_name", "full_name", "role", "phone",
            "is_active", "patient_pk", "doctor_pk", "created_at",
        ]
        read_only_fields = fields

    def get_patient_pk(self, obj):
        p = getattr(obj, "patient_profile", None)
        return p.pk if p else None

    def get_doctor_pk(self, obj):
        d = getattr(obj, "doctor_profile", None)
        return d.pk if d else None


class RegisterSerializer(serializers.Serializer):
    """Self-registration. Always creates a PATIENT account + patient profile."""

    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    confirm_password = serializers.CharField(write_only=True)
    first_name = serializers.CharField(max_length=75)
    last_name = serializers.CharField(max_length=75)
    phone = serializers.RegexField(r"^\+?[0-9\- ]{7,15}$", error_messages={"invalid": "Enter a valid phone number."})
    date_of_birth = serializers.DateField()
    gender = serializers.ChoiceField(choices=Patient.Gender.choices)
    address = serializers.CharField(max_length=255)
    blood_group = serializers.ChoiceField(choices=Patient.BLOOD_GROUPS, required=False, allow_blank=True)
    emergency_contact_name = serializers.CharField(max_length=150)
    emergency_contact_phone = serializers.RegexField(
        r"^\+?[0-9\- ]{7,15}$", error_messages={"invalid": "Enter a valid phone number."}
    )

    def validate_email(self, value):
        value = value.lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_date_of_birth(self, value):
        from datetime import date

        if value > date.today():
            raise serializers.ValidationError("Date of birth cannot be in the future.")
        return value

    def validate(self, data):
        if data["password"] != data["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        validate_password(data["password"])
        return data

    @transaction.atomic
    def create(self, data):
        user = User.objects.create_user(
            email=data["email"],
            password=data["password"],
            first_name=data["first_name"],
            last_name=data["last_name"],
            phone=data["phone"],
            role=User.Role.PATIENT,
        )
        full_name = f"{data['first_name']} {data['last_name']}"
        fields = dict(
            full_name=full_name,
            date_of_birth=data["date_of_birth"],
            gender=data["gender"],
            phone=data["phone"],
            address=data["address"],
            blood_group=data.get("blood_group", ""),
            emergency_contact_name=data["emergency_contact_name"],
            emergency_contact_phone=data["emergency_contact_phone"],
        )
        # If reception already registered this person with the same e-mail, link instead of duplicating.
        existing = Patient.objects.filter(email__iexact=data["email"], user__isnull=True).first()
        if existing:
            for k, v in fields.items():
                setattr(existing, k, v)
            existing.user = user
            existing.save()
            patient = existing
        else:
            patient = Patient.objects.create(user=user, email=data["email"], **fields)
        notify(
            staff_users(),
            Notification.Type.PATIENT_REGISTERED,
            "New patient registered",
            f"{patient.full_name} ({patient.patient_id}) registered an account.",
            f"/patients/{patient.pk}",
        )
        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, data):
        user = authenticate(email=data["email"].lower(), password=data["password"])
        if user is None:
            raise serializers.ValidationError("Incorrect email or password.")
        if not user.is_active:
            raise serializers.ValidationError("This account has been deactivated. Contact the administrator.")
        data["user"] = user
        return data


class ProfileUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["first_name", "last_name", "phone"]


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField()
    new_password = serializers.CharField()
    confirm_password = serializers.CharField()

    def validate(self, data):
        user = self.context["request"].user
        if not user.check_password(data["old_password"]):
            raise serializers.ValidationError({"old_password": "Current password is incorrect."})
        if data["new_password"] != data["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        validate_password(data["new_password"], user)
        return data


class UserAdminSerializer(serializers.ModelSerializer):
    """Used by the admin 'Users' page. Admin can create ADMIN / RECEPTIONIST accounts here.
    Doctors are created on the Doctors page and patients on the Patients page."""

    password = serializers.CharField(write_only=True, required=False)
    full_name = serializers.CharField(read_only=True)

    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "full_name", "role", "phone", "is_active", "password", "created_at"]
        read_only_fields = ["id", "created_at"]

    def validate_role(self, value):
        if self.instance is None and value not in ("ADMIN", "RECEPTIONIST"):
            raise serializers.ValidationError(
                "Create doctors from the Doctors page and patients from the Patients page."
            )
        if self.instance is not None and value != self.instance.role:
            raise serializers.ValidationError("A user's role cannot be changed after creation.")
        return value

    def validate_email(self, value):
        qs = User.objects.filter(email__iexact=value)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value.lower()

    def validate(self, data):
        if self.instance is None and not data.get("password"):
            raise serializers.ValidationError({"password": "Password is required."})
        if data.get("password"):
            validate_password(data["password"])
        return data

    def create(self, validated):
        password = validated.pop("password")
        return User.objects.create_user(password=password, **validated)

    def update(self, instance, validated):
        password = validated.pop("password", None)
        for k, v in validated.items():
            setattr(instance, k, v)
        if password:
            instance.set_password(password)
        instance.save()
        return instance


class HospitalSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = HospitalSetting
        fields = ["name", "address", "phone", "email", "currency", "updated_at"]
        read_only_fields = ["updated_at"]
