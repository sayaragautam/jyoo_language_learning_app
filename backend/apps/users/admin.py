from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import User


@admin.register(User)
class JyooUserAdmin(UserAdmin):
    list_display = ("id", "phone_number", "display_name", "learning_language", "avatar_mood", "has_completed_onboarding", "is_staff", "is_active")
    search_fields = ("phone_number", "display_name", "username", "learning_language")
    list_filter = ("has_completed_onboarding", "learning_language", "avatar_mood", "is_staff", "is_active")
    fieldsets = UserAdmin.fieldsets + (
        ("Jyoo profile", {"fields": ("phone_number", "display_name", "avatar_mood", "learning_language", "starting_level", "has_completed_onboarding")}),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        ("Jyoo profile", {"fields": ("phone_number", "display_name", "avatar_mood", "learning_language", "starting_level", "has_completed_onboarding")}),
    )
