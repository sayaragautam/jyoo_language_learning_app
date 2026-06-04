from django.db import models


class AIProviderConfig(models.Model):
    name = models.CharField(max_length=80, default="Production AI")
    is_active = models.BooleanField(default=False)
    gemini_api_key = models.CharField(max_length=255, blank=True)
    gemini_model = models.CharField(max_length=120, default="gemini-2.5-flash-lite")
    gemini_api_url = models.URLField(default="https://generativelanguage.googleapis.com/v1beta")
    crikk_tts_cookie = models.TextField(blank=True)
    crikk_tts_url = models.URLField(default="https://crikk.com/api/tts/guest")
    crikk_tts_voice = models.CharField(max_length=120, default="ne-NP-HemkalaNeural")
    notes = models.TextField(blank=True)
    updated_at = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "AI/TTS provider config"
        verbose_name_plural = "AI/TTS provider configs"
        ordering = ["-is_active", "-updated_at"]

    def __str__(self) -> str:
        return self.name

    @classmethod
    def active(cls):
        return cls.objects.filter(is_active=True).order_by("-updated_at").first()
