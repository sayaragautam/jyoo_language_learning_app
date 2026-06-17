from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.lessons.models import Lesson, Question

from .models import GameRuleConfig, LessonAttempt, LessonProgress, UserGameState


User = get_user_model()


class ProgressScoringTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username="9800000202",
            phone_number="9800000202",
            password="StrongPass1!",
            display_name="Progress learner",
        )
        self.client.force_authenticate(self.user)

    def test_first_completion_awards_points_once(self):
        first = self.client.post("/api/progress/complete-lesson/", {"lesson_id": "1", "points": 70}, format="json")
        replay = self.client.post("/api/progress/complete-lesson/", {"lesson_id": "1", "points": 70}, format="json")

        self.assertEqual(first.status_code, 200)
        self.assertEqual(replay.status_code, 200)
        self.assertEqual(first.data["points"], 70)
        self.assertEqual(replay.data["points"], 70)
        self.assertEqual(UserGameState.objects.get(user=self.user).points, 70)

    def test_replaying_completed_lesson_does_not_increment_streak(self):
        state = UserGameState.objects.create(
            user=self.user,
            points=70,
            streak=3,
            last_completed_at=timezone.now() - timedelta(days=1),
        )
        LessonProgress.objects.create(user=self.user, lesson_id="1", is_completed=True, score=70, completed_at=state.last_completed_at)

        response = self.client.post("/api/progress/complete-lesson/", {"lesson_id": "1", "points": 70}, format="json")

        self.assertEqual(response.status_code, 200)
        state.refresh_from_db()
        self.assertEqual(state.streak, 3)
        self.assertEqual(state.points, 70)

    def test_spend_life_stops_at_zero(self):
        UserGameState.objects.create(user=self.user, lives=1)
        first = self.client.post("/api/progress/spend-life/", {}, format="json")
        second = self.client.post("/api/progress/spend-life/", {}, format="json")

        self.assertEqual(first.status_code, 200)
        self.assertEqual(first.data["lives"], 0)
        self.assertEqual(second.status_code, 400)
        self.assertEqual(UserGameState.objects.get(user=self.user).lives, 0)

    def test_active_game_rules_control_max_practice_award(self):
        GameRuleConfig.objects.create(name="Strict", is_active=True, max_practice_award=12)

        too_much = self.client.post("/api/progress/award-points/", {"points": 20}, format="json")
        allowed = self.client.post("/api/progress/award-points/", {"points": 12}, format="json")

        self.assertEqual(too_much.status_code, 400)
        self.assertEqual(allowed.status_code, 200)

    def test_lesson_attempt_completion_before_timer_awards_points(self):
        lesson = Lesson.objects.create(title="Timer lesson", slug="timer-lesson", is_active=True)
        Question.objects.create(lesson=lesson, prompt="How do you say tea?", correct_answer=["chaa"], choices=["chaa", "ja"])

        start = self.client.post("/api/progress/start-lesson/", {"lesson_id": str(lesson.id)}, format="json")
        complete = self.client.post(
            "/api/progress/complete-lesson/",
            {"lesson_id": str(lesson.id), "points": 55, "attempt_id": start.data["attempt_id"]},
            format="json",
        )

        self.assertEqual(start.status_code, 201)
        self.assertEqual(complete.status_code, 200)
        self.assertEqual(UserGameState.objects.get(user=self.user).points, 55)
        self.assertEqual(LessonAttempt.objects.get(id=start.data["attempt_id"]).status, LessonAttempt.Status.COMPLETED)

    def test_expired_lesson_attempt_cannot_award_points(self):
        lesson = Lesson.objects.create(title="Expired lesson", slug="expired-lesson", is_active=True)
        attempt = LessonAttempt.objects.create(user=self.user, lesson_id=str(lesson.id), time_limit_seconds=75)
        LessonAttempt.objects.filter(id=attempt.id).update(started_at=timezone.now() - timedelta(seconds=90))

        response = self.client.post(
            "/api/progress/complete-lesson/",
            {"lesson_id": str(lesson.id), "points": 55, "attempt_id": attempt.id},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertTrue(response.data["timed_out"])
        state, _ = UserGameState.objects.get_or_create(user=self.user)
        self.assertEqual(state.points, 0)
