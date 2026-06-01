from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("lessons", "0003_practicegame_lesson_mood_lesson_section_color_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="question",
            name="pronunciations",
            field=models.JSONField(blank=True, default=dict),
        ),
    ]
