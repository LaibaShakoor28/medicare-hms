from rest_framework import serializers

from .models import Patient


class PatientSerializer(serializers.ModelSerializer):
    age = serializers.IntegerField(read_only=True)
    gender_display = serializers.CharField(source="get_gender_display", read_only=True)
    has_account = serializers.SerializerMethodField()
    registration_date = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = Patient
        fields = [
            "id", "patient_id", "full_name", "date_of_birth", "age", "gender", "gender_display",
            "email", "phone", "address", "blood_group", "emergency_contact_name",
            "emergency_contact_phone", "has_account", "registration_date", "updated_at",
        ]
        read_only_fields = ["patient_id", "updated_at"]

    def get_has_account(self, obj):
        return obj.user_id is not None

    def validate_email(self, value):
        return value or None  # empty string -> NULL so several patients can have no email

    def validate_full_name(self, value):
        value = value.strip()
        if len(value) < 3:
            raise serializers.ValidationError("Full name must be at least 3 characters.")
        return value
