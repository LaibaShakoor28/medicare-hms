"""
Automated API tests for MediCare HMS.   Run with:   python manage.py test tests -v 2

The tests load the same demo data used by the app (seed_demo) and then call the REST API
exactly like the React frontend does.
"""
from datetime import date, timedelta
from decimal import Decimal
from io import StringIO

from django.core.management import call_command
from rest_framework.test import APITestCase

from appointments.models import Appointment
from billing.models import Bill
from departments.models import Department
from doctors.models import Doctor
from medical_records.models import MedicalRecord
from notifications.models import Notification
from patients.models import Patient

ADMIN = ("admin@medicare.test", "Admin@12345")
DOCTOR_CARDIO = ("dr.ayesha@medicare.test", "Doctor@12345")
DOCTOR_GENERAL = ("dr.fatima@medicare.test", "Doctor@12345")
DOCTOR_NEURO = ("dr.hamza@medicare.test", "Doctor@12345")
RECEPTION = ("reception@medicare.test", "Reception@123")
PATIENT1 = ("patient1@medicare.test", "Patient@12345")
PATIENT2 = ("patient2@medicare.test", "Patient@12345")


def working_day(offset=10):
    d = date.today() + timedelta(days=offset)
    while d.weekday() >= 5:
        d += timedelta(days=1)
    return d


class BaseAPITest(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_demo", stdout=StringIO())

    def login(self, creds):
        r = self.client.post("/api/auth/login/", {"email": creds[0], "password": creds[1]}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        self.client.credentials(HTTP_AUTHORIZATION="Token " + r.data["token"])
        return r.data

    def logout_client(self):
        self.client.credentials()

    def book(self, doctor, patient, day, hhmm="10:00", reason="Routine check"):
        return self.client.post("/api/appointments/", {
            "patient": patient.pk, "doctor": doctor.pk, "date": day.isoformat(), "time": hhmm, "reason": reason,
        }, format="json")


class SeedTests(BaseAPITest):
    def test_seed_counts_match_requirements(self):
        self.assertEqual(Department.objects.count(), 5)
        self.assertEqual(Doctor.objects.count(), 5)
        self.assertEqual(Patient.objects.count(), 15)
        self.assertEqual(Appointment.objects.count(), 10)
        self.assertGreaterEqual(MedicalRecord.objects.count(), 3)
        self.assertGreaterEqual(Bill.objects.count(), 3)


class AuthTests(BaseAPITest):
    payload = {
        "email": "new.patient@example.test", "password": "Str0ng!Pass99", "confirm_password": "Str0ng!Pass99",
        "first_name": "New", "last_name": "Patient", "phone": "0300-5551234", "date_of_birth": "1990-05-05",
        "gender": "M", "address": "1 Test Street", "blood_group": "A+",
        "emergency_contact_name": "Parent", "emergency_contact_phone": "0300-5554321",
    }

    def test_register_creates_patient_account_and_profile(self):
        r = self.client.post("/api/auth/register/", self.payload, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["user"]["role"], "PATIENT")
        self.assertIsNotNone(r.data["user"]["patient_pk"])
        patient = Patient.objects.get(pk=r.data["user"]["patient_pk"])
        self.assertTrue(patient.patient_id.startswith("PT-"))

    def test_register_notifies_staff(self):
        self.client.post("/api/auth/register/", self.payload, format="json")
        self.assertTrue(Notification.objects.filter(user__email=ADMIN[0], type="PATIENT_REGISTERED", message__contains="New Patient").exists())

    def test_register_rejects_duplicate_email_weak_password_mismatch(self):
        dup = {**self.payload, "email": PATIENT1[0]}
        self.assertEqual(self.client.post("/api/auth/register/", dup, format="json").status_code, 400)
        weak = {**self.payload, "password": "12345", "confirm_password": "12345"}
        r = self.client.post("/api/auth/register/", weak, format="json")
        self.assertEqual(r.status_code, 400)
        mismatch = {**self.payload, "confirm_password": "Different!Pass1"}
        r = self.client.post("/api/auth/register/", mismatch, format="json")
        self.assertIn("confirm_password", r.data["errors"])

    def test_register_validates_phone_and_dob(self):
        r = self.client.post("/api/auth/register/", {**self.payload, "phone": "abc"}, format="json")
        self.assertIn("phone", r.data["errors"])
        r = self.client.post("/api/auth/register/", {**self.payload, "date_of_birth": "2999-01-01"}, format="json")
        self.assertIn("date_of_birth", r.data["errors"])

    def test_login_success_and_failure(self):
        data = self.login(ADMIN)
        self.assertEqual(data["user"]["role"], "ADMIN")
        self.logout_client()
        r = self.client.post("/api/auth/login/", {"email": ADMIN[0], "password": "wrong"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("Incorrect", r.data["errors"]["non_field_errors"][0])

    def test_passwords_are_hashed(self):
        from accounts.models import User
        u = User.objects.get(email=ADMIN[0])
        self.assertNotEqual(u.password, ADMIN[1])
        self.assertTrue(u.password.startswith(("pbkdf2_", "argon2", "bcrypt", "scrypt")))

    def test_logout_invalidates_token(self):
        self.login(PATIENT1)
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 200)
        self.assertEqual(self.client.post("/api/auth/logout/").status_code, 200)
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 401)

    def test_protected_endpoints_require_login(self):
        for url in ["/api/patients/", "/api/doctors/", "/api/appointments/", "/api/bills/", "/api/reports/dashboard/"]:
            self.assertEqual(self.client.get(url).status_code, 401, url)

    def test_deactivated_user_cannot_login(self):
        from accounts.models import User
        User.objects.filter(email=PATIENT1[0]).update(is_active=False)
        r = self.client.post("/api/auth/login/", {"email": PATIENT1[0], "password": PATIENT1[1]}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_change_password(self):
        self.login(PATIENT1)
        r = self.client.post("/api/auth/change-password/", {
            "old_password": PATIENT1[1], "new_password": "Brand!New99pw", "confirm_password": "Brand!New99pw"}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        self.logout_client()
        r = self.client.post("/api/auth/login/", {"email": PATIENT1[0], "password": "Brand!New99pw"}, format="json")
        self.assertEqual(r.status_code, 200)


class RolePermissionTests(BaseAPITest):
    def test_patient_cannot_list_patients_or_manage_staff_data(self):
        self.login(PATIENT1)
        self.assertEqual(self.client.get("/api/patients/").status_code, 403)
        self.assertEqual(self.client.post("/api/departments/", {"name": "Hack"}, format="json").status_code, 403)
        self.assertEqual(self.client.get("/api/users/").status_code, 403)
        self.assertEqual(self.client.get("/api/reports/analytics/").status_code, 403)

    def test_receptionist_cannot_see_clinical_data(self):
        self.login(RECEPTION)
        self.assertEqual(self.client.get("/api/medical-records/").status_code, 403)
        self.assertEqual(self.client.get("/api/prescriptions/").status_code, 403)
        self.assertEqual(self.client.get("/api/reports/analytics/").status_code, 403)
        self.assertEqual(self.client.get("/api/users/").status_code, 403)

    def test_receptionist_can_do_front_desk_work(self):
        self.login(RECEPTION)
        self.assertEqual(self.client.get("/api/patients/").status_code, 200)
        self.assertEqual(self.client.get("/api/doctors/").status_code, 200)
        self.assertEqual(self.client.get("/api/bills/").status_code, 200)
        self.assertEqual(self.client.get("/api/appointments/").status_code, 200)

    def test_doctor_cannot_access_billing_or_edit_directory(self):
        self.login(DOCTOR_CARDIO)
        self.assertEqual(self.client.get("/api/bills/").status_code, 403)
        self.assertEqual(self.client.post("/api/doctors/", {}, format="json").status_code, 403)
        doc = Doctor.objects.get(user__email=DOCTOR_NEURO[0])
        self.assertEqual(self.client.patch(f"/api/doctors/{doc.pk}/", {"consultation_fee": "1"}, format="json").status_code, 403)

    def test_doctor_can_only_edit_own_availability_not_fee(self):
        self.login(DOCTOR_CARDIO)
        me = Doctor.objects.get(user__email=DOCTOR_CARDIO[0])
        r = self.client.patch(f"/api/doctors/{me.pk}/", {"consultation_fee": "1", "bio": "Updated bio"}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        me.refresh_from_db()
        self.assertEqual(me.bio, "Updated bio")
        self.assertEqual(me.consultation_fee, Decimal("3000.00"))  # fee untouched

    def test_patient_sees_only_own_data(self):
        self.login(PATIENT1)
        appts = self.client.get("/api/appointments/?page_size=100").data["results"]
        self.assertTrue(appts)
        mine = Patient.objects.get(user__email=PATIENT1[0])
        self.assertTrue(all(a["patient"] == mine.pk for a in appts))
        bills = self.client.get("/api/bills/").data["results"]
        self.assertTrue(all(b["patient"] == mine.pk for b in bills))
        other = Patient.objects.get(user__email=PATIENT2[0])
        self.assertEqual(self.client.get(f"/api/patients/{other.pk}/").status_code, 404)
        other_bill = Bill.objects.filter(patient=other).first()
        self.assertEqual(self.client.get(f"/api/bills/{other_bill.pk}/").status_code, 404)

    def test_doctor_sees_only_own_appointments_and_patients(self):
        self.login(DOCTOR_NEURO)
        appts = self.client.get("/api/appointments/?page_size=100").data["results"]
        me = Doctor.objects.get(user__email=DOCTOR_NEURO[0])
        self.assertTrue(appts)
        self.assertTrue(all(a["doctor"] == me.pk for a in appts))
        pats = self.client.get("/api/patients/?page_size=100").data["results"]
        self.assertLess(len(pats), 15)


class PatientCrudTests(BaseAPITest):
    data = {
        "full_name": "Test Patient", "date_of_birth": "1991-02-03", "gender": "F", "email": "tp@example.test",
        "phone": "0300-1112223", "address": "Somewhere 5", "blood_group": "B+",
        "emergency_contact_name": "Relative", "emergency_contact_phone": "0300-9998887",
    }

    def test_full_crud_cycle_and_generated_id(self):
        self.login(RECEPTION)
        r = self.client.post("/api/patients/", self.data, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        pk, pid = r.data["id"], r.data["patient_id"]
        self.assertRegex(pid, r"^PT-\d{5}$")
        self.assertIsInstance(r.data["age"], int)
        r = self.client.patch(f"/api/patients/{pk}/", {"address": "New Address 9"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["address"], "New Address 9")
        self.assertEqual(self.client.get(f"/api/patients/{pk}/").data["patient_id"], pid)
        # receptionist cannot delete, admin can
        self.assertEqual(self.client.delete(f"/api/patients/{pk}/").status_code, 403)
        self.login(ADMIN)
        self.assertEqual(self.client.delete(f"/api/patients/{pk}/").status_code, 204)
        self.assertFalse(Patient.objects.filter(pk=pk).exists())

    def test_validation_errors(self):
        self.login(RECEPTION)
        r = self.client.post("/api/patients/", {**self.data, "phone": "xx"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("phone", r.data["errors"])
        r = self.client.post("/api/patients/", {**self.data, "date_of_birth": "2999-01-01"}, format="json")
        self.assertIn("date_of_birth", r.data["errors"])
        r = self.client.post("/api/patients/", {**self.data, "email": "not-an-email"}, format="json")
        self.assertIn("email", r.data["errors"])
        r = self.client.post("/api/patients/", {k: v for k, v in self.data.items() if k != "full_name"}, format="json")
        self.assertIn("full_name", r.data["errors"])
        existing = Patient.objects.first()
        r = self.client.post("/api/patients/", {**self.data, "email": existing.email}, format="json")
        self.assertIn("email", r.data["errors"])

    def test_two_patients_without_email_allowed(self):
        self.login(RECEPTION)
        for n in ("A One", "B Two"):
            r = self.client.post("/api/patients/", {**self.data, "full_name": n, "email": ""}, format="json")
            self.assertEqual(r.status_code, 201, r.data)

    def test_search_filter_and_pagination(self):
        self.login(ADMIN)
        r = self.client.get("/api/patients/?search=Zainab")
        self.assertEqual(r.data["count"], 1)
        r = self.client.get("/api/patients/?search=PT-00003")
        self.assertEqual(r.data["results"][0]["full_name"], "Usman Tariq")
        r = self.client.get("/api/patients/?gender=F&page_size=100")
        self.assertTrue(all(p["gender"] == "F" for p in r.data["results"]))
        r = self.client.get("/api/patients/")
        self.assertEqual(len(r.data["results"]), 10)
        self.assertEqual(r.data["count"], 15)
        self.assertIsNotNone(r.data["next"])


class DoctorAndDepartmentTests(BaseAPITest):
    def test_admin_creates_doctor_with_login(self):
        self.login(ADMIN)
        dept = Department.objects.get(name="Neurology")
        r = self.client.post("/api/doctors/", {
            "first_name": "Omar", "last_name": "Farid", "email": "dr.omar@medicare.test", "password": "Doctor!Pass77",
            "department": dept.pk, "specialization": "Neurosurgeon", "phone": "0300-7770001",
            "consultation_fee": "4000", "available_days": "Mon,Wed,Fri",
        }, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.logout_client()
        self.login(("dr.omar@medicare.test", "Doctor!Pass77"))  # new doctor can log in
        me = self.client.get("/api/auth/me/").data
        self.assertEqual(me["role"], "DOCTOR")

    def test_doctor_validation(self):
        self.login(ADMIN)
        dept = Department.objects.first()
        base = {"first_name": "X", "last_name": "Y", "email": "x@y.test", "password": "Doctor!Pass77",
                "department": dept.pk, "specialization": "S", "phone": "0300-7770001", "consultation_fee": "100"}
        self.assertIn("consultation_fee", self.client.post("/api/doctors/", {**base, "consultation_fee": "-5"}, format="json").data["errors"])
        self.assertIn("available_days", self.client.post("/api/doctors/", {**base, "available_days": "Funday"}, format="json").data["errors"])
        self.assertIn("email", self.client.post("/api/doctors/", {**base, "email": DOCTOR_CARDIO[0]}, format="json").data["errors"])

    def test_cannot_delete_doctor_with_appointments(self):
        self.login(ADMIN)
        doc = Doctor.objects.get(user__email=DOCTOR_GENERAL[0])
        r = self.client.delete(f"/api/doctors/{doc.pk}/")
        self.assertEqual(r.status_code, 400)
        self.assertTrue(Doctor.objects.filter(pk=doc.pk).exists())

    def test_department_delete_only_when_safe(self):
        self.login(ADMIN)
        neuro = Department.objects.get(name="Neurology")
        self.assertEqual(self.client.delete(f"/api/departments/{neuro.pk}/").status_code, 400)
        r = self.client.post("/api/departments/", {"name": "Orthopedics", "description": "Bones and joints"}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(self.client.post("/api/departments/", {"name": "orthopedics"}, format="json").status_code, 400)  # duplicate
        self.assertEqual(self.client.delete(f"/api/departments/{r.data['id']}/").status_code, 204)

    def test_department_lists_assigned_doctors(self):
        self.login(PATIENT1)
        r = self.client.get("/api/departments/")
        cardio = next(d for d in r.data["results"] if d["name"] == "Cardiology")
        self.assertEqual(cardio["doctor_count"], 1)
        self.assertEqual(len(cardio["doctors"]), 1)


class AppointmentTests(BaseAPITest):
    def setUp(self):
        self.cardio = Doctor.objects.get(user__email=DOCTOR_CARDIO[0])
        self.p1 = Patient.objects.get(user__email=PATIENT1[0])
        self.p2 = Patient.objects.get(user__email=PATIENT2[0])
        self.day = working_day(10)

    def test_booking_and_double_booking_prevented(self):
        self.login(RECEPTION)
        r = self.book(self.cardio, self.p1, self.day, "10:00")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["status"], "CONFIRMED")
        # same doctor, same date + time, different patient -> rejected
        r2 = self.book(self.cardio, self.p2, self.day, "10:00")
        self.assertEqual(r2.status_code, 400)
        self.assertIn("already booked", r2.data["errors"]["time"][0])
        # different time works
        self.assertEqual(self.book(self.cardio, self.p2, self.day, "10:30").status_code, 201)

    def test_database_constraint_blocks_double_booking_too(self):
        from django.db import IntegrityError, transaction
        self.login(RECEPTION)
        self.book(self.cardio, self.p1, self.day, "11:00")
        with self.assertRaises(IntegrityError), transaction.atomic():
            Appointment.objects.create(patient=self.p2, doctor=self.cardio, department=self.cardio.department,
                                       date=self.day, time="11:00", reason="dup", status="PENDING")

    def test_cancelled_slot_can_be_rebooked(self):
        self.login(RECEPTION)
        appt = self.book(self.cardio, self.p1, self.day, "12:00").data
        self.assertEqual(self.client.post(f"/api/appointments/{appt['id']}/cancel/").status_code, 200)
        self.assertEqual(self.book(self.cardio, self.p2, self.day, "12:00").status_code, 201)

    def test_backend_date_and_time_validation(self):
        self.login(RECEPTION)
        past = date.today() - timedelta(days=1)
        self.assertIn("date", self.book(self.cardio, self.p1, past).data["errors"])
        saturday = self.day + timedelta(days=(5 - self.day.weekday()) % 7 or 7)
        self.assertEqual(saturday.weekday(), 5)
        r = self.book(self.cardio, self.p1, saturday)
        self.assertIn("date", r.data["errors"])
        self.assertIn("time", self.book(self.cardio, self.p1, self.day, "10:17").data["errors"])  # not a slot
        self.assertIn("time", self.book(self.cardio, self.p1, self.day, "06:00").data["errors"])  # before hours
        self.assertIn("date", self.book(self.cardio, self.p1, self.day + timedelta(days=400)).data["errors"])
        self.assertEqual(self.client.post("/api/appointments/", {"patient": self.p1.pk}, format="json").status_code, 400)

    def test_unavailable_doctor_cannot_be_booked(self):
        Doctor.objects.filter(pk=self.cardio.pk).update(is_available=False)
        self.login(RECEPTION)
        self.assertIn("doctor", self.book(self.cardio, self.p1, self.day).data["errors"])

    def test_patient_request_is_pending_and_forced_to_self(self):
        self.login(PATIENT1)
        # even if the patient tries to book for patient 2 the server forces their own profile
        r = self.book(self.cardio, self.p2, self.day, "14:00")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["status"], "PENDING")
        self.assertEqual(r.data["patient"], self.p1.pk)
        # staff + doctor get notified
        self.assertTrue(Notification.objects.filter(user=self.cardio.user, type="APPOINTMENT_BOOKED").exists())
        self.assertTrue(Notification.objects.filter(user__email=RECEPTION[0], type="APPOINTMENT_BOOKED").exists())

    def test_status_workflow_and_permissions(self):
        self.login(PATIENT1)
        appt = self.book(self.cardio, self.p1, self.day, "15:00").data
        url = f"/api/appointments/{appt['id']}"
        self.assertEqual(self.client.post(f"{url}/confirm/").status_code, 403)  # patient cannot approve
        self.login(DOCTOR_NEURO)  # other doctor does not even see it
        self.assertEqual(self.client.post(f"{url}/confirm/").status_code, 404)
        self.login(DOCTOR_CARDIO)
        r = self.client.post(f"{url}/confirm/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["status"], "CONFIRMED")
        self.assertEqual(self.client.post(f"{url}/confirm/").status_code, 400)  # cannot confirm twice
        self.assertEqual(self.client.post(f"{url}/reject/").status_code, 400)  # cannot reject a confirmed one
        self.assertTrue(Notification.objects.filter(user__email=PATIENT1[0], type="APPOINTMENT_CONFIRMED").exists())
        # completing a future appointment is not allowed
        self.assertEqual(self.client.post(f"{url}/complete/").status_code, 400)
        self.login(PATIENT1)
        self.assertEqual(self.client.post(f"{url}/cancel/").status_code, 200)

    def test_reject_flow(self):
        self.login(PATIENT1)
        appt = self.book(self.cardio, self.p1, self.day, "16:00").data
        self.login(RECEPTION)
        r = self.client.post(f"/api/appointments/{appt['id']}/reject/")
        self.assertEqual(r.data["status"], "REJECTED")

    def test_complete_todays_confirmed_appointment(self):
        todays = Appointment.objects.get(status="CONFIRMED", date=date.today(), patient=self.p1)
        self.login(DOCTOR_GENERAL)
        r = self.client.post(f"/api/appointments/{todays.pk}/complete/")
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data["status"], "COMPLETED")

    def test_available_slots_endpoint(self):
        self.login(RECEPTION)
        self.book(self.cardio, self.p1, self.day, "09:00")
        r = self.client.get(f"/api/appointments/available-slots/?doctor={self.cardio.pk}&date={self.day}")
        self.assertEqual(r.status_code, 200)
        slots = {s["time"]: s["available"] for s in r.data["slots"]}
        self.assertFalse(slots["09:00"])
        self.assertTrue(slots["09:30"])
        self.assertEqual(len(slots), 16)  # 09:00-17:00 in 30 minute steps
        self.assertEqual(self.client.get("/api/appointments/available-slots/").status_code, 400)

    def test_search_and_filters(self):
        self.login(ADMIN)
        r = self.client.get("/api/appointments/?search=Zainab&page_size=100")
        self.assertTrue(r.data["count"] >= 1)
        r = self.client.get("/api/appointments/?status=COMPLETED&page_size=100")
        self.assertEqual(r.data["count"], 5)
        today = date.today().isoformat()
        r = self.client.get(f"/api/appointments/?date_from={today}&date_to={today}")
        self.assertTrue(all(a["date"] == today for a in r.data["results"]))

    def test_reschedule_keeps_validation(self):
        self.login(RECEPTION)
        a = self.book(self.cardio, self.p1, self.day, "09:00").data
        b = self.book(self.cardio, self.p2, self.day, "09:30").data
        r = self.client.patch(f"/api/appointments/{b['id']}/", {"time": "09:00"}, format="json")
        self.assertEqual(r.status_code, 400)
        r = self.client.patch(f"/api/appointments/{b['id']}/", {"time": "13:00"}, format="json")
        self.assertEqual(r.status_code, 200, r.data)


class ClinicalTests(BaseAPITest):
    def setUp(self):
        self.doc = Doctor.objects.get(user__email=DOCTOR_CARDIO[0])
        self.p1 = Patient.objects.get(user__email=PATIENT1[0])  # has a past visit with cardio
        self.p5 = Patient.objects.get(user__email="patient5@medicare.test")  # never saw cardio

    def record(self, patient, **extra):
        data = {"patient": patient.pk, "consultation_date": date.today().isoformat(),
                "symptoms": "Cough", "diagnosis": "Bronchitis", "treatment": "Rest and fluids"}
        data.update(extra)
        return self.client.post("/api/medical-records/", data, format="json")

    def test_doctor_creates_record_for_own_patient(self):
        self.login(DOCTOR_CARDIO)
        r = self.record(self.p1)
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["doctor"], self.doc.pk)  # doctor forced to the logged-in doctor

    def test_record_requires_relationship_and_required_fields(self):
        self.login(DOCTOR_CARDIO)
        self.assertEqual(self.record(self.p5).status_code, 400)
        r = self.record(self.p1, diagnosis="")
        self.assertIn("diagnosis", r.data["errors"])
        r = self.record(self.p1, consultation_date="2999-01-01")
        self.assertIn("consultation_date", r.data["errors"])

    def test_patient_reads_own_records_only(self):
        self.login(PATIENT1)
        res = self.client.get("/api/medical-records/").data["results"]
        self.assertTrue(res)
        self.assertTrue(all(x["patient"] == self.p1.pk for x in res))
        self.assertEqual(self.client.post("/api/medical-records/", {}, format="json").status_code, 403)

    def test_doctor_cannot_edit_another_doctors_record(self):
        rec = MedicalRecord.objects.filter(doctor=self.doc).first()
        self.login(DOCTOR_CARDIO)
        self.assertEqual(self.client.patch(f"/api/medical-records/{rec.pk}/", {"notes": "Edited"}, format="json").status_code, 200)
        self.login(DOCTOR_NEURO)
        other_rec = MedicalRecord.objects.exclude(doctor__user__email=DOCTOR_NEURO[0]).first()
        r = self.client.patch(f"/api/medical-records/{other_rec.pk}/", {"notes": "Hack"}, format="json")
        self.assertIn(r.status_code, (403, 404))

    def test_prescription_with_multiple_medicines(self):
        self.login(DOCTOR_CARDIO)
        r = self.client.post("/api/prescriptions/", {
            "patient": self.p1.pk, "prescription_date": date.today().isoformat(), "notes": "Take care",
            "items": [
                {"medicine_name": "Aspirin", "dosage": "75 mg", "frequency": "Once daily", "duration": "30 days"},
                {"medicine_name": "Bisoprolol", "dosage": "5 mg", "frequency": "Once daily", "duration": "30 days", "instructions": "Morning"},
            ]}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(len(r.data["items"]), 2)
        pk = r.data["id"]
        # update replaces the medicine list
        r = self.client.patch(f"/api/prescriptions/{pk}/", {"items": [
            {"medicine_name": "Aspirin", "dosage": "75 mg", "frequency": "Once daily", "duration": "60 days"}]}, format="json")
        self.assertEqual(len(r.data["items"]), 1)

    def test_prescription_validation(self):
        self.login(DOCTOR_CARDIO)
        base = {"patient": self.p1.pk, "prescription_date": date.today().isoformat()}
        r = self.client.post("/api/prescriptions/", {**base, "items": []}, format="json")
        self.assertIn("items", r.data["errors"])
        r = self.client.post("/api/prescriptions/", {**base, "items": [{"medicine_name": "X"}]}, format="json")
        self.assertEqual(r.status_code, 400)
        r = self.client.post("/api/prescriptions/", {**base, "patient": self.p5.pk, "items": [
            {"medicine_name": "X", "dosage": "1", "frequency": "1", "duration": "1"}]}, format="json")
        self.assertEqual(r.status_code, 400)


class BillingTests(BaseAPITest):
    def setUp(self):
        self.p = Patient.objects.get(user__email=PATIENT1[0])

    def make_bill(self):
        return self.client.post("/api/bills/", {
            "patient": self.p.pk,
            "items": [
                {"description": "Consultation", "quantity": 1, "unit_price": "3000.00"},
                {"description": "Blood test", "quantity": 2, "unit_price": "750.50"},
            ]}, format="json")

    def test_total_calculation_and_invoice_number(self):
        self.login(RECEPTION)
        r = self.make_bill()
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(Decimal(r.data["total_amount"]), Decimal("4501.00"))
        self.assertEqual(r.data["status"], "UNPAID")
        self.assertRegex(r.data["bill_number"], r"^INV-\d{5}$")
        self.assertEqual(Decimal(r.data["items"][1]["line_total"]), Decimal("1501.00"))

    def test_payment_status_flow(self):
        self.login(RECEPTION)
        bill = self.make_bill().data
        url = f"/api/bills/{bill['id']}"
        r = self.client.post(f"{url}/record-payment/", {"amount": "1000"}, format="json")
        self.assertEqual(r.data["status"], "PARTIAL")
        self.assertEqual(Decimal(r.data["balance"]), Decimal("3501.00"))
        self.assertEqual(self.client.post(f"{url}/record-payment/", {"amount": "99999"}, format="json").status_code, 400)
        self.assertEqual(self.client.post(f"{url}/record-payment/", {"amount": "-5"}, format="json").status_code, 400)
        r = self.client.post(f"{url}/mark-paid/")
        self.assertEqual(r.data["status"], "PAID")
        self.assertEqual(Decimal(r.data["balance"]), Decimal("0"))
        r = self.client.post(f"{url}/mark-unpaid/")
        self.assertEqual(r.data["status"], "UNPAID")

    def test_bill_validation(self):
        self.login(RECEPTION)
        r = self.client.post("/api/bills/", {"patient": self.p.pk, "items": []}, format="json")
        self.assertIn("items", r.data["errors"])
        r = self.client.post("/api/bills/", {"patient": self.p.pk, "items": [
            {"description": "X", "quantity": 1, "unit_price": "-10"}]}, format="json")
        self.assertEqual(r.status_code, 400)
        r = self.client.post("/api/bills/", {"patient": self.p.pk, "items": [
            {"description": "X", "quantity": 0, "unit_price": "10"}]}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_one_bill_per_appointment(self):
        appt = Appointment.objects.filter(patient=self.p, status="CONFIRMED").first()
        self.login(RECEPTION)
        item = [{"description": "Consultation", "quantity": 1, "unit_price": "1500"}]
        r = self.client.post("/api/bills/", {"patient": self.p.pk, "appointment": appt.pk, "items": item}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        r = self.client.post("/api/bills/", {"patient": self.p.pk, "appointment": appt.pk, "items": item}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_editing_items_recalculates_total(self):
        self.login(ADMIN)
        bill = self.make_bill().data
        r = self.client.patch(f"/api/bills/{bill['id']}/", {"items": [
            {"description": "Consultation", "quantity": 2, "unit_price": "1000"}]}, format="json")
        self.assertEqual(Decimal(r.data["total_amount"]), Decimal("2000.00"))

    def test_patient_can_view_but_not_change_bills(self):
        self.login(PATIENT1)
        self.assertEqual(self.client.get("/api/bills/").status_code, 200)
        self.assertEqual(self.client.post("/api/bills/", {}, format="json").status_code, 403)
        bill = Bill.objects.filter(patient=self.p).first()
        self.assertEqual(self.client.post(f"/api/bills/{bill.pk}/mark-paid/").status_code, 403)

    def test_seeded_bill_totals_match_items(self):
        for b in Bill.objects.all():
            self.assertEqual(b.total_amount, sum(i.quantity * i.unit_price for i in b.items.all()))


class ReportTests(BaseAPITest):
    def test_admin_dashboard_matches_database(self):
        self.login(ADMIN)
        d = self.client.get("/api/reports/dashboard/").data
        s = d["stats"]
        self.assertEqual(s["total_patients"], Patient.objects.count())
        self.assertEqual(s["total_doctors"], Doctor.objects.count())
        self.assertEqual(s["total_appointments"], Appointment.objects.count())
        self.assertEqual(s["total_departments"], Department.objects.count())
        self.assertEqual(s["pending_appointments"], Appointment.objects.filter(status="PENDING").count())
        from django.db.models import Sum
        agg = Bill.objects.aggregate(t=Sum("total_amount"), p=Sum("amount_paid"))
        self.assertEqual(Decimal(str(d["revenue"]["billed"])), agg["t"])
        self.assertEqual(Decimal(str(d["revenue"]["collected"])), agg["p"])
        self.assertEqual(len(d["appointments_chart"]), 6)
        from reports.views import last_months
        window_start = date(*last_months(6)[0], 1)
        self.assertEqual(sum(m["count"] for m in d["patients_chart"]),
                         Patient.objects.filter(created_at__date__gte=window_start).count())
        self.assertEqual(sum(m["count"] for m in d["patients_chart"]), 15)  # all seeded patients fall inside the window
        self.assertTrue(d["recent_activities"])

    def test_role_specific_dashboards(self):
        for creds, role in [(RECEPTION, "RECEPTIONIST"), (DOCTOR_GENERAL, "DOCTOR"), (PATIENT1, "PATIENT")]:
            self.login(creds)
            d = self.client.get("/api/reports/dashboard/").data
            self.assertEqual(d["role"], role)
            self.assertIn("stats", d)

    def test_doctor_dashboard_counts_only_own(self):
        self.login(DOCTOR_GENERAL)
        d = self.client.get("/api/reports/dashboard/").data["stats"]
        me = Doctor.objects.get(user__email=DOCTOR_GENERAL[0])
        self.assertEqual(d["completed_appointments"], Appointment.objects.filter(doctor=me, status="COMPLETED").count())

    def test_analytics(self):
        self.login(ADMIN)
        a = self.client.get("/api/reports/analytics/?months=12").data
        self.assertEqual(len(a["patient_registrations"]), 12)
        self.assertEqual(len(a["doctor_activity"]), 5)
        self.assertEqual(len(a["department_stats"]), 5)
        self.assertEqual(sum(x["count"] for x in a["appointment_status"]), a["summary"]["appointments"])
        self.assertEqual(sum(x["count"] for x in a["patient_registrations"]), 15)


class NotificationTests(BaseAPITest):
    def test_read_and_isolation(self):
        self.login(ADMIN)
        r = self.client.get("/api/notifications/")
        self.assertEqual(r.status_code, 200)
        n = r.data["results"][0]
        unread = self.client.get("/api/notifications/unread-count/").data["count"]
        self.assertGreater(unread, 0)
        self.assertEqual(self.client.post(f"/api/notifications/{n['id']}/read/").data["is_read"], True)
        self.assertEqual(self.client.get("/api/notifications/unread-count/").data["count"], unread - 1)
        self.client.post("/api/notifications/mark-all-read/")
        self.assertEqual(self.client.get("/api/notifications/unread-count/").data["count"], 0)
        # another user cannot touch admin's notification
        self.login(PATIENT2)
        self.assertEqual(self.client.post(f"/api/notifications/{n['id']}/read/").status_code, 404)

    def test_reminder_generation(self):
        from datetime import datetime, time as dtime
        from notifications.services import generate_reminders
        soon = datetime.now() + timedelta(hours=3)
        doc = Doctor.objects.get(user__email=DOCTOR_GENERAL[0])
        p = Patient.objects.get(user__email=PATIENT2[0])
        a = Appointment.objects.create(patient=p, doctor=doc, department=doc.department, date=soon.date(),
                                       time=dtime(soon.hour, 0) if soon.minute < 1 else dtime(soon.hour, 59 if soon.minute < 59 else 59),
                                       reason="Reminder test", status="CONFIRMED")
        # make sure it is in the future but < 24h
        if datetime.combine(a.date, a.time) <= datetime.now():
            a.time = (datetime.now() + timedelta(hours=1)).time().replace(second=0, microsecond=0)
            a.save()
        created = generate_reminders()
        self.assertGreaterEqual(created, 1)
        self.assertTrue(Notification.objects.filter(user=p.user, type="APPOINTMENT_REMINDER").exists())
        self.assertEqual(generate_reminders(), 0)  # no duplicates


class AdminUserTests(BaseAPITest):
    def test_admin_manages_receptionist_accounts(self):
        self.login(ADMIN)
        r = self.client.post("/api/users/", {"email": "desk2@medicare.test", "first_name": "Desk", "last_name": "Two",
                                              "role": "RECEPTIONIST", "password": "Desk!Pass1234"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        uid = r.data["id"]
        self.assertEqual(self.client.post("/api/users/", {"email": "d@d.test", "first_name": "D", "last_name": "D",
                                                          "role": "DOCTOR", "password": "Desk!Pass1234"}, format="json").status_code, 400)
        self.assertEqual(self.client.patch(f"/api/users/{uid}/", {"is_active": False}, format="json").status_code, 200)
        self.assertEqual(self.client.delete(f"/api/users/{uid}/").status_code, 204)
        me = self.client.get("/api/auth/me/").data
        self.assertEqual(self.client.delete(f"/api/users/{me['id']}/").status_code, 400)

    def test_settings_read_all_write_admin_only(self):
        self.login(PATIENT1)
        self.assertEqual(self.client.get("/api/settings/").status_code, 200)
        self.assertEqual(self.client.put("/api/settings/", {}, format="json").status_code, 403)
        self.login(ADMIN)
        r = self.client.put("/api/settings/", {"name": "City Care Hospital", "address": "1 Main Rd", "phone": "0421234567",
                                               "email": "hi@city.test", "currency": "PKR"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.client.get("/api/settings/").data["name"], "City Care Hospital")
