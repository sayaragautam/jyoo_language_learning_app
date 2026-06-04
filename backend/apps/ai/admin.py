from django import forms
from django.contrib import admin, messages
from django.forms import PasswordInput, Textarea

from .models import AIProviderConfig


class AIProviderConfigForm(forms.ModelForm):
    class Meta:
        model = AIProviderConfig
        fields = "__all__"
        widgets = {
            "gemini_api_key": PasswordInput(render_value=True),
            "crikk_tts_cookie": Textarea(attrs={"rows": 3}),
        }


@admin.register(AIProviderConfig)
class AIProviderConfigAdmin(admin.ModelAdmin):
    form = AIProviderConfigForm
    list_display = ("name", "is_active", "gemini_model", "has_gemini_key", "has_tts_cookie", "updated_at")
    list_filter = ("is_active", "gemini_model")
    search_fields = ("name", "gemini_model", "notes")
    readonly_fields = ("created_at", "updated_at", "secret_status")
    fieldsets = (
        ("Status", {"fields": ("name", "is_active", "notes", "secret_status")}),
        ("Gemini", {"fields": ("gemini_api_key", "gemini_model", "gemini_api_url")}),
        ("TTS", {"fields": ("crikk_tts_cookie", "crikk_tts_url", "crikk_tts_voice")}),
        ("Audit", {"fields": ("created_at", "updated_at")}),
    )

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        if obj.is_active:
            AIProviderConfig.objects.exclude(pk=obj.pk).update(is_active=False)
            messages.info(request, "This AI/TTS config is now the only active database config.")

    @admin.display(boolean=True, description="Gemini key")
    def has_gemini_key(self, obj):
        return bool(obj.gemini_api_key)

    @admin.display(boolean=True, description="TTS cookie")
    def has_tts_cookie(self, obj):
        return bool(obj.crikk_tts_cookie)

    @admin.display(description="Secret status")
    def secret_status(self, obj):
        if not obj.pk:
            return "Save this config to activate secret status checks."
        return (
            f"Gemini key: {'set' if obj.gemini_api_key else 'missing'}; "
            f"TTS cookie: {'set' if obj.crikk_tts_cookie else 'missing'}. "
            "Environment variables still take priority over database values."
        )
