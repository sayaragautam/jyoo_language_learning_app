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
