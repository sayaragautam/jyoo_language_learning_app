from django.contrib import admin

from .models import GameRuleConfig, LessonAttempt, LessonProgress, UserGameState


@admin.register(GameRuleConfig)
class GameRuleConfigAdmin(admin.ModelAdmin):
    list_display = ("name", "is_active", "max_lives", "life_refill_seconds", "default_lesson_points", "max_practice_award", "streak_grace_hours", "updated_at")
    list_filter = ("is_active",)
    list_editable = ("is_active",)
    readonly_fields = ("created_at", "updated_at")
    fieldsets = (
        ("Status", {"fields": ("name", "is_active", "notes")}),
        ("Hearts", {"fields": ("max_lives", "life_refill_seconds")}),
        ("Rewards", {"fields": ("default_lesson_points", "max_practice_award")}),
        ("Streaks", {"fields": ("streak_grace_hours",)}),
        ("Audit", {"fields": ("created_at", "updated_at")}),
    )

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        if obj.is_active:
            GameRuleConfig.objects.exclude(pk=obj.pk).update(is_active=False)


@admin.register(UserGameState)
class UserGameStateAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "points", "lives", "streak", "last_life_refill_at", "last_completed_at", "updated_at")
    search_fields = ("user__phone_number", "user__display_name")
    list_filter = ("streak", "lives")


@admin.register(LessonProgress)
class LessonProgressAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "lesson_id", "is_completed", "score", "completed_at")
    search_fields = ("user__phone_number", "lesson_id")
    list_filter = ("is_completed", "completed_at")


@admin.register(LessonAttempt)
class LessonAttemptAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "lesson_id", "status", "time_limit_seconds", "points_awarded", "started_at", "completed_at")
    search_fields = ("user__phone_number", "user__display_name", "lesson_id")
    list_filter = ("status", "started_at", "completed_at")
