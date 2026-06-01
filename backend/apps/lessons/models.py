from django.core.exceptions import ValidationError
from django.db import models


class Lesson(models.Model):
    section_title = models.CharField(max_length=120, default="Bahal Basics")
    section_subtitle = models.CharField(max_length=220, blank=True)
    section_color = models.CharField(max_length=16, default="#1CB0F6")
    title = models.CharField(max_length=140)
    slug = models.SlugField(unique=True)
    description = models.TextField(blank=True)
    mood = models.CharField(max_length=24, default="delighted")
    order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self) -> str:
        return self.title


class Question(models.Model):
    MULTIPLE_CHOICE = "mcq"
    FILL_BLANK = "fitb"
    QUESTION_TYPES = [(MULTIPLE_CHOICE, "Multiple choice"), (FILL_BLANK, "Fill in the blank")]

    lesson = models.ForeignKey(Lesson, related_name="questions", on_delete=models.CASCADE)
    prompt = models.TextField()
    question_type = models.CharField(max_length=12, choices=QUESTION_TYPES, default=MULTIPLE_CHOICE)
    correct_answer = models.JSONField(default=list)
    choices = models.JSONField(default=list, blank=True)
    pronunciations = models.JSONField(default=dict, blank=True)
    explanation = models.TextField(blank=True)
    repeat = models.PositiveIntegerField(default=1)
    loose_heart = models.JSONField(default=list, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self) -> str:
        return self.prompt[:80]

    def clean(self):
        errors = {}
        correct = self.correct_answer
        choices = self.choices
        loose_heart = self.loose_heart
        pronunciations = self.pronunciations

        if not isinstance(correct, list) or not correct or not all(isinstance(item, str) and item.strip() for item in correct):
            errors["correct_answer"] = "Correct answer must be a non-empty JSON list of strings."
        if choices and (not isinstance(choices, list) or not all(isinstance(item, str) and item.strip() for item in choices)):
            errors["choices"] = "Choices must be a JSON list of strings."
        if loose_heart and (not isinstance(loose_heart, list) or not all(isinstance(item, bool) for item in loose_heart)):
            errors["loose_heart"] = "Heart rules must be a JSON list of booleans."
        if pronunciations and (
            not isinstance(pronunciations, dict)
            or not all(isinstance(key, str) and isinstance(value, str) for key, value in pronunciations.items())
        ):
            errors["pronunciations"] = "Pronunciations must be a JSON object mapping answer text to Devanagari text."

        if isinstance(correct, list) and isinstance(choices, list):
            missing_choices = [answer for answer in correct if answer not in choices]
            if self.question_type == self.MULTIPLE_CHOICE and missing_choices:
                errors["choices"] = "Multiple-choice choices must include every correct answer."

        if self.question_type == self.FILL_BLANK and isinstance(correct, list) and len(correct) < 1:
            errors["correct_answer"] = "Fill-in-the-blank questions need at least one correct token."

        if errors:
            raise ValidationError(errors)


class PracticeGame(models.Model):
    MATCH = "match"
    SPEED = "speed"
    MEMORY = "memory"
    QUIZ = "quiz"
    GAME_TYPES = [
        (MATCH, "Match pairs"),
        (SPEED, "Speed round"),
        (MEMORY, "Memory tiles"),
        (QUIZ, "Quick quiz"),
    ]

    title = models.CharField(max_length=120)
    slug = models.SlugField(unique=True)
    subtitle = models.CharField(max_length=180)
    description = models.TextField(blank=True)
    game_type = models.CharField(max_length=16, choices=GAME_TYPES, default=MATCH)
    reward_points = models.PositiveIntegerField(default=5)
    color = models.CharField(max_length=16, default="#FFCF4F")
    order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self) -> str:
        return self.title


class PracticePair(models.Model):
    game = models.ForeignKey(PracticeGame, related_name="pairs", on_delete=models.CASCADE)
    prompt = models.CharField(max_length=160)
    answer = models.CharField(max_length=160)
    hint = models.CharField(max_length=220, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self) -> str:
        return f"{self.prompt} -> {self.answer}"
