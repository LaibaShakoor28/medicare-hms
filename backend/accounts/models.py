from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models


class UserManager(BaseUserManager):
    """Creates users that log in with an e-mail address instead of a username."""

    use_in_migrations = True

    def _create(self, email, password, **extra):
        if not email:
            raise ValueError("An email address is required.")
        email = self.normalize_email(email)
        user = self.model(email=email, **extra)
        user.set_password(password)  # password is HASHED here, never stored as plain text
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra):
        extra.setdefault("is_staff", False)
        extra.setdefault("is_superuser", False)
        return self._create(email, password, **extra)

    def create_superuser(self, email, password=None, **extra):
        extra.setdefault("is_staff", True)
        extra.setdefault("is_superuser", True)
        extra.setdefault("role", User.Role.ADMIN)
        return self._create(email, password, **extra)


class User(AbstractUser):
    """Custom user: e-mail login + a role (ADMIN / DOCTOR / RECEPTIONIST / PATIENT)."""

    class Role(models.TextChoices):
        ADMIN = "ADMIN", "Admin"
        DOCTOR = "DOCTOR", "Doctor"
        RECEPTIONIST = "RECEPTIONIST", "Receptionist"
        PATIENT = "PATIENT", "Patient"

    username = None  # we do not use usernames
    email = models.EmailField("email address", unique=True)
    role = models.CharField(max_length=15, choices=Role.choices, default=Role.PATIENT)
    phone = models.CharField(max_length=20, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["first_name", "last_name"]
    objects = UserManager()

    class Meta:
        ordering = ["first_name", "last_name"]

    @property
    def full_name(self):
        return f"{self.first_name} {self.last_name}".strip() or self.email

    def __str__(self):
        return f"{self.full_name} ({self.role})"


class HospitalSetting(models.Model):
    """One row only: hospital details shown on invoices and prescriptions
    and edited by the admin on the Settings page."""

    name = models.CharField(max_length=120, default="MediCare General Hospital")
    address = models.CharField(max_length=255, default="12 Health Avenue, Lahore, Pakistan")
    phone = models.CharField(max_length=30, default="+92 42 111 000 111")
    email = models.EmailField(default="info@medicare-hms.example")
    currency = models.CharField(max_length=8, default="PKR")
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def load(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return self.name
