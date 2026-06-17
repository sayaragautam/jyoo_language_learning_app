from django.contrib import admin

from .models import DuelChallenge, FriendRequest, Friendship, UserNotification


@admin.register(FriendRequest)
class FriendRequestAdmin(admin.ModelAdmin):
    list_display = ("id", "requester", "receiver", "status", "created_at", "responded_at")
    list_filter = ("status", "created_at")
    search_fields = ("requester__phone_number", "requester__display_name", "receiver__phone_number", "receiver__display_name")


@admin.register(Friendship)
class FriendshipAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "friend", "created_at")
    search_fields = ("user__phone_number", "user__display_name", "friend__phone_number", "friend__display_name")


@admin.register(DuelChallenge)
class DuelChallengeAdmin(admin.ModelAdmin):
    list_display = ("id", "challenger", "opponent", "status", "challenger_score", "opponent_score", "winner", "reward_points", "created_at")
    list_filter = ("status", "created_at")
    search_fields = ("challenger__phone_number", "challenger__display_name", "opponent__phone_number", "opponent__display_name", "title")
    readonly_fields = ("round_payload", "challenger_answers", "opponent_answers", "created_at", "accepted_at", "completed_at")


@admin.register(UserNotification)
class UserNotificationAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "kind", "title", "read_at", "created_at")
    list_filter = ("kind", "read_at", "created_at")
    search_fields = ("user__phone_number", "user__display_name", "title", "body")
    readonly_fields = ("created_at",)
