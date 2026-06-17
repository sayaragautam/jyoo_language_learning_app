from django.urls import path

from . import views

urlpatterns = [
    path("", views.state),
    path("start-lesson/", views.start_lesson),
    path("complete-lesson/", views.complete_lesson),
    path("spend-life/", views.spend_life),
    path("award-points/", views.award_points),
]
