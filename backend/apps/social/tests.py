from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from apps.progress.models import UserGameState

from .models import DuelChallenge, Friendship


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
        self.client.force_authenticate(self.user)

    def test_create_duel_requires_friendship(self):
        stranger = User.objects.create_user(username="9800000003", phone_number="9800000003", password="StrongPass1!")

        response = self.client.post("/api/social/friends/duels/", {"opponent_id": stranger.id}, format="json")

        self.assertEqual(response.status_code, 403)

    def test_duel_resolves_and_awards_winner(self):
        create_response = self.client.post("/api/social/friends/duels/", {"opponent_id": self.friend.id, "reward_points": 25}, format="json")
        self.assertEqual(create_response.status_code, 201)
        duel_id = create_response.data["duel"]["id"]

        first_response = self.client.post(f"/api/social/friends/duels/{duel_id}/score/", {"score": 88}, format="json")
        self.assertEqual(first_response.status_code, 200)
        self.assertEqual(first_response.data["duel"]["status"], DuelChallenge.Status.ACTIVE)

        self.client.force_authenticate(self.friend)
        second_response = self.client.post(f"/api/social/friends/duels/{duel_id}/score/", {"score": 72}, format="json")

        self.assertEqual(second_response.status_code, 200)
        self.assertEqual(second_response.data["duel"]["status"], DuelChallenge.Status.COMPLETED)
        self.assertEqual(second_response.data["duel"]["winner_id"], self.user.id)
        self.assertEqual(UserGameState.objects.get(user=self.user).points, 25)
