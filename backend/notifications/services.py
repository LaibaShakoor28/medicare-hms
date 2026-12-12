"""Helper functions that create in-app notifications (stored in the database)."""
from datetime import datetime, timedelta

from django.contrib.auth import get_user_model
from django.utils import timezone

from .models import Notification

User = get_user_model()


def notify(users, type_, title, message, link=""):
    """Create one Notification for every user in `users` (duplicates ignored)."""
    seen = set()
    rows = []
    for u in users:
        if u is None or u.pk in seen:
            continue
        seen.add(u.pk)
        rows.append(Notification(user=u, type=type_, title=title, message=message, link=link))
    Notification.objects.bulk_create(rows)


def staff_users():
    return list(User.objects.filter(role__in=["ADMIN", "RECEPTIONIST"], is_active=True))


def appointment_users(appointment):
    """The patient's and doctor's login accounts (either may be missing)."""
    return [appointment.patient.user, appointment.doctor.user]


def generate_reminders():
    """Create reminders for confirmed appointments that start within 24 hours.
    `reminder_sent` makes this safe to call many times (no duplicates)."""
    from appointments.models import Appointment

    now = datetime.now()
    limit = now + timedelta(hours=24)
    upcoming = Appointment.objects.filter(
        status="CONFIRMED", reminder_sent=False, date__gte=now.date(), date__lte=limit.date()
    ).select_related("patient__user", "doctor__user")
    count = 0
    for appt in upcoming:
        starts = datetime.combine(appt.date, appt.time)
        if now <= starts <= limit:
            when = f"{appt.date:%d %b %Y} at {appt.time:%H:%M}"
            notify(
                appointment_users(appt),
                Notification.Type.APPOINTMENT_REMINDER,
                "Appointment reminder",
                f"{appt.patient.full_name} has an appointment with {appt.doctor.full_name} on {when}.",
                f"/appointments/{appt.pk}",
            )
            appt.reminder_sent = True
            appt.save(update_fields=["reminder_sent"])
            count += 1
    return count
