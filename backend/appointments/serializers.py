from datetime import datetime, timedelta

from django.db import IntegrityError
from rest_framework import serializers

from .models import Appointment

SLOT_MINUTES = 30  # every appointment lasts one 30-minute slot


def generate_slots(doctor):
    """All possible start times for a doctor, e.g. 09:00, 09:30 ... 16:30."""
    slots = []
    current = datetime.combine(datetime.today(), doctor.available_from)
    end = datetime.combine(datetime.today(), doctor.available_to)
    while current + timedelta(minutes=SLOT_MINUTES) <= end:
        slots.append(current.time())
        current += timedelta(minutes=SLOT_MINUTES)
    return slots


def booked_times(doctor, date, exclude_pk=None):
    qs = Appointment.objects.filter(doctor=doctor, date=date).exclude(status__in=["CANCELLED", "REJECTED"])
    if exclude_pk:
        qs = qs.exclude(pk=exclude_pk)
    return set(qs.values_list("time", flat=True))


class AppointmentSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_code = serializers.CharField(source="patient.patient_id", read_only=True)
    doctor_name = serializers.CharField(source="doctor.full_name", read_only=True)
    department_name = serializers.CharField(source="department.name", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    consultation_fee = serializers.DecimalField(source="doctor.consultation_fee", max_digits=10, decimal_places=2, read_only=True)
    has_bill = serializers.SerializerMethodField()

    class Meta:
        model = Appointment
        fields = [
            "id", "patient", "patient_name", "patient_code", "doctor", "doctor_name",
            "department", "department_name", "date", "time", "reason",
            "status", "status_display", "consultation_fee", "has_bill", "created_at", "updated_at",
        ]
        # Status is changed ONLY through the confirm / reject / cancel / complete actions,
        # so the rules about allowed transitions cannot be bypassed.
        read_only_fields = ["status", "created_at", "updated_at"]
        extra_kwargs = {"department": {"required": False}}
        # We write our own conflict check below, so disable DRF's automatic unique validators.
        validators = []

    def get_has_bill(self, obj):
        return obj.bills.exists()

    def validate_reason(self, value):
        if len(value.strip()) < 3:
            raise serializers.ValidationError("Please describe the reason for the visit.")
        return value.strip()

    def validate(self, data):
        inst = self.instance
        doctor = data.get("doctor", getattr(inst, "doctor", None))
        date = data.get("date", getattr(inst, "date", None))
        time = data.get("time", getattr(inst, "time", None))

        # Department defaults to the doctor's department.
        if "department" not in data or data["department"] is None:
            data["department"] = doctor.department
        elif data["department"].pk != doctor.department_id:
            raise serializers.ValidationError({"department": "This doctor does not belong to the selected department."})

        if not doctor.is_available:
            raise serializers.ValidationError({"doctor": "This doctor is currently not accepting appointments."})

        now = datetime.now()
        if date < now.date():
            raise serializers.ValidationError({"date": "The appointment date cannot be in the past."})
        if date > now.date() + timedelta(days=180):
            raise serializers.ValidationError({"date": "Appointments can only be booked up to 6 months ahead."})
        if date == now.date() and time <= now.time():
            raise serializers.ValidationError({"time": "This time has already passed today."})

        if not doctor.works_on(date):
            raise serializers.ValidationError(
                {"date": f"{doctor.full_name} is not available on {date:%A}. Working days: {doctor.available_days}."}
            )
        if time not in generate_slots(doctor):
            raise serializers.ValidationError(
                {"time": f"Choose a {SLOT_MINUTES}-minute slot between {doctor.available_from:%H:%M} and {doctor.available_to:%H:%M}."}
            )
        if time in booked_times(doctor, date, exclude_pk=inst.pk if inst else None):
            raise serializers.ValidationError(
                {"time": "This time slot is already booked for the selected doctor. Please choose another."}
            )
        return data

    def save(self, **kwargs):
        try:
            return super().save(**kwargs)
        except IntegrityError:
            # Two people clicking at the same moment: the database constraint catches it.
            raise serializers.ValidationError({"time": "This time slot was just booked by someone else."})
