from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    username = models.CharField(max_length=150, unique=True)
    phone_number = models.CharField(max_length=32, unique=True)
    display_name = models.CharField(max_length=120, blank=True)
    avatar_mood = models.CharField(max_length=32, default="delighted")
    learning_language = models.CharField(max_length=64, default="Nepalbhasa")
    starting_level = models.CharField(max_length=120, blank=True)
    has_completed_onboarding = models.BooleanField(default=False)
    must_change_password = models.BooleanField(default=False)

    REQUIRED_FIELDS = ["phone_number"]

    def __str__(self) -> str:
        return self.display_name or self.phone_number
