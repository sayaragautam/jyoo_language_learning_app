from rest_framework import serializers

from .models import Lesson, PracticeGame, PracticePair, Question


class QuestionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Question
        fields = [
            "id",
            "prompt",
            "question_type",
            "correct_answer",
            "choices",
            "pronunciations",
            "explanation",
            "repeat",
            "loose_heart",
            "order",
        ]


class LessonSerializer(serializers.ModelSerializer):
    questions = QuestionSerializer(many=True, read_only=True)

    class Meta:
        model = Lesson
        fields = [
            "id",
            "title",
            "slug",
            "description",
            "section_title",
            "section_subtitle",
            "section_color",
            "mood",
            "order",
            "questions",
        ]


class PracticePairSerializer(serializers.ModelSerializer):
    class Meta:
        model = PracticePair
        fields = ["id", "prompt", "answer", "hint", "order"]


class PracticeGameSerializer(serializers.ModelSerializer):
    pairs = PracticePairSerializer(many=True, read_only=True)

    class Meta:
        model = PracticeGame
        fields = [
            "id",
            "title",
            "slug",
            "subtitle",
            "description",
            "game_type",
            "reward_points",
            "color",
            "order",
            "pairs",
        ]
