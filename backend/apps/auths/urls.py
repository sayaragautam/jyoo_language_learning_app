from django.urls import path

from . import views

urlpatterns = [
    path("send-otp/", views.send_otp),
    path("verify-otp/", views.verify_otp),
    path("login-password/", views.login_password),
    path("register-password/", views.register_password),
    path("set-password/", views.set_password),
    path("me/", views.me),
    path("complete-onboarding/", views.complete_onboarding),
    path("logout/", views.logout),
]
