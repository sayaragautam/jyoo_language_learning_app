from django.contrib import admin

from .models import Lesson, PracticeGame, PracticePair, Question


class QuestionInline(admin.TabularInline):
    model = Question
    extra = 1


@admin.register(Lesson)
class LessonAdmin(admin.ModelAdmin):
    list_display = ("id", "title", "section_title", "slug", "order", "is_active")
    list_filter = ("section_title", "is_active")
    list_editable = ("order", "is_active")
    search_fields = ("title", "slug", "description", "section_title")
    inlines = [QuestionInline]


@admin.register(Question)
class QuestionAdmin(admin.ModelAdmin):
    list_display = ("id", "lesson", "question_type", "repeat", "order", "prompt")
    list_filter = ("question_type", "lesson")
    search_fields = ("prompt", "explanation")


class PracticePairInline(admin.TabularInline):
    model = PracticePair
    extra = 1


@admin.register(PracticeGame)
class PracticeGameAdmin(admin.ModelAdmin):
    list_display = ("id", "title", "game_type", "reward_points", "order", "is_active")
    list_filter = ("game_type", "is_active")
    list_editable = ("reward_points", "order", "is_active")
    search_fields = ("title", "slug", "subtitle", "description")
    inlines = [PracticePairInline]


@admin.register(PracticePair)
class PracticePairAdmin(admin.ModelAdmin):
    list_display = ("id", "game", "prompt", "answer", "order")
    list_filter = ("game",)
    search_fields = ("prompt", "answer", "hint")
