from django.urls import path

from . import views

urlpatterns = [
    path("friends/", views.friends),
    path("friends/search/", views.search_friend),
    path("friends/requests/", views.friend_requests),
    path("friends/requests/<int:request_id>/respond/", views.respond_friend_request),
    path("friends/duels/", views.create_duel),
    path("friends/duels/<int:duel_id>/respond/", views.respond_duel),
    path("friends/duels/<int:duel_id>/answers/", views.submit_duel_answers),
    path("friends/duels/<int:duel_id>/score/", views.submit_duel_score),
    path("friends/<int:user_id>/", views.friend_profile),
    path("leaderboard/", views.leaderboard),
    path("notifications/", views.notifications),
    path("notifications/read/", views.mark_notifications_read),
]
