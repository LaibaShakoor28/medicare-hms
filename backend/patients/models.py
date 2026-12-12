from datetime import date

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models

from doctors.models import phone_validator


def validate_not_future(value):
    if value > date.today():
        raise ValidationError("Date of birth cannot be in the future.")


class Patient(models.Model):
    class Gender(models.TextChoices):
        MALE = "M", "Male"
        FEMALE = "F", "Female"
        OTHER = "O", "Other"

    BLOOD_GROUPS = [(b, b) for b in ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]]

    # Optional login account (patients who registered themselves have one).
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="patient_profile",
    )
    patient_id = models.CharField(max_length=12, unique=True, null=True, blank=True, editable=False)
    full_name = models.CharField(max_length=150)
    date_of_birth = models.DateField(validators=[validate_not_future])
    gender = models.CharField(max_length=1, choices=Gender.choices)
    email = models.EmailField(unique=True, null=True, blank=True)
    phone = models.CharField(max_length=20, validators=[phone_validator])
    address = models.CharField(max_length=255)
    blood_group = models.CharField(max_length=3, choices=BLOOD_GROUPS, blank=True)
    emergency_contact_name = models.CharField(max_length=150)
    emergency_contact_phone = models.CharField(max_length=20, validators=[phone_validator])
    created_at = models.DateTimeField(auto_now_add=True)  # = registration date
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    @property
    def age(self):
        today = date.today()
        dob = self.date_of_birth
        return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        # Unique, human friendly ID such as PT-00007, built from the primary key.
        if not self.patient_id:
            self.patient_id = f"PT-{self.pk:05d}"
            super().save(update_fields=["patient_id"])

    def __str__(self):
        return f"{self.full_name} ({self.patient_id})"
