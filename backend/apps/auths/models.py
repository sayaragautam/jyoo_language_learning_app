from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone


class OTPRequest(models.Model):
    phone_number = models.CharField(max_length=32, db_index=True)
    otp_hash = models.CharField(max_length=128)
    provider_response = models.JSONField(default=dict, blank=True)
    attempts = models.PositiveSmallIntegerField(default=0)
    is_used = models.BooleanField(default=False)
    expires_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)

    @classmethod
    def expiry_time(cls):
        return timezone.now() + timedelta(minutes=5)

    def is_valid(self) -> bool:
        return not self.is_used and timezone.now() <= self.expires_at and self.attempts < 5
