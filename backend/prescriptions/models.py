from django.db import models


class Prescription(models.Model):
    patient = models.ForeignKey("patients.Patient", on_delete=models.CASCADE, related_name="prescriptions")
    doctor = models.ForeignKey("doctors.Doctor", on_delete=models.PROTECT, related_name="prescriptions")
    medical_record = models.ForeignKey(
        "medical_records.MedicalRecord", on_delete=models.SET_NULL, null=True, blank=True, related_name="prescriptions"
    )
    prescription_date = models.DateField()
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-prescription_date", "-created_at"]

    def __str__(self):
        return f"Prescription #{self.pk} for {self.patient.full_name}"


class PrescriptionItem(models.Model):
    """One medicine line inside a prescription (a prescription has many items)."""

    prescription = models.ForeignKey(Prescription, on_delete=models.CASCADE, related_name="items")
    medicine_name = models.CharField(max_length=150)
    dosage = models.CharField(max_length=80)
    frequency = models.CharField(max_length=80)
    duration = models.CharField(max_length=80)
    instructions = models.CharField(max_length=255, blank=True)

    def __str__(self):
        return f"{self.medicine_name} {self.dosage}"
