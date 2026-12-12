from datetime import date

from rest_framework import serializers

from appointments.models import Appointment

from .models import MedicalRecord


def doctor_treated_patient(doctor, patient):
    """A doctor may only write records for patients they have a real appointment with."""
    return Appointment.objects.filter(doctor=doctor, patient=patient).exclude(
        status__in=["CANCELLED", "REJECTED"]
    ).exists()


class MedicalRecordSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_code = serializers.CharField(source="patient.patient_id", read_only=True)
    doctor_name = serializers.CharField(source="doctor.full_name", read_only=True)
    department_name = serializers.CharField(source="doctor.department.name", read_only=True)

    class Meta:
        model = MedicalRecord
        fields = [
            "id", "patient", "patient_name", "patient_code", "doctor", "doctor_name", "department_name",
            "appointment", "consultation_date", "symptoms", "diagnosis", "treatment", "notes",
            "created_at", "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at"]
        # `doctor` is filled in by the view for doctors, so it is not required in the request body.
        extra_kwargs = {"doctor": {"required": False}, "appointment": {"required": False, "allow_null": True}}

    def validate_consultation_date(self, value):
        if value > date.today():
            raise serializers.ValidationError("Consultation date cannot be in the future.")
        return value

    def validate_symptoms(self, value):
        if len(value.strip()) < 3:
            raise serializers.ValidationError("Please record the symptoms.")
        return value.strip()

    def validate_diagnosis(self, value):
        if len(value.strip()) < 3:
            raise serializers.ValidationError("Diagnosis is required.")
        return value.strip()

    def validate_treatment(self, value):
        if len(value.strip()) < 3:
            raise serializers.ValidationError("Treatment is required.")
        return value.strip()

    def validate(self, data):
        inst = self.instance
        patient = data.get("patient", getattr(inst, "patient", None))
        # A logged-in doctor always acts as themself (the view passes them in the context).
        doctor = self.context.get("forced_doctor") or data.get("doctor", getattr(inst, "doctor", None))
        if doctor is None:
            raise serializers.ValidationError({"doctor": "Select a doctor."})
        appt = data.get("appointment")
        if appt and (appt.patient_id != patient.pk or appt.doctor_id != doctor.pk):
            raise serializers.ValidationError({"appointment": "This appointment belongs to a different patient or doctor."})
        if inst is None and not doctor_treated_patient(doctor, patient):
            raise serializers.ValidationError(
                {"patient": "This doctor has no appointment with the selected patient, so a record cannot be created."}
            )
        return data
