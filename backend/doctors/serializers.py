from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers

from .models import WEEKDAYS, Doctor

User = get_user_model()


class DoctorSerializer(serializers.ModelSerializer):
    # Account fields: used when the admin adds a doctor (a login account is created too).
    # write_only: they live on the User model, so to_representation() adds them back below.
    first_name = serializers.CharField(max_length=75, write_only=True)
    last_name = serializers.CharField(max_length=75, write_only=True)
    email = serializers.EmailField(write_only=True)
    password = serializers.CharField(write_only=True, required=False)

    full_name = serializers.CharField(read_only=True)
    department_name = serializers.CharField(source="department.name", read_only=True)
    available_days_list = serializers.ListField(read_only=True, source="days_list")

    class Meta:
        model = Doctor
        fields = [
            "id", "first_name", "last_name", "email", "password", "full_name",
            "department", "department_name", "specialization", "qualification",
            "experience_years", "phone", "consultation_fee",
            "available_days", "available_days_list", "available_from", "available_to",
            "is_available", "bio", "created_at", "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at"]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["first_name"] = instance.user.first_name
        data["last_name"] = instance.user.last_name
        data["email"] = instance.user.email
        return data

    def validate_email(self, value):
        value = value.lower()
        qs = User.objects.filter(email__iexact=value)
        if self.instance:
            qs = qs.exclude(pk=self.instance.user_id)
        if qs.exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_available_days(self, value):
        days = [d.strip() for d in value.split(",") if d.strip()]
        if not days or any(d not in WEEKDAYS for d in days):
            raise serializers.ValidationError("Use weekday abbreviations such as Mon,Tue,Wed.")
        return ",".join(days)

    def validate(self, data):
        if self.instance is None:
            if not data.get("password"):
                raise serializers.ValidationError({"password": "Password is required for a new doctor."})
        if data.get("password"):
            validate_password(data["password"])
        start = data.get("available_from", getattr(self.instance, "available_from", None))
        end = data.get("available_to", getattr(self.instance, "available_to", None))
        if start and end and start >= end:
            raise serializers.ValidationError({"available_to": "End time must be after start time."})
        return data

    @transaction.atomic
    def create(self, validated):
        user = User.objects.create_user(
            email=validated.pop("email"),
            password=validated.pop("password"),
            first_name=validated.pop("first_name"),
            last_name=validated.pop("last_name"),
            phone=validated.get("phone", ""),
            role=User.Role.DOCTOR,
        )
        return Doctor.objects.create(user=user, **validated)

    @transaction.atomic
    def update(self, instance, validated):
        user = instance.user
        for field in ("first_name", "last_name", "email"):
            if field in validated:
                setattr(user, field, validated.pop(field))
        password = validated.pop("password", None)
        if password:
            user.set_password(password)
        if "phone" in validated:
            user.phone = validated["phone"]
        user.save()
        return super().update(instance, validated)
