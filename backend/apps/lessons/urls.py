from django.urls import path

from . import views

urlpatterns = [
    path("", views.lesson_list),
    path("practice-games/", views.practice_game_list),
]
