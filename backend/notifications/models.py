from django.conf import settings
from django.db import models


class Notification(models.Model):
    class Type(models.TextChoices):
        APPOINTMENT_BOOKED = "APPOINTMENT_BOOKED", "Appointment booked"
        APPOINTMENT_CONFIRMED = "APPOINTMENT_CONFIRMED", "Appointment confirmed"
        APPOINTMENT_CANCELLED = "APPOINTMENT_CANCELLED", "Appointment cancelled"
        APPOINTMENT_REMINDER = "APPOINTMENT_REMINDER", "Appointment reminder"
        PATIENT_REGISTERED = "PATIENT_REGISTERED", "New patient registered"
        GENERAL = "GENERAL", "General"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    type = models.CharField(max_length=25, choices=Type.choices, default=Type.GENERAL)
    title = models.CharField(max_length=120)
    message = models.CharField(max_length=300)
    link = models.CharField(max_length=120, blank=True)  # front-end route to open, e.g. /appointments/5
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.title} -> {self.user}"
