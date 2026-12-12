"""
Dashboard + analytics endpoints.  Every number comes from a database query (no fake data).

  GET /api/reports/dashboard/   -> statistics for the logged-in user's role
  GET /api/reports/analytics/   -> full reports (ADMIN only)
"""
from datetime import date, datetime, timedelta
from decimal import Decimal

from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncMonth
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from appointments.models import Appointment
from billing.models import Bill
from departments.models import Department
from doctors.models import Doctor
from medical_records.models import MedicalRecord
from patients.models import Patient
from prescriptions.models import Prescription


# ---------------------------------------------------------------- helpers --
def last_months(n):
    """List of (year, month) tuples for the last n months, oldest first."""
    today = date.today()
    y, m = today.year, today.month
    result = []
    for _ in range(n):
        result.append((y, m))
        m -= 1
        if m == 0:
            y, m = y - 1, 12
    return list(reversed(result))


def label(ym):
    return date(ym[0], ym[1], 1).strftime("%b %Y")


def monthly(qs, field, months, **aggregates):
    """Group a queryset by month and fill months with no data with zeros.
    Example: monthly(Patient.objects, 'created_at', 6, count=Count('id'))"""
    grouped = (
        qs.annotate(m=TruncMonth(field)).values("m").annotate(**aggregates).order_by("m")
    )
    lookup = {}
    for row in grouped:
        m = row["m"]
        m = m.date() if isinstance(m, datetime) else m
        lookup[(m.year, m.month)] = row
    series = []
    for ym in last_months(months):
        row = lookup.get(ym, {})
        item = {"month": f"{ym[0]}-{ym[1]:02d}", "label": label(ym)}
        for key in aggregates:
            value = row.get(key) or 0
            item[key] = float(value) if isinstance(value, Decimal) else value
        series.append(item)
    return series


def money(value):
    return float(value or 0)


def recent_activities(limit=8, patient=None):
    """Mix the latest events of several tables into one 'activity feed'."""
    events = []
    for a in Appointment.objects.select_related("patient", "doctor__user").order_by("-created_at")[:limit]:
        events.append({"type": "appointment", "time": a.created_at,
                       "text": f"Appointment booked: {a.patient.full_name} with {a.doctor.full_name} ({a.date:%d %b})",
                       "link": f"/appointments/{a.pk}"})
    for p in Patient.objects.order_by("-created_at")[:limit]:
        events.append({"type": "patient", "time": p.created_at,
                       "text": f"New patient registered: {p.full_name} ({p.patient_id})", "link": f"/patients/{p.pk}"})
    for b in Bill.objects.select_related("patient").order_by("-created_at")[:limit]:
        events.append({"type": "bill", "time": b.created_at,
                       "text": f"Invoice {b.bill_number} issued to {b.patient.full_name}", "link": f"/billing/{b.pk}"})
    for r in MedicalRecord.objects.select_related("patient", "doctor__user").order_by("-created_at")[:limit]:
        events.append({"type": "record", "time": r.created_at,
                       "text": f"Medical record added for {r.patient.full_name} by {r.doctor.full_name}",
                       "link": "/medical-records"})
    events.sort(key=lambda e: e["time"], reverse=True)
    return events[:limit]


def revenue_summary():
    agg = Bill.objects.aggregate(billed=Sum("total_amount"), collected=Sum("amount_paid"))
    billed, collected = agg["billed"] or Decimal("0"), agg["collected"] or Decimal("0")
    return {"billed": money(billed), "collected": money(collected), "outstanding": money(billed - collected)}


def appt_row(a):
    return {
        "id": a.pk, "patient_name": a.patient.full_name, "doctor_name": a.doctor.full_name,
        "department_name": a.department.name, "date": a.date.isoformat(), "time": a.time.strftime("%H:%M"),
        "status": a.status, "status_display": a.get_status_display(), "reason": a.reason,
    }


# -------------------------------------------------------------- dashboard --
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def dashboard(request):
    user = request.user
    today = date.today()
    appts = Appointment.objects.select_related("patient", "doctor__user", "department")

    if user.role == "ADMIN":
        return Response({
            "role": "ADMIN",
            "stats": {
                "total_patients": Patient.objects.count(),
                "total_doctors": Doctor.objects.count(),
                "total_appointments": Appointment.objects.count(),
                "today_appointments": Appointment.objects.filter(date=today).exclude(status__in=["CANCELLED", "REJECTED"]).count(),
                "total_departments": Department.objects.count(),
                "pending_appointments": Appointment.objects.filter(status="PENDING").count(),
            },
            "revenue": revenue_summary(),
            "appointments_chart": monthly(
                Appointment.objects, "date", 6,
                total=Count("id"),
                completed=Count("id", filter=Q(status="COMPLETED")),
                cancelled=Count("id", filter=Q(status__in=["CANCELLED", "REJECTED"])),
            ),
            "patients_chart": monthly(Patient.objects, "created_at", 6, count=Count("id")),
            "revenue_chart": monthly(Bill.objects, "created_at", 6, billed=Sum("total_amount"), collected=Sum("amount_paid")),
            "recent_activities": [{**e, "time": e["time"].isoformat()} for e in recent_activities()],
            "today_list": [appt_row(a) for a in appts.filter(date=today).exclude(status__in=["CANCELLED", "REJECTED"]).order_by("time")[:6]],
        })

    if user.role == "RECEPTIONIST":
        return Response({
            "role": "RECEPTIONIST",
            "stats": {
                "total_patients": Patient.objects.count(),
                "total_doctors": Doctor.objects.count(),
                "today_appointments": Appointment.objects.filter(date=today).exclude(status__in=["CANCELLED", "REJECTED"]).count(),
                "pending_appointments": Appointment.objects.filter(status="PENDING").count(),
                "unpaid_bills": Bill.objects.exclude(status="PAID").count(),
                "new_patients_this_month": Patient.objects.filter(created_at__year=today.year, created_at__month=today.month).count(),
            },
            "today_list": [appt_row(a) for a in appts.filter(date=today).exclude(status__in=["CANCELLED", "REJECTED"]).order_by("time")[:8]],
            "pending_list": [appt_row(a) for a in appts.filter(status="PENDING").order_by("date", "time")[:6]],
            "recent_activities": [{**e, "time": e["time"].isoformat()} for e in recent_activities(6)],
        })

    if user.role == "DOCTOR":
        mine = appts.filter(doctor__user=user)
        return Response({
            "role": "DOCTOR",
            "stats": {
                "today_appointments": mine.filter(date=today).exclude(status__in=["CANCELLED", "REJECTED"]).count(),
                "pending_appointments": mine.filter(status="PENDING").count(),
                "upcoming_appointments": mine.filter(date__gte=today, status="CONFIRMED").count(),
                "completed_appointments": mine.filter(status="COMPLETED").count(),
                "my_patients": Patient.objects.filter(appointments__doctor__user=user).distinct().count(),
                "records_written": MedicalRecord.objects.filter(doctor__user=user).count(),
            },
            "today_list": [appt_row(a) for a in mine.filter(date=today).exclude(status__in=["CANCELLED", "REJECTED"]).order_by("time")],
            "pending_list": [appt_row(a) for a in mine.filter(status="PENDING").order_by("date", "time")[:6]],
            "appointments_chart": monthly(mine, "date", 6, total=Count("id"),
                                          completed=Count("id", filter=Q(status="COMPLETED"))),
        })

    # PATIENT
    patient = getattr(user, "patient_profile", None)
    mine = appts.filter(patient=patient) if patient else appts.none()
    bills = Bill.objects.filter(patient=patient) if patient else Bill.objects.none()
    owed = sum((b.balance for b in bills), Decimal("0"))
    return Response({
        "role": "PATIENT",
        "stats": {
            "upcoming_appointments": mine.filter(date__gte=today, status__in=["PENDING", "CONFIRMED"]).count(),
            "completed_visits": mine.filter(status="COMPLETED").count(),
            "medical_records": MedicalRecord.objects.filter(patient=patient).count() if patient else 0,
            "prescriptions": Prescription.objects.filter(patient=patient).count() if patient else 0,
            "unpaid_bills": bills.exclude(status="PAID").count(),
            "outstanding_balance": money(owed),
        },
        "upcoming_list": [appt_row(a) for a in mine.filter(date__gte=today, status__in=["PENDING", "CONFIRMED"]).order_by("date", "time")[:5]],
        "recent_list": [appt_row(a) for a in mine.order_by("-date", "-time")[:5]],
    })


# -------------------------------------------------------------- analytics --
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def analytics(request):
    if request.user.role != "ADMIN":
        return Response({"detail": "Only the administrator can view reports."}, status=403)
    try:
        months = max(1, min(int(request.query_params.get("months", 6)), 24))
    except ValueError:
        months = 6

    first_day = date(*last_months(months)[0], 1)
    appts_in_range = Appointment.objects.filter(date__gte=first_day)

    # Appointment status distribution
    status_rows = appts_in_range.values("status").annotate(count=Count("id"))
    status_counts = {r["status"]: r["count"] for r in status_rows}
    status_distribution = [
        {"status": s.value, "label": s.label, "count": status_counts.get(s.value, 0)} for s in Appointment.Status
    ]

    # Doctor activity (+ revenue from bills linked to their appointments)
    doc_revenue = {
        r["appointment__doctor"]: r["total"]
        for r in Bill.objects.filter(appointment__isnull=False).values("appointment__doctor").annotate(total=Sum("total_amount"))
    }
    doctor_activity = []
    for d in Doctor.objects.select_related("user", "department").annotate(
        total=Count("appointments", filter=Q(appointments__date__gte=first_day)),
        completed=Count("appointments", filter=Q(appointments__date__gte=first_day, appointments__status="COMPLETED")),
        patients=Count("appointments__patient", distinct=True, filter=Q(appointments__date__gte=first_day)),
    ).order_by("-total"):
        doctor_activity.append({
            "id": d.pk, "doctor_name": d.full_name, "department": d.department.name,
            "appointments": d.total, "completed": d.completed, "patients": d.patients,
            "revenue": money(doc_revenue.get(d.pk)),
        })

    # Department statistics
    dept_revenue = {
        r["appointment__department"]: r["total"]
        for r in Bill.objects.filter(appointment__isnull=False).values("appointment__department").annotate(total=Sum("total_amount"))
    }
    department_stats = [
        {"id": d.pk, "department": d.name, "doctors": d.doctor_total, "appointments": d.appt_total,
         "revenue": money(dept_revenue.get(d.pk))}
        for d in Department.objects.annotate(
            doctor_total=Count("doctors", distinct=True),
            appt_total=Count("appointments", distinct=True, filter=Q(appointments__date__gte=first_day)),
        ).order_by("-appt_total")
    ]

    revenue = revenue_summary()
    return Response({
        "months": months,
        "summary": {
            "patients": Patient.objects.count(),
            "new_patients": Patient.objects.filter(created_at__date__gte=first_day).count(),
            "appointments": appts_in_range.count(),
            "completed_appointments": appts_in_range.filter(status="COMPLETED").count(),
            **revenue,
        },
        "patient_registrations": monthly(Patient.objects, "created_at", months, count=Count("id")),
        "appointments_monthly": monthly(
            Appointment.objects, "date", months,
            total=Count("id"),
            confirmed=Count("id", filter=Q(status="CONFIRMED")),
            completed=Count("id", filter=Q(status="COMPLETED")),
            cancelled=Count("id", filter=Q(status__in=["CANCELLED", "REJECTED"])),
        ),
        "appointment_status": status_distribution,
        "revenue_monthly": monthly(Bill.objects, "created_at", months, billed=Sum("total_amount"), collected=Sum("amount_paid")),
        "doctor_activity": doctor_activity,
        "department_stats": department_stats,
    })
