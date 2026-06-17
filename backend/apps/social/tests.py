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

        self.assertEqual(response.status_code, 403)

    def test_duel_requires_acceptance_then_resolves_and_awards_winner(self):
        create_response = self.client.post("/api/social/friends/duels/", {"opponent_id": self.friend.id, "reward_points": 25}, format="json")
        self.assertEqual(create_response.status_code, 201)
        duel_id = create_response.data["duel"]["id"]
        self.assertEqual(create_response.data["duel"]["status"], DuelChallenge.Status.PENDING)
        self.assertEqual(UserNotification.objects.filter(user=self.friend, kind=UserNotification.Kind.DUEL_CHALLENGE).count(), 1)

        locked_response = self.client.post(f"/api/social/friends/duels/{duel_id}/answers/", {"answers": []}, format="json")
        self.assertEqual(locked_response.status_code, 400)
        self.client.force_authenticate(self.friend)
        accept_response = self.client.post(f"/api/social/friends/duels/{duel_id}/respond/", {"action": "accept"}, format="json")
        self.assertEqual(accept_response.status_code, 200)
        self.assertEqual(accept_response.data["duel"]["status"], DuelChallenge.Status.ACTIVE)
        rounds = accept_response.data["duel"]["rounds"]
        friend_answers = [{"round_id": row["id"], "answer": row["choices"][0]} for row in rounds]
        friend_response = self.client.post(
            f"/api/social/friends/duels/{duel_id}/answers/",
            {"answers": friend_answers, "duration_ms": 120000},
            format="json",
        )
        self.assertEqual(friend_response.status_code, 200)

        duel = DuelChallenge.objects.get(id=duel_id)
        perfect_answers = [{"round_id": row["id"], "answer": row["correct_answer"]} for row in duel.round_payload]
        self.client.force_authenticate(self.user)
        final_response = self.client.post(
            f"/api/social/friends/duels/{duel_id}/answers/",
            {"answers": perfect_answers, "duration_ms": 60000},
            format="json",
        )

        self.assertEqual(final_response.status_code, 200)
        self.assertEqual(final_response.data["duel"]["status"], DuelChallenge.Status.COMPLETED)
        self.assertEqual(final_response.data["duel"]["winner_id"], self.user.id)
        self.assertEqual(UserGameState.objects.get(user=self.user).points, 25)
        self.assertEqual(UserGameState.objects.get(user=self.friend).points, 5)
