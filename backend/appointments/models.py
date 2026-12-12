from django.db import models
from django.db.models import Q


class Appointment(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        CONFIRMED = "CONFIRMED", "Confirmed"
        COMPLETED = "COMPLETED", "Completed"
        CANCELLED = "CANCELLED", "Cancelled"
        REJECTED = "REJECTED", "Rejected"

    patient = models.ForeignKey("patients.Patient", on_delete=models.CASCADE, related_name="appointments")
    doctor = models.ForeignKey("doctors.Doctor", on_delete=models.PROTECT, related_name="appointments")
    department = models.ForeignKey("departments.Department", on_delete=models.PROTECT, related_name="appointments")
    date = models.DateField()
    time = models.TimeField()
    reason = models.TextField()
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    reminder_sent = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date", "-time"]
        constraints = [
            # DATABASE-LEVEL protection against double booking: one doctor can only have
            # one ACTIVE appointment (not cancelled / rejected) at the same date and time.
            models.UniqueConstraint(
                fields=["doctor", "date", "time"],
                condition=~Q(status__in=["CANCELLED", "REJECTED"]),
                name="unique_active_slot_per_doctor",
            )
        ]

    def __str__(self):
        return f"{self.patient.full_name} with {self.doctor.full_name} on {self.date} {self.time}"
