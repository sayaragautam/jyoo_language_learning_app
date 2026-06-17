from django.conf import settings
from django.db import models


class UserGameState(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, related_name="game_state", on_delete=models.CASCADE)
    points = models.PositiveIntegerField(default=0)
    lives = models.PositiveSmallIntegerField(default=5)
    streak = models.PositiveIntegerField(default=1)
    last_life_refill_at = models.DateTimeField(null=True, blank=True)
    last_completed_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)


class GameRuleConfig(models.Model):
    name = models.CharField(max_length=80, default="Default rules")
    is_active = models.BooleanField(default=False)
    max_lives = models.PositiveSmallIntegerField(default=5)
    life_refill_seconds = models.PositiveIntegerField(default=14400)
    default_lesson_points = models.PositiveIntegerField(default=50)
    max_practice_award = models.PositiveIntegerField(default=100)
    streak_grace_hours = models.PositiveSmallIntegerField(default=48)
    notes = models.TextField(blank=True)
    updated_at = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "game rule config"
        verbose_name_plural = "game rule configs"
        ordering = ["-is_active", "-updated_at"]

    def __str__(self) -> str:
        return self.name

    @classmethod
    def active(cls):
        return cls.objects.filter(is_active=True).order_by("-updated_at").first()


class LessonProgress(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="lesson_progress", on_delete=models.CASCADE)
    lesson_id = models.CharField(max_length=64)
    is_completed = models.BooleanField(default=False)
    score = models.PositiveIntegerField(default=0)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = ("user", "lesson_id")


class LessonAttempt(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        COMPLETED = "completed", "Completed"
        EXPIRED = "expired", "Expired"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="lesson_attempts", on_delete=models.CASCADE)
    lesson_id = models.CharField(max_length=64)
    time_limit_seconds = models.PositiveSmallIntegerField(default=120)
    points_awarded = models.PositiveIntegerField(default=0)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.ACTIVE)
    started_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-started_at"]
