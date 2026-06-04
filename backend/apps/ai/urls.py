from django.urls import path

from . import views


urlpatterns = [
    path("hint/", views.tutor_hint),
    path("explain-wrong-answer/", views.explain_wrong_answer),
    path("personalized-review/", views.personalized_review),
    path("lesson-summary/", views.lesson_summary),
    path("chat/", views.chat),
    path("progress-report/", views.progress_report),
    path("tts/", views.tts),
]
