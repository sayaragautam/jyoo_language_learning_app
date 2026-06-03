from django.core.exceptions import ValidationError
from django.test import TestCase

from .models import Lesson, Question


class QuestionValidationTests(TestCase):
    def setUp(self):
        self.lesson = Lesson.objects.create(title="Basics", slug="basics")

    def test_multiple_choice_choices_must_include_correct_answer(self):
        question = Question(
            lesson=self.lesson,
            prompt='How do you say "Sorry"?',
            question_type=Question.MULTIPLE_CHOICE,
            correct_answer=["chya ma"],
            choices=["ase", "lasakusa", "mim"],
        )

        with self.assertRaises(ValidationError):
            question.full_clean()

    def test_question_requires_structured_correct_answer(self):
        question = Question(
            lesson=self.lesson,
            prompt="Broken question",
            question_type=Question.MULTIPLE_CHOICE,
            correct_answer=[],
            choices=[],
        )

        with self.assertRaises(ValidationError):
            question.full_clean()
