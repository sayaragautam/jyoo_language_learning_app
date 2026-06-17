from rest_framework import serializers


class TutorRequestSerializer(serializers.Serializer):
    lesson_id = serializers.CharField(max_length=64)
    question_id = serializers.IntegerField(required=False)
    prompt = serializers.CharField(max_length=500)
    question_type = serializers.ChoiceField(choices=["mcq", "fitb"], default="mcq")
    correct_answer = serializers.ListField(child=serializers.CharField(max_length=120), max_length=6, required=False)
    choices = serializers.ListField(child=serializers.CharField(max_length=120), max_length=10, required=False)
    selected_answer = serializers.ListField(child=serializers.CharField(max_length=120), max_length=6, required=False)


class LessonSummaryRequestSerializer(serializers.Serializer):
    lesson_title = serializers.CharField(max_length=140)
    total_questions = serializers.IntegerField(min_value=1, max_value=100)
    mistakes = serializers.IntegerField(min_value=0, max_value=100)
    hints_used = serializers.IntegerField(min_value=0, max_value=100)


class TtsRequestSerializer(serializers.Serializer):
    text = serializers.CharField(max_length=240)
    voice = serializers.CharField(max_length=80, required=False)


class ReviewRequestSerializer(serializers.Serializer):
    weak_items = serializers.ListField(
        child=serializers.DictField(),
        min_length=1,
        max_length=8,
    )


class ChatRequestSerializer(serializers.Serializer):
    message = serializers.CharField(max_length=360)
    recent_messages = serializers.ListField(
        child=serializers.DictField(),
        required=False,
        max_length=6,
    )
    known_words = serializers.ListField(
        child=serializers.CharField(max_length=80),
        required=False,
        max_length=80,
    )


class ProgressReportRequestSerializer(serializers.Serializer):
    points = serializers.IntegerField(min_value=0, max_value=100000)
    streak = serializers.IntegerField(min_value=0, max_value=1000)
    lives = serializers.IntegerField(min_value=0, max_value=20)
    completed_lessons = serializers.IntegerField(min_value=0, max_value=500)
    recent_mistakes = serializers.ListField(
        child=serializers.DictField(),
        required=False,
        max_length=8,
    )
