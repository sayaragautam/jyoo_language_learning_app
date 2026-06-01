from django.db import migrations


def seed_lessons(apps, _schema_editor):
    Lesson = apps.get_model("lessons", "Lesson")
    Question = apps.get_model("lessons", "Question")

    lesson, _ = Lesson.objects.get_or_create(
        slug="patan-greetings",
        defaults={
            "title": "Patan Greetings",
            "description": "Start with warm, everyday Nepalbhasa greetings.",
            "order": 1,
        },
    )
    questions = [
        {
            "prompt": "What does 'Jwojalapa' mean?",
            "correct_answer": ["Hello"],
            "choices": ["Hello", "Goodbye", "Thank you", "Water"],
            "order": 1,
        },
        {
            "prompt": "Pick the phrase Jyoo would use to say thank you.",
            "correct_answer": ["Subhay"],
            "choices": ["Subhay", "Jwojalapa", "Baji", "Laa"],
            "order": 2,
        },
    ]
    for question in questions:
        Question.objects.get_or_create(lesson=lesson, order=question["order"], defaults=question)


def remove_lessons(apps, _schema_editor):
    Lesson = apps.get_model("lessons", "Lesson")
    Lesson.objects.filter(slug="patan-greetings").delete()


class Migration(migrations.Migration):
    dependencies = [
        ("lessons", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(seed_lessons, remove_lessons),
    ]
