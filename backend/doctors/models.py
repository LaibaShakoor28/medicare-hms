from django.conf import settings
from django.core.validators import MinValueValidator, RegexValidator
from django.db import models

phone_validator = RegexValidator(
    r"^\+?[0-9\- ]{7,15}$", "Enter a valid phone number (7-15 digits, may start with +)."
)

WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


class Doctor(models.Model):
    # One-to-one: every doctor profile belongs to exactly one login account.
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="doctor_profile"
    )
    department = models.ForeignKey(
        "departments.Department", on_delete=models.PROTECT, related_name="doctors"
    )
    specialization = models.CharField(max_length=120)
    qualification = models.CharField(max_length=200, blank=True)
    experience_years = models.PositiveSmallIntegerField(default=0)
    phone = models.CharField(max_length=20, validators=[phone_validator])
    consultation_fee = models.DecimalField(
        max_digits=10, decimal_places=2, validators=[MinValueValidator(0)]
    )
    # Availability: working days (e.g. "Mon,Tue,Wed") + working hours.
    available_days = models.CharField(max_length=40, default="Mon,Tue,Wed,Thu,Fri")
    available_from = models.TimeField(default="09:00")
    available_to = models.TimeField(default="17:00")
    is_available = models.BooleanField(default=True)
    bio = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["user__first_name", "user__last_name"]

    @property
    def full_name(self):
        return f"Dr. {self.user.full_name}"

    @property
    def days_list(self):
        return [d.strip() for d in self.available_days.split(",") if d.strip()]

    def works_on(self, date):
        return WEEKDAYS[date.weekday()] in self.days_list

    def __str__(self):
        return self.full_name
