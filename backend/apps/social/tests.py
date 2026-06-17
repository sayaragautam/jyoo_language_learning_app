from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from apps.lessons.models import PracticeGame, PracticePair
from apps.progress.models import UserGameState

from .models import DuelChallenge, Friendship, UserNotification


User = get_user_model()


class DuelChallengeTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(username="9800000001", phone_number="9800000001", password="StrongPass1!")
        self.friend = User.objects.create_user(username="9800000002", phone_number="9800000002", password="StrongPass1!")
        Friendship.objects.create(user=self.user, friend=self.friend)
        Friendship.objects.create(user=self.friend, friend=self.user)
        UserGameState.objects.get_or_create(user=self.user)
        UserGameState.objects.get_or_create(user=self.friend)
        game = PracticeGame.objects.create(
            title="Duel terms",
            slug="duel-terms",
            subtitle="Test duel terms",
            game_type=PracticeGame.MATCH,
            reward_points=5,
        )
        for index, (prompt, answer) in enumerate(
            [
                ("Tea", "chaa"),
                ("Rice", "ja"),
                ("Please", "binti"),
                ("Home", "chhen"),
                ("Temple", "dega"),
                ("Again", "puna"),
                ("Listen", "nya"),
            ],
            start=1,
        ):
            PracticePair.objects.create(game=game, prompt=prompt, answer=answer, order=index)
        self.client.force_authenticate(self.user)

    def test_create_duel_requires_friendship(self):
        stranger = User.objects.create_user(username="9800000003", phone_number="9800000003", password="StrongPass1!")

        response = self.client.post("/api/social/friends/duels/", {"opponent_id": stranger.id}, format="json")

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.data["detail"], "Friends Clash is coming soon.")

    def test_duel_creation_is_paused(self):
        create_response = self.client.post("/api/social/friends/duels/", {"opponent_id": self.friend.id, "reward_points": 25}, format="json")
        self.assertEqual(create_response.status_code, 503)
        self.assertEqual(DuelChallenge.objects.count(), 0)
        self.assertEqual(UserNotification.objects.filter(user=self.friend, kind=UserNotification.Kind.DUEL_CHALLENGE).count(), 0)
