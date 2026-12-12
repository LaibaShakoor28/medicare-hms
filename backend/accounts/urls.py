from django.urls import path

from . import views

# Mounted at /api/auth/
urlpatterns = [
    path("register/", views.register),
    path("login/", views.login),
    path("logout/", views.logout),
    path("me/", views.me),
    path("change-password/", views.change_password),
]
