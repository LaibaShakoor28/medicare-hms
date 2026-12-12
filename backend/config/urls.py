from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/", include("accounts.api_urls")),
    path("api/", include("departments.urls")),
    path("api/", include("doctors.urls")),
    path("api/", include("patients.urls")),
    path("api/", include("appointments.urls")),
    path("api/", include("medical_records.urls")),
    path("api/", include("prescriptions.urls")),
    path("api/", include("billing.urls")),
    path("api/", include("notifications.urls")),
    path("api/reports/", include("reports.urls")),
]
