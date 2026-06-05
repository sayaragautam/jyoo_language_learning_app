from django.urls import path

from . import views


app_name = "console"

urlpatterns = [
    path("", views.dashboard, name="dashboard"),
    path("analytics/", views.analytics, name="analytics"),
    path("users/", views.users, name="users"),
    path("users/<int:user_id>/", views.user_profile, name="user_profile"),
    path("learning/", views.learning, name="learning"),
    path("game-rules/", views.game_rules, name="game_rules"),
    path("settings/", views.settings, name="settings"),
    path("health/", views.health, name="health"),
]
