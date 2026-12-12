from django.db import models


class MedicalRecord(models.Model):
    patient = models.ForeignKey("patients.Patient", on_delete=models.CASCADE, related_name="medical_records")
    doctor = models.ForeignKey("doctors.Doctor", on_delete=models.PROTECT, related_name="medical_records")
    appointment = models.ForeignKey(
        "appointments.Appointment", on_delete=models.SET_NULL, null=True, blank=True, related_name="medical_records"
    )
    consultation_date = models.DateField()
    symptoms = models.TextField()
    diagnosis = models.TextField()
    treatment = models.TextField()
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-consultation_date", "-created_at"]

    def __str__(self):
        return f"Record of {self.patient.full_name} ({self.consultation_date})"
