"""
Fill the database with realistic FICTIONAL demo data.

    python manage.py seed_demo            # seed (skips if data already exists)
    python manage.py seed_demo --reset    # wipe everything and seed again

All names, phone numbers and e-mails below are invented. No real patient data is used.
"""
from datetime import date, datetime, time, timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from accounts.models import HospitalSetting
from appointments.models import Appointment
from billing.models import Bill, BillItem
from departments.models import Department
from doctors.models import Doctor
from medical_records.models import MedicalRecord
from notifications.models import Notification
from notifications.services import notify
from patients.models import Patient
from prescriptions.models import Prescription, PrescriptionItem

User = get_user_model()

ADMIN_PASSWORD = "Admin@12345"
DOCTOR_PASSWORD = "Doctor@12345"
RECEPTION_PASSWORD = "Reception@123"
PATIENT_PASSWORD = "Patient@12345"

WEEKDAYS_ONLY = "Mon,Tue,Wed,Thu,Fri"
EVERY_DAY = "Mon,Tue,Wed,Thu,Fri,Sat,Sun"

DEPARTMENTS = [
    ("Cardiology", "Diagnosis and treatment of heart and blood-vessel conditions."),
    ("Neurology", "Disorders of the brain, spinal cord and nervous system."),
    ("Dermatology", "Skin, hair and nail conditions."),
    ("Pediatrics", "Medical care for infants, children and adolescents."),
    ("General Medicine", "First-line care and management of common adult illnesses."),
]

# (first, last, email, department, specialization, qualification, years, phone, fee, days, bio)
DOCTORS = [
    ("Ayesha", "Khan", "dr.ayesha@medicare.test", "Cardiology", "Interventional Cardiologist", "MBBS, FCPS (Cardiology)", 14, "0300-2000001", "3000", WEEKDAYS_ONLY, "Special interest in preventive cardiology and heart-failure management."),
    ("Hamza", "Malik", "dr.hamza@medicare.test", "Neurology", "Neurologist", "MBBS, MRCP (Neurology)", 11, "0300-2000002", "3500", WEEKDAYS_ONLY, "Treats migraine, epilepsy and movement disorders."),
    ("Sara", "Ahmed", "dr.sara@medicare.test", "Dermatology", "Consultant Dermatologist", "MBBS, FCPS (Dermatology)", 8, "0300-2000003", "2500", WEEKDAYS_ONLY, "Medical and cosmetic dermatology."),
    ("Bilal", "Raza", "dr.bilal@medicare.test", "Pediatrics", "Pediatrician", "MBBS, DCH", 9, "0300-2000004", "2000", WEEKDAYS_ONLY, "Child growth, vaccination and common childhood illnesses."),
    ("Fatima", "Noor", "dr.fatima@medicare.test", "General Medicine", "General Physician", "MBBS, MRCP", 6, "0300-2000005", "1500", EVERY_DAY, "Open seven days a week for general consultations."),
]

# (name, dob, gender, blood, address, emergency name, emergency phone, months_ago_registered)
PATIENTS = [
    ("Ali Hassan", "1985-03-14", "M", "B+", "House 21, Gulberg III, Lahore", "Nadia Hassan", "0301-3000001", 6),
    ("Zainab Siddiqui", "1992-07-22", "F", "O+", "45 Model Town, Lahore", "Imran Siddiqui", "0301-3000002", 6),
    ("Usman Tariq", "1978-11-02", "M", "A+", "Flat 8, Johar Town, Lahore", "Saima Tariq", "0301-3000003", 5),
    ("Maryam Farooq", "2016-05-30", "F", "AB+", "17 Cantt Road, Lahore", "Farooq Ahmad", "0301-3000004", 5),
    ("Hira Javed", "1999-01-18", "F", "O-", "Street 4, DHA Phase 5, Lahore", "Javed Iqbal", "0301-3000005", 4),
    ("Kamran Butt", "1969-09-09", "M", "B-", "88 Allama Iqbal Town, Lahore", "Rubina Butt", "0301-3000006", 4),
    ("Sana Mirza", "1990-12-25", "F", "A-", "3 Faisal Town, Lahore", "Adeel Mirza", "0301-3000007", 3),
    ("Danish Qureshi", "2005-04-12", "M", "O+", "12 Samanabad, Lahore", "Tahira Qureshi", "0301-3000008", 3),
    ("Rabia Anwar", "2019-08-03", "F", "B+", "56 Garden Town, Lahore", "Anwar Hussain", "0301-3000009", 3),
    ("Farhan Saeed", "1981-02-27", "M", "AB-", "9 Wapda Town, Lahore", "Mehwish Saeed", "0301-3000010", 2),
    ("Noor Fatima", "1996-06-16", "F", "A+", "74 Bahria Town, Lahore", "Shahid Noor", "0301-3000011", 2),
    ("Taha Rehman", "1974-10-05", "M", "O+", "21 Township, Lahore", "Ayesha Rehman", "0301-3000012", 1),
    ("Iqra Aslam", "2001-03-08", "F", "B+", "30 Mozang, Lahore", "Aslam Pervez", "0301-3000013", 1),
    ("Saad Imtiaz", "1988-08-19", "M", "A+", "5 Raiwind Road, Lahore", "Hina Imtiaz", "0301-3000014", 0),
    ("Amna Yousaf", "1995-11-30", "F", "O-", "63 Shadman, Lahore", "Yousaf Khan", "0301-3000015", 0),
]
PATIENTS_WITH_LOGIN = 5  # the first five patients get a login: patient1@medicare.test ... patient5@medicare.test


def on_working_day(d, every_day):
    """Move a date backwards until it is Mon-Fri (unless the doctor works every day)."""
    while not every_day and d.weekday() >= 5:
        d -= timedelta(days=1)
    return d


def next_working_day(d, every_day=False):
    while not every_day and d.weekday() >= 5:
        d += timedelta(days=1)
    return d


class Command(BaseCommand):
    help = "Create demo data (admin, doctors, receptionist, patients, appointments, records, prescriptions, bills)."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete ALL existing data first.")

    @transaction.atomic
    def handle(self, *args, **options):
        if options["reset"]:
            call_command("flush", "--no-input", verbosity=0)
        elif User.objects.exists():
            self.stdout.write(self.style.WARNING("Database already has data. Use --reset to wipe and re-seed."))
            return

        today = date.today()
        now = timezone.now()

        HospitalSetting.load()

        # ---------- users ----------
        User.objects.create_superuser(
            email="admin@medicare.test", password=ADMIN_PASSWORD, first_name="Hina", last_name="Sheikh", phone="0300-1000001"
        )
        reception = User.objects.create_user(
            email="reception@medicare.test", password=RECEPTION_PASSWORD, first_name="Rida", last_name="Aslam",
            phone="0300-1000002", role=User.Role.RECEPTIONIST,
        )

        # ---------- departments ----------
        depts = {n: Department.objects.create(name=n, description=d) for n, d in DEPARTMENTS}

        # ---------- doctors ----------
        doctors = []
        for first, last, email, dept, spec, qual, yrs, phone, fee, days, bio in DOCTORS:
            u = User.objects.create_user(email=email, password=DOCTOR_PASSWORD, first_name=first, last_name=last,
                                         phone=phone, role=User.Role.DOCTOR)
            doctors.append(Doctor.objects.create(
                user=u, department=depts[dept], specialization=spec, qualification=qual, experience_years=yrs,
                phone=phone, consultation_fee=Decimal(fee), available_days=days,
                available_from=time(9, 0), available_to=time(17, 0), bio=bio,
            ))
        cardio, neuro, derm, peds, general = doctors

        # ---------- patients ----------
        patients = []
        for i, (name, dob, gender, blood, addr, em_name, em_phone, months_ago) in enumerate(PATIENTS, start=1):
            first, last = name.split(" ", 1)
            user = None
            email = f"patient{i}@medicare.test"
            if i <= PATIENTS_WITH_LOGIN:
                user = User.objects.create_user(email=email, password=PATIENT_PASSWORD, first_name=first,
                                                last_name=last, phone=f"0302-400000{i}", role=User.Role.PATIENT)
            p = Patient.objects.create(
                user=user, full_name=name, date_of_birth=date.fromisoformat(dob), gender=gender,
                email=email if user else f"{first.lower()}.{last.lower().replace(' ', '')}@example.test",
                phone=f"0302-400{i:04d}", address=addr, blood_group=blood,
                emergency_contact_name=em_name, emergency_contact_phone=em_phone,
            )
            # spread registration dates over the last 6 months so the charts have a history
            registered = now - timedelta(days=22 * months_ago + (i % 5) * 2)
            Patient.objects.filter(pk=p.pk).update(created_at=registered)
            patients.append(p)

        # ---------- appointments (10) ----------
        # (patient idx, doctor, days from today, "HH:MM", status, reason)
        plan = [
            (0, cardio, -140, "10:00", "COMPLETED", "Chest discomfort when climbing stairs"),
            (1, neuro, -105, "11:00", "COMPLETED", "Recurring migraine headaches"),
            (2, derm, -70, "09:30", "COMPLETED", "Itchy rash on forearms"),
            (3, peds, -35, "14:00", "COMPLETED", "Fever and cough for three days"),
            (4, general, -6, "10:30", "COMPLETED", "Seasonal flu symptoms"),
            (0, general, 0, "15:00", "CONFIRMED", "Follow-up consultation"),
            (6, general, 0, "16:00", "PENDING", "Persistent back pain"),
            (1, cardio, 2, "09:00", "CONFIRMED", "Routine heart check-up"),
            (7, derm, 4, "10:00", "PENDING", "Acne treatment consultation"),
            (8, peds, 1, "11:30", "CANCELLED", "Vaccination review"),
        ]
        appts = []
        for pi, doc, offset, hhmm, status, reason in plan:
            every = doc.available_days == EVERY_DAY
            d = today + timedelta(days=offset)
            d = on_working_day(d, every) if offset < 0 else next_working_day(d, every)
            hh, mm = map(int, hhmm.split(":"))
            a = Appointment.objects.create(
                patient=patients[pi], doctor=doc, department=doc.department, date=d, time=time(hh, mm),
                reason=reason, status=status,
            )
            Appointment.objects.filter(pk=a.pk).update(created_at=now - timedelta(days=max(-offset, 0) + 3))
            appts.append(a)

        # ---------- medical records + prescriptions + bills for the 5 completed visits ----------
        clinical = [
            (0, "Chest tightness, mild shortness of breath on exertion", "Stable angina (suspected)",
             "Start low-dose aspirin and statin. ECG and stress test advised. Reduce salt and saturated fat.",
             [("Aspirin", "75 mg", "Once daily", "30 days", "Take after breakfast"),
              ("Atorvastatin", "20 mg", "Once daily at night", "30 days", "Avoid grapefruit juice")],
             [("ECG", 1, "800"), ("Lipid profile", 1, "1500")], 3000, "PAID"),
            (1, "Throbbing one-sided headache, light sensitivity, nausea", "Migraine without aura",
             "Prescribed acute and preventive medication. Keep a headache diary and avoid known triggers.",
             [("Sumatriptan", "50 mg", "At onset of headache", "10 tablets", "Maximum 2 tablets per day"),
              ("Propranolol", "40 mg", "Twice daily", "60 days", "Do not stop suddenly")],
             [("Neurological examination", 1, "1000")], 3500, "PAID"),
            (2, "Red, itchy, scaly patches on both forearms", "Contact dermatitis",
             "Topical corticosteroid and emollient. Avoid the suspected irritant (new detergent).",
             [("Hydrocortisone cream 1%", "Thin layer", "Twice daily", "10 days", "Apply on affected skin only"),
              ("Cetirizine", "10 mg", "Once daily at night", "7 days", "May cause drowsiness")],
             [("Skin patch test", 1, "1800")], 2500, "PARTIAL"),
            (3, "Fever, dry cough, runny nose for three days", "Viral upper respiratory tract infection",
             "Rest, fluids and fever control. Review if fever continues beyond five days.",
             [("Paracetamol syrup", "5 ml", "Every 6 hours if fever", "5 days", "Do not exceed 4 doses a day"),
              ("Oral rehydration salts", "1 sachet", "After loose stools / as needed", "5 days", "")],
             [], 2000, "UNPAID"),
            (4, "Sore throat, body aches, mild fever", "Seasonal influenza",
             "Supportive care and rest. Return if symptoms worsen.",
             [("Paracetamol", "500 mg", "Three times daily", "5 days", "After meals"),
              ("Vitamin C", "500 mg", "Once daily", "10 days", "")],
             [("Rapid flu test", 1, "1200")], 1500, "PAID"),
        ]
        for idx, symptoms, diagnosis, treatment, meds, extras, fee, pay_status in clinical:
            a = appts[idx]
            rec = MedicalRecord.objects.create(
                patient=a.patient, doctor=a.doctor, appointment=a, consultation_date=a.date,
                symptoms=symptoms, diagnosis=diagnosis, treatment=treatment,
                notes="Patient counselled about lifestyle and follow-up.",
            )
            presc = Prescription.objects.create(
                patient=a.patient, doctor=a.doctor, medical_record=rec, prescription_date=a.date,
                notes="Complete the full course. Contact the clinic if side effects appear.",
            )
            for name, dose, freq, dur, ins in meds:
                PrescriptionItem.objects.create(prescription=presc, medicine_name=name, dosage=dose,
                                                frequency=freq, duration=dur, instructions=ins)
            bill = Bill.objects.create(patient=a.patient, appointment=a, notes="Consultation and services")
            BillItem.objects.create(bill=bill, description="Consultation fee", quantity=1, unit_price=Decimal(fee))
            for desc, qty, price in extras:
                BillItem.objects.create(bill=bill, description=desc, quantity=qty, unit_price=Decimal(price))
            bill.recalculate()
            if pay_status == "PAID":
                bill.amount_paid = bill.total_amount
            elif pay_status == "PARTIAL":
                bill.amount_paid = (bill.total_amount / 2).quantize(Decimal("0.01"))
            bill.save()
            visit_dt = timezone.make_aware(datetime.combine(a.date, time(12, 0)))
            Bill.objects.filter(pk=bill.pk).update(created_at=visit_dt)
            MedicalRecord.objects.filter(pk=rec.pk).update(created_at=visit_dt)
            Prescription.objects.filter(pk=presc.pk).update(created_at=visit_dt)

        # one extra unpaid bill without a visit (e.g. walk-in lab test) for the receptionist demo
        walk_in = Bill.objects.create(patient=patients[9], notes="Walk-in laboratory services")
        BillItem.objects.create(bill=walk_in, description="Complete blood count (CBC)", quantity=1, unit_price=Decimal("900"))
        BillItem.objects.create(bill=walk_in, description="Blood sugar (fasting)", quantity=1, unit_price=Decimal("400"))
        walk_in.recalculate()
        walk_in.save()

        # ---------- a few notifications ----------
        admin = User.objects.get(email="admin@medicare.test")
        p1 = patients[0].user
        notify([admin, reception], Notification.Type.PATIENT_REGISTERED, "New patient registered",
               "Amna Yousaf (PT-00015) was registered at the front desk.", f"/patients/{patients[14].pk}")
        notify([admin, reception, general.user], Notification.Type.APPOINTMENT_BOOKED, "Appointment booked",
               "Sana Mirza has requested an appointment with Dr. Fatima Noor today at 16:00.", f"/appointments/{appts[6].pk}")
        notify([p1, general.user], Notification.Type.APPOINTMENT_CONFIRMED, "Appointment confirmed",
               "Ali Hassan's appointment with Dr. Fatima Noor today at 15:00 is confirmed.", f"/appointments/{appts[5].pk}")
        notify([patients[1].user, cardio.user], Notification.Type.APPOINTMENT_CONFIRMED, "Appointment confirmed",
               "Zainab Siddiqui's check-up with Dr. Ayesha Khan is confirmed.", f"/appointments/{appts[7].pk}")

        self.stdout.write(self.style.SUCCESS("Demo data created."))
        self.stdout.write(
            f"  Departments: {Department.objects.count()}  Doctors: {Doctor.objects.count()}  "
            f"Patients: {Patient.objects.count()}  Appointments: {Appointment.objects.count()}  "
            f"Records: {MedicalRecord.objects.count()}  Prescriptions: {Prescription.objects.count()}  "
            f"Bills: {Bill.objects.count()}"
        )
        self.stdout.write("  Logins:")
        self.stdout.write(f"    Admin        admin@medicare.test      / {ADMIN_PASSWORD}")
        self.stdout.write(f"    Doctor       dr.fatima@medicare.test  / {DOCTOR_PASSWORD}  (also dr.ayesha, dr.hamza, dr.sara, dr.bilal)")
        self.stdout.write(f"    Receptionist reception@medicare.test  / {RECEPTION_PASSWORD}")
        self.stdout.write(f"    Patient      patient1@medicare.test   / {PATIENT_PASSWORD}  (patient1 ... patient5)")
