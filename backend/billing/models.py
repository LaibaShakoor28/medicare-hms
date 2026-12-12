from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models


class Bill(models.Model):
    class Status(models.TextChoices):
        UNPAID = "UNPAID", "Unpaid"
        PARTIAL = "PARTIAL", "Partially Paid"
        PAID = "PAID", "Paid"

    bill_number = models.CharField(max_length=14, unique=True, null=True, blank=True, editable=False)
    patient = models.ForeignKey("patients.Patient", on_delete=models.CASCADE, related_name="bills")
    appointment = models.ForeignKey(
        "appointments.Appointment", on_delete=models.SET_NULL, null=True, blank=True, related_name="bills"
    )
    total_amount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    amount_paid = models.DecimalField(
        max_digits=12, decimal_places=2, default=Decimal("0.00"), validators=[MinValueValidator(0)]
    )
    status = models.CharField(max_length=8, choices=Status.choices, default=Status.UNPAID)
    notes = models.CharField(max_length=255, blank=True)
    issued_date = models.DateField(auto_now_add=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    @property
    def balance(self):
        return self.total_amount - self.amount_paid

    def recalculate(self):
        """Total = sum of (quantity x unit price) of all items."""
        self.total_amount = sum((i.line_total for i in self.items.all()), Decimal("0.00"))

    def update_status(self):
        """Status is always derived from the money, so it can never be inconsistent."""
        if self.amount_paid <= 0:
            self.status = self.Status.UNPAID
        elif self.amount_paid >= self.total_amount:
            self.status = self.Status.PAID
        else:
            self.status = self.Status.PARTIAL

    def save(self, *args, **kwargs):
        self.update_status()
        super().save(*args, **kwargs)
        if not self.bill_number:
            self.bill_number = f"INV-{self.pk:05d}"
            super().save(update_fields=["bill_number"])

    def __str__(self):
        return f"{self.bill_number} - {self.patient.full_name}"


class BillItem(models.Model):
    bill = models.ForeignKey(Bill, on_delete=models.CASCADE, related_name="items")
    description = models.CharField(max_length=200)
    quantity = models.PositiveIntegerField(default=1, validators=[MinValueValidator(1)])
    unit_price = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(0)])

    @property
    def line_total(self):
        return self.quantity * self.unit_price

    def __str__(self):
        return f"{self.description} x{self.quantity}"
