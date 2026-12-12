from datetime import date

from django.db import transaction
from rest_framework import serializers

from medical_records.serializers import doctor_treated_patient

from .models import Prescription, PrescriptionItem


class PrescriptionItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = PrescriptionItem
        fields = ["id", "medicine_name", "dosage", "frequency", "duration", "instructions"]


class PrescriptionSerializer(serializers.ModelSerializer):
    items = PrescriptionItemSerializer(many=True)
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_code = serializers.CharField(source="patient.patient_id", read_only=True)
    patient_age = serializers.IntegerField(source="patient.age", read_only=True)
    patient_gender = serializers.CharField(source="patient.get_gender_display", read_only=True)
    doctor_name = serializers.CharField(source="doctor.full_name", read_only=True)
    doctor_specialization = serializers.CharField(source="doctor.specialization", read_only=True)
    department_name = serializers.CharField(source="doctor.department.name", read_only=True)

    class Meta:
        model = Prescription
        fields = [
            "id", "patient", "patient_name", "patient_code", "patient_age", "patient_gender",
            "doctor", "doctor_name", "doctor_specialization", "department_name",
            "medical_record", "prescription_date", "notes", "items", "created_at", "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at"]
        extra_kwargs = {"doctor": {"required": False}, "medical_record": {"required": False, "allow_null": True}}

    def validate_prescription_date(self, value):
        if value > date.today():
            raise serializers.ValidationError("Prescription date cannot be in the future.")
        return value

    def validate_items(self, items):
        if not items:
            raise serializers.ValidationError("Add at least one medicine.")
        return items

    def validate(self, data):
        inst = self.instance
        patient = data.get("patient", getattr(inst, "patient", None))
        doctor = self.context.get("forced_doctor") or data.get("doctor", getattr(inst, "doctor", None))
        if doctor is None:
            raise serializers.ValidationError({"doctor": "Select a doctor."})
        record = data.get("medical_record")
        if record and (record.patient_id != patient.pk):
            raise serializers.ValidationError({"medical_record": "This record belongs to a different patient."})
        if inst is None and not doctor_treated_patient(doctor, patient):
            raise serializers.ValidationError(
                {"patient": "This doctor has no appointment with the selected patient."}
            )
        return data

    @transaction.atomic
    def create(self, validated):
        items = validated.pop("items")
        prescription = Prescription.objects.create(**validated)
        PrescriptionItem.objects.bulk_create([PrescriptionItem(prescription=prescription, **i) for i in items])
        return prescription

    @transaction.atomic
    def update(self, instance, validated):
        items = validated.pop("items", None)
        instance = super().update(instance, validated)
        if items is not None:
            instance.items.all().delete()  # replace the medicine list
            PrescriptionItem.objects.bulk_create([PrescriptionItem(prescription=instance, **i) for i in items])
        return instance
