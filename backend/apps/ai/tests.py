from unittest.mock import Mock, patch

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from .models import AIProviderConfig
from .services import synthesize_crikk_tts


User = get_user_model()


class AiTutorEndpointTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username="9800000101",
            phone_number="9800000101",
            password="StrongPass1!",
            display_name="AI learner",
        )
        self.client.force_authenticate(self.user)
        self.payload = {
            "lesson_id": "1",
            "question_id": 1,
            "prompt": 'How do you say "No"?',
            "question_type": "mcq",
            "correct_answer": ["makhu"],
            "choices": ["makhu", "jyu", "binti", "ase"],
            "selected_answer": ["jyu"],
        }

    @override_settings(GEMINI_API_KEY="")
    def test_hint_falls_back_without_gemini_key(self):
        response = self.client.post("/api/ai/hint/", self.payload, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["source"], "local")
        self.assertIn("message", response.data)

    @override_settings(GEMINI_API_KEY="")
    def test_wrong_answer_explanation_falls_back_without_gemini_key(self):
        response = self.client.post("/api/ai/explain-wrong-answer/", self.payload, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["source"], "local")
        self.assertNotIn("makhu", response.data["message"])
        self.assertIn("try again", response.data["message"])

    def test_hint_requires_authentication(self):
        self.client.force_authenticate(None)
        response = self.client.post("/api/ai/hint/", self.payload, format="json")
        self.assertEqual(response.status_code, 401)

    def test_hint_validates_payload(self):
        response = self.client.post("/api/ai/hint/", {"lesson_id": "1"}, format="json")
        self.assertEqual(response.status_code, 400)

    @override_settings(GEMINI_API_KEY="")
    def test_chat_falls_back_without_gemini_key(self):
        response = self.client.post(
            "/api/ai/chat/",
            {"message": "Teach me a greeting", "known_words": ["lasakusa", "chya ma"]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["source"], "local")
        self.assertIn("reply", response.data)
        self.assertIn("practice", response.data)

    @override_settings(GEMINI_API_KEY="")
    def test_chat_uses_correct_approved_phrase_for_sorry(self):
        response = self.client.post(
            "/api/ai/chat/",
            {"message": "How do I say sorry?", "known_words": ["lasakusa", "chya ma"]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["source"], "local")
        self.assertIn("chya ma", response.data["reply"])
        self.assertEqual(response.data["practice"], "chya ma")
        self.assertNotIn("lasakusa", response.data["reply"])

    @override_settings(GEMINI_API_KEY="")
    def test_chat_unknown_translation_does_not_match_command_word(self):
        response = self.client.post(
            "/api/ai/chat/",
            {"message": "How do you say teacher in Newari?", "known_words": ["lasakusa", "dha"]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["source"], "local")
        self.assertIn("do not know", response.data["reply"])
        self.assertNotIn("Romanized: dha", response.data["reply"])

    @override_settings(GEMINI_API_KEY="fake-key")
    def test_chat_removes_unapproved_practice_from_gemini(self):
        with patch(
            "apps.ai.views.generate_json",
            return_value={"reply": "Try one short phrase.", "practice": "English words", "next_prompt": "Another one?"},
        ):
            response = self.client.post(
                "/api/ai/chat/",
                {"message": "Tell me a fun practice idea.", "known_words": ["lasakusa", "chya ma"]},
                format="json",
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["source"], "gemini")
        self.assertEqual(response.data["practice"], "")

    @override_settings(GEMINI_API_KEY="")
    def test_hint_fallback_is_indicative_without_revealing_answer(self):
        payload = {
            **self.payload,
            "prompt": 'How do you say "Sorry" in Newari?',
            "correct_answer": ["chya ma"],
            "choices": ["chya ma", "lasakusa", "ase", "binti"],
        }
        response = self.client.post("/api/ai/hint/", payload, format="json")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["source"], "local")
        self.assertIn("Sorry", response.data["message"])
        self.assertNotIn("chya ma", response.data["message"])
        self.assertNotIn("do it on your own", response.data["message"].lower())

    @override_settings(GEMINI_API_KEY="fake-key")
    def test_hint_replaces_weak_or_leaky_gemini_hint(self):
        payload = {
            **self.payload,
            "prompt": 'How do you say "Sorry" in Newari?',
            "correct_answer": ["chya ma"],
            "choices": ["chya ma", "lasakusa", "ase", "binti"],
        }
        with patch(
            "apps.ai.views.generate_json",
            return_value={"title": "Hint", "message": "The answer is chya ma, but try yourself."},
        ):
            response = self.client.post("/api/ai/hint/", payload, format="json")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["source"], "gemini")
        self.assertIn("Sorry", response.data["message"])
        self.assertNotIn("chya ma", response.data["message"])
        self.assertNotIn("try yourself", response.data["message"].lower())

    @override_settings(GEMINI_API_KEY="")
    def test_progress_report_falls_back_without_gemini_key(self):
        response = self.client.post(
            "/api/ai/progress-report/",
            {"points": 100, "streak": 2, "lives": 5, "completed_lessons": 3},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["source"], "local")
        self.assertIn("daily_plan", response.data)

    @override_settings(CRIKK_TTS_COOKIE="")
    def test_tts_returns_service_unavailable_without_cookie(self):
        response = self.client.post("/api/ai/tts/", {"text": "छ्य मा"}, format="json")
        self.assertEqual(response.status_code, 503)

    @override_settings(CRIKK_TTS_COOKIE="")
    def test_tts_uses_active_database_config_when_env_secret_is_missing(self):
        AIProviderConfig.objects.create(
            name="Test provider",
            is_active=True,
            crikk_tts_cookie="cookie=value",
            crikk_tts_url="https://example.test/tts",
            crikk_tts_voice="ne-NP-HemkalaNeural",
        )
        fake_response = Mock()
        fake_response.status_code = 200
        fake_response.headers = {"content-type": "audio/mpeg"}
        fake_response.content = b"mp3"
        with patch("apps.ai.services.requests.post", return_value=fake_response) as mocked_post:
            result = synthesize_crikk_tts("छ्य मा")

        self.assertEqual(result["mime_type"], "audio/mpeg")
        _, kwargs = mocked_post.call_args
        self.assertEqual(kwargs["headers"]["cookie"], "cookie=value")
        self.assertEqual(kwargs["json"]["voice"], "ne-NP-HemkalaNeural")
