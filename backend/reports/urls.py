from django.urls import path

from . import views

# Mounted at /api/reports/
urlpatterns = [
    path("dashboard/", views.dashboard),
    path("analytics/", views.analytics),
]
