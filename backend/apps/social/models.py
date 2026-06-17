from django.conf import settings
from django.db import models
from django.db.models import Q


class FriendRequest(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        ACCEPTED = "accepted", "Accepted"
        REJECTED = "rejected", "Rejected"

    requester = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="sent_friend_requests", on_delete=models.CASCADE)
    receiver = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="received_friend_requests", on_delete=models.CASCADE)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.PENDING)
    created_at = models.DateTimeField(auto_now_add=True)
    responded_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["requester", "receiver"], name="unique_friend_request_pair"),
            models.CheckConstraint(check=~Q(requester=models.F("receiver")), name="no_self_friend_request"),
        ]

    def __str__(self) -> str:
        return f"{self.requester} -> {self.receiver} ({self.status})"


class Friendship(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="friendships", on_delete=models.CASCADE)
    friend = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="friend_of", on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "friend"], name="unique_friendship_direction"),
            models.CheckConstraint(check=~Q(user=models.F("friend")), name="no_self_friendship"),
        ]

    def __str__(self) -> str:
        return f"{self.user} + {self.friend}"


class DuelChallenge(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        ACTIVE = "active", "Active"
        COMPLETED = "completed", "Completed"
        DECLINED = "declined", "Declined"
        CANCELLED = "cancelled", "Cancelled"

    challenger = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="sent_duels", on_delete=models.CASCADE)
    opponent = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="received_duels", on_delete=models.CASCADE)
    title = models.CharField(max_length=120, default="Bahal Blitz")
    prompt = models.CharField(max_length=220, default="Score more practice matches before the timer mood fades.")
    reward_points = models.PositiveIntegerField(default=25)
    game_type = models.CharField(max_length=32, default="word_rush")
    total_rounds = models.PositiveSmallIntegerField(default=7)
    round_payload = models.JSONField(default=list, blank=True)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.PENDING)
    challenger_score = models.PositiveSmallIntegerField(null=True, blank=True)
    opponent_score = models.PositiveSmallIntegerField(null=True, blank=True)
    challenger_accuracy = models.PositiveSmallIntegerField(default=0)
    opponent_accuracy = models.PositiveSmallIntegerField(default=0)
    challenger_duration_ms = models.PositiveIntegerField(null=True, blank=True)
    opponent_duration_ms = models.PositiveIntegerField(null=True, blank=True)
    challenger_answers = models.JSONField(default=list, blank=True)
    opponent_answers = models.JSONField(default=list, blank=True)
    challenger_points_awarded = models.PositiveSmallIntegerField(default=0)
    opponent_points_awarded = models.PositiveSmallIntegerField(default=0)
    winner = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="won_duels", null=True, blank=True, on_delete=models.SET_NULL)
    accepted_at = models.DateTimeField(null=True, blank=True)
    declined_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(check=~Q(challenger=models.F("opponent")), name="no_self_duel"),
        ]

    def __str__(self) -> str:
        return f"{self.challenger} vs {self.opponent} ({self.status})"


class UserNotification(models.Model):
    class Kind(models.TextChoices):
        DUEL_CHALLENGE = "duel_challenge", "Duel challenge"
        DUEL_ACCEPTED = "duel_accepted", "Duel accepted"
        DUEL_COMPLETED = "duel_completed", "Duel completed"
        FRIEND_ACCEPTED = "friend_accepted", "Friend accepted"
        SYSTEM = "system", "System"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="notifications", on_delete=models.CASCADE)
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="triggered_notifications", null=True, blank=True, on_delete=models.SET_NULL)
    kind = models.CharField(max_length=32, choices=Kind.choices, default=Kind.SYSTEM)
    title = models.CharField(max_length=120)
    body = models.CharField(max_length=240)
    metadata = models.JSONField(default=dict, blank=True)
    read_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.user}: {self.title}"
