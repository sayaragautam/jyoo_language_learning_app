from django.contrib import admin

from .models import OTPRequest


@admin.register(OTPRequest)
class OTPRequestAdmin(admin.ModelAdmin):
    list_display = ("id", "phone_number", "is_used", "attempts", "expires_at", "created_at")
    search_fields = ("phone_number",)
    list_filter = ("is_used", "created_at", "expires_at")
    readonly_fields = ("otp_hash", "provider_response", "created_at")
