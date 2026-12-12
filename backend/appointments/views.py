from datetime import date as date_cls

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from config.permissions import ADMIN, ALL_ROLES, DOCTOR, PATIENT, RECEPTIONIST, STAFF, RoleBasedPermission
from doctors.models import Doctor
from notifications.models import Notification
from notifications.services import notify, staff_users

from .filters import AppointmentFilter
from .models import Appointment
from .serializers import AppointmentSerializer, booked_times, generate_slots

S = Appointment.Status


class AppointmentViewSet(viewsets.ModelViewSet):
    serializer_class = AppointmentSerializer
    permission_classes = [RoleBasedPermission]
    role_map = {
        "list": ALL_ROLES,
        "retrieve": ALL_ROLES,
        "available_slots": ALL_ROLES,
        "create": [ADMIN, RECEPTIONIST, PATIENT],
        "update": [ADMIN, RECEPTIONIST],
        "partial_update": [ADMIN, RECEPTIONIST],
        "destroy": [ADMIN],
        "confirm": [ADMIN, RECEPTIONIST, DOCTOR],
        "reject": [ADMIN, RECEPTIONIST, DOCTOR],
        "complete": [ADMIN, RECEPTIONIST, DOCTOR],
        "cancel": ALL_ROLES,
    }
    filterset_class = AppointmentFilter
    search_fields = [
        "patient__full_name", "patient__patient_id",
        "doctor__user__first_name", "doctor__user__last_name", "reason",
    ]
    ordering_fields = ["date", "time", "created_at", "status"]

    # ---- row-level security -------------------------------------------------
    def get_queryset(self):
        user = self.request.user
        qs = Appointment.objects.select_related("patient", "doctor__user", "department")
        if user.role == DOCTOR:
            return qs.filter(doctor__user=user)
        if user.role == PATIENT:
            return qs.filter(patient__user=user)
        return qs

    # ---- create -------------------------------------------------------------
    def create(self, request, *args, **kwargs):
        data = request.data.copy()
        if request.user.role == PATIENT:
            profile = getattr(request.user, "patient_profile", None)
            if profile is None:
                raise ValidationError("Your account has no patient profile.")
            data["patient"] = profile.pk  # a patient can only book for themself
        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)

        # Patients' requests wait for approval; reception can confirm immediately.
        initial = S.CONFIRMED if request.user.role in STAFF and data.get("status") != S.PENDING else S.PENDING
        appt = serializer.save(status=initial)

        link = f"/appointments/{appt.pk}"
        when = f"{appt.date:%d %b %Y} at {appt.time:%H:%M}"
        msg = f"{appt.patient.full_name} with {appt.doctor.full_name} on {when}."
        recipients = [appt.doctor.user, appt.patient.user] + (staff_users() if request.user.role == PATIENT else [])
        notify([u for u in recipients if u and u.pk != request.user.pk],
               Notification.Type.APPOINTMENT_BOOKED, "Appointment booked", msg, link)
        return Response(self.get_serializer(appt).data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        appt = self.get_object()
        if appt.status not in (S.PENDING, S.CONFIRMED):
            raise ValidationError("Only pending or confirmed appointments can be rescheduled.")
        return super().update(request, *args, **kwargs)

    # ---- status workflow ----------------------------------------------------
    def _transition(self, request, allowed_from, new_status, ntype, title):
        appt = self.get_object()
        if appt.status not in allowed_from:
            names = ", ".join(s.label.lower() for s in allowed_from)
            raise ValidationError(f"Only {names} appointments can be changed this way (this one is {appt.get_status_display().lower()}).")
        appt.status = new_status
        appt.save(update_fields=["status", "updated_at"])
        when = f"{appt.date:%d %b %Y} at {appt.time:%H:%M}"
        msg = f"{appt.patient.full_name} with {appt.doctor.full_name} on {when} is now {appt.get_status_display().lower()}."
        recipients = [appt.patient.user, appt.doctor.user]
        if new_status == S.CANCELLED:
            recipients += staff_users()
        notify([u for u in recipients if u and u.pk != request.user.pk], ntype, title, msg, f"/appointments/{appt.pk}")
        return Response(self.get_serializer(appt).data)

    @action(detail=True, methods=["post"])
    def confirm(self, request, pk=None):
        return self._transition(request, [S.PENDING], S.CONFIRMED,
                                Notification.Type.APPOINTMENT_CONFIRMED, "Appointment confirmed")

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        return self._transition(request, [S.PENDING], S.REJECTED,
                                Notification.Type.APPOINTMENT_CANCELLED, "Appointment rejected")

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        return self._transition(request, [S.PENDING, S.CONFIRMED], S.CANCELLED,
                                Notification.Type.APPOINTMENT_CANCELLED, "Appointment cancelled")

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        appt = self.get_object()
        if appt.date > date_cls.today():
            raise ValidationError("An appointment cannot be completed before its scheduled date.")
        return self._transition(request, [S.CONFIRMED], S.COMPLETED,
                                Notification.Type.GENERAL, "Appointment completed")

    # ---- free slots for the booking form ---------------------------------------
    @action(detail=False, methods=["get"], url_path="available-slots")
    def available_slots(self, request):
        try:
            doctor = Doctor.objects.get(pk=request.query_params.get("doctor"))
            day = date_cls.fromisoformat(request.query_params.get("date", ""))
        except (Doctor.DoesNotExist, ValueError, TypeError):
            raise ValidationError("Provide a valid ?doctor=<id>&date=YYYY-MM-DD.")
        if not doctor.is_available or not doctor.works_on(day):
            return Response({"slots": [], "detail": f"{doctor.full_name} is not available on this day."})
        taken = booked_times(doctor, day)
        from datetime import datetime

        now = datetime.now()
        slots = []
        for t in generate_slots(doctor):
            past = day < now.date() or (day == now.date() and t <= now.time())
            slots.append({"time": t.strftime("%H:%M"), "available": t not in taken and not past})
        return Response({"slots": slots})
