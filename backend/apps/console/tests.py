from io import StringIO

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone

from apps.ai.models import AIProviderConfig
from apps.lessons.models import Lesson, PracticeGame, Question
from apps.progress.models import LessonProgress, UserGameState
from apps.progress.models import GameRuleConfig


User = get_user_model()


class ManagementConsoleAccessTests(TestCase):
    def test_anonymous_user_is_redirected_to_admin_login(self):
        response = self.client.get(reverse("console:dashboard"))

        self.assertEqual(response.status_code, 302)
        self.assertIn("/admin/login/", response["Location"])

    def test_staff_user_can_access_dashboard(self):
        user = User.objects.create_user(
            username="staff",
            phone_number="9800000301",
            password="StrongPass1!",
            is_staff=True,
        )
        self.client.force_login(user)

        response = self.client.get(reverse("console:dashboard"))

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Jyoo Manage")
        self.assertContains(response, "Command center")

    def test_staff_user_can_access_analytics(self):
        user = User.objects.create_superuser(
            username="analyst",
            phone_number="9800000302",
            password="StrongPass1!",
        )
        self.client.force_login(user)

        response = self.client.get(reverse("console:analytics"))

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Daily completions")
        self.assertContains(response, "Streak distribution")

    def test_user_search_lists_matching_profile_link(self):
        staff = User.objects.create_superuser(
            username="admin",
            phone_number="9800000303",
            password="StrongPass1!",
        )
        learner = User.objects.create_user(
            username="learner",
            phone_number="9800000304",
            display_name="Sujan Learner",
            password="StrongPass1!",
        )
        UserGameState.objects.create(user=learner, points=120, streak=4)
        self.client.force_login(staff)

        response = self.client.get(reverse("console:users"), {"q": "Sujan"})

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Sujan Learner")
        self.assertContains(response, reverse("console:user_profile", args=[learner.id]))

    def test_user_profile_shows_learning_state(self):
        staff = User.objects.create_superuser(
            username="owner",
            phone_number="9800000305",
            password="StrongPass1!",
        )
        learner = User.objects.create_user(
            username="maya",
            phone_number="9800000306",
            display_name="Maya",
            password="StrongPass1!",
        )
        lesson = Lesson.objects.create(title="Greetings", slug="greetings", order=1)
        UserGameState.objects.create(user=learner, points=90, lives=4, streak=3)
        LessonProgress.objects.create(
            user=learner,
            lesson_id=str(lesson.id),
            is_completed=True,
            score=85,
            completed_at=timezone.now(),
        )
        self.client.force_login(staff)

        response = self.client.get(reverse("console:user_profile", args=[learner.id]))

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Maya")
        self.assertContains(response, "Greetings")
        self.assertContains(response, "90")


class BootstrapJyooCommandTests(TestCase):
    @override_settings(
        GEMINI_API_KEY="test-gemini-key",
        GEMINI_MODEL="gemini-2.5-flash-lite",
        GEMINI_API_URL="https://generativelanguage.googleapis.com/v1beta",
        CRIKK_TTS_COOKIE="test-tts-cookie",
        CRIKK_TTS_URL="https://crikk.com/api/tts/guest",
        CRIKK_TTS_VOICE="ne-NP-HemkalaNeural",
    )
    def test_bootstrap_creates_active_game_rules_and_provider(self):
        output = StringIO()

        call_command("bootstrap_jyoo", skip_rbac=True, stdout=output)

        rules = GameRuleConfig.active()
        provider = AIProviderConfig.active()
        self.assertIsNotNone(rules)
        self.assertEqual(rules.name, "MVP launch rules")
        self.assertEqual(rules.max_lives, 5)
        self.assertEqual(rules.streak_grace_hours, 48)
        self.assertIsNotNone(provider)
        self.assertEqual(provider.name, "Gemini Flash-Lite + Nepali TTS")
        self.assertEqual(provider.gemini_model, "gemini-2.5-flash-lite")
        self.assertEqual(provider.gemini_api_key, "test-gemini-key")
        self.assertEqual(provider.crikk_tts_cookie, "test-tts-cookie")
        self.assertIn("Jyoo startup configuration is ready", output.getvalue())

    @override_settings(
        GEMINI_API_KEY="",
        GEMINI_MODEL="gemini-2.5-flash-lite",
        GEMINI_API_URL="https://generativelanguage.googleapis.com/v1beta",
        CRIKK_TTS_COOKIE="",
        CRIKK_TTS_URL="https://crikk.com/api/tts/guest",
        CRIKK_TTS_VOICE="ne-NP-HemkalaNeural",
    )
    def test_bootstrap_is_idempotent_and_preserves_existing_provider_secrets(self):
        provider = AIProviderConfig.objects.create(
            name="Gemini Flash-Lite + Nepali TTS",
            is_active=True,
            gemini_api_key="manual-key",
            crikk_tts_cookie="manual-cookie",
        )

        call_command("bootstrap_jyoo", skip_rbac=True, stdout=StringIO())
        call_command("bootstrap_jyoo", skip_rbac=True, stdout=StringIO())

        provider.refresh_from_db()
        self.assertEqual(AIProviderConfig.objects.count(), 1)
        self.assertEqual(GameRuleConfig.objects.count(), 1)
        self.assertTrue(provider.is_active)
        self.assertEqual(provider.gemini_api_key, "manual-key")
        self.assertEqual(provider.crikk_tts_cookie, "manual-cookie")

    def test_bootstrap_with_content_seeds_full_curriculum_and_games(self):
        call_command("bootstrap_jyoo", skip_rbac=True, with_content=True, stdout=StringIO())
        counts_after_first_run = (Lesson.objects.count(), Question.objects.count(), PracticeGame.objects.count())
        call_command("bootstrap_jyoo", skip_rbac=True, with_content=True, stdout=StringIO())

        self.assertEqual(Lesson.objects.filter(slug__startswith="1-").count(), 1)
        self.assertTrue(Lesson.objects.filter(slug__startswith="24-").exists())
        self.assertEqual((Lesson.objects.count(), Question.objects.count(), PracticeGame.objects.count()), counts_after_first_run)
        self.assertGreaterEqual(Lesson.objects.count(), 24)
        self.assertGreaterEqual(Question.objects.count(), 96)
        self.assertEqual(PracticeGame.objects.count(), 4)
