from django.urls import path

from . import views

urlpatterns = [
    path("friends/", views.friends),
    path("friends/search/", views.search_friend),
    path("friends/requests/", views.friend_requests),
    path("friends/requests/<int:request_id>/respond/", views.respond_friend_request),
    path("friends/<int:user_id>/", views.friend_profile),
    path("leaderboard/", views.leaderboard),
]
