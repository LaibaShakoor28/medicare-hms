from rest_framework import serializers

from .models import Department


class DepartmentSerializer(serializers.ModelSerializer):
    doctor_count = serializers.IntegerField(source="doctors.count", read_only=True)
    doctors = serializers.SerializerMethodField()

    class Meta:
        model = Department
        fields = ["id", "name", "description", "doctor_count", "doctors", "created_at", "updated_at"]
        read_only_fields = ["created_at", "updated_at"]

    def get_doctors(self, obj):
        return [
            {"id": d.pk, "full_name": d.full_name, "specialization": d.specialization, "is_available": d.is_available}
            for d in obj.doctors.select_related("user")
        ]

    def validate_name(self, value):
        value = value.strip()
        qs = Department.objects.filter(name__iexact=value)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("A department with this name already exists.")
        return value
