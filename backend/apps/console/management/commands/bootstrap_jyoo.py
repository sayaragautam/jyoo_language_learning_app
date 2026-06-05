from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand

from apps.ai.models import AIProviderConfig
from apps.progress.models import GameRuleConfig


GAME_RULE_NAME = "MVP launch rules"
AI_PROVIDER_NAME = "Gemini Flash-Lite + Nepali TTS"


class Command(BaseCommand):
    help = "Seed all required Jyoo startup configuration for a fresh backend."

    def add_arguments(self, parser):
        parser.add_argument(
            "--with-content",
            action="store_true",
            help="Seed starter lessons and practice games when the database has no lessons.",
        )
        parser.add_argument(
            "--reset-content",
            action="store_true",
            help="Reseed starter lessons and practice games even when content already exists.",
        )
        parser.add_argument(
            "--skip-rbac",
            action="store_true",
            help="Skip creating Django Groups and permissions.",
        )
        parser.add_argument(
            "--skip-game-rules",
            action="store_true",
            help="Skip creating the active game logic profile.",
        )
        parser.add_argument(
            "--skip-ai-provider",
            action="store_true",
            help="Skip creating the active AI/TTS provider profile.",
        )

    def handle(self, *args, **options):
        if not options["skip_rbac"]:
            call_command("bootstrap_console_rbac")

        if not options["skip_game_rules"]:
            self._seed_game_rules()

        if not options["skip_ai_provider"]:
            self._seed_ai_provider()

        if options["reset_content"]:
            call_command("seed_jyoo_content", reset=True)
        elif options["with_content"]:
            call_command("seed_jyoo_content")

        self.stdout.write(self.style.SUCCESS("Jyoo startup configuration is ready."))

    def _seed_game_rules(self):
        rules, created = GameRuleConfig.objects.update_or_create(
            name=GAME_RULE_NAME,
            defaults={
                "is_active": True,
                "max_lives": 5,
                "life_refill_seconds": 14400,
                "default_lesson_points": 50,
                "max_practice_award": 100,
                "streak_grace_hours": 48,
                "notes": (
                    "Default MVP launch profile: five hearts, four-hour refill, "
                    "50 lesson points, capped practice rewards, and a 48-hour streak grace window."
                ),
            },
        )
        GameRuleConfig.objects.exclude(pk=rules.pk).update(is_active=False)
        label = "created" if created else "updated"
        self.stdout.write(self.style.SUCCESS(f"Game rules {label}: {rules.name}"))

    def _seed_ai_provider(self):
        provider, created = AIProviderConfig.objects.get_or_create(
            name=AI_PROVIDER_NAME,
            defaults={
                "is_active": True,
                "gemini_api_key": settings.GEMINI_API_KEY,
                "gemini_model": settings.GEMINI_MODEL,
                "gemini_api_url": settings.GEMINI_API_URL,
                "crikk_tts_cookie": settings.CRIKK_TTS_COOKIE,
                "crikk_tts_url": settings.CRIKK_TTS_URL,
                "crikk_tts_voice": settings.CRIKK_TTS_VOICE,
                "notes": (
                    "Default provider profile for consumer AI hints, chat, review cards, "
                    "progress summaries, and Nepali/Newari TTS. Environment variables still take priority."
                ),
            },
        )

        provider.is_active = True
        provider.gemini_model = settings.GEMINI_MODEL
        provider.gemini_api_url = settings.GEMINI_API_URL
        provider.crikk_tts_url = settings.CRIKK_TTS_URL
        provider.crikk_tts_voice = settings.CRIKK_TTS_VOICE
        provider.notes = (
            "Default provider profile for consumer AI hints, chat, review cards, "
            "progress summaries, and Nepali/Newari TTS. Environment variables still take priority."
        )
        if created or settings.GEMINI_API_KEY:
            provider.gemini_api_key = settings.GEMINI_API_KEY
        if created or settings.CRIKK_TTS_COOKIE:
            provider.crikk_tts_cookie = settings.CRIKK_TTS_COOKIE
        provider.save()
        AIProviderConfig.objects.exclude(pk=provider.pk).update(is_active=False)

        label = "created" if created else "updated"
        secret_note = "with configured secrets" if provider.gemini_api_key or provider.crikk_tts_cookie else "without secrets"
        self.stdout.write(self.style.SUCCESS(f"AI/TTS provider {label}: {provider.name} ({secret_note})"))
