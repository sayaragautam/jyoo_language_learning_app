from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    initial = True

    dependencies = []

    operations = [
        migrations.CreateModel(
            name="Lesson",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("title", models.CharField(max_length=140)),
                ("slug", models.SlugField(unique=True)),
                ("description", models.TextField(blank=True)),
                ("order", models.PositiveIntegerField(default=0)),
                ("is_active", models.BooleanField(default=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
            options={"ordering": ["order", "id"]},
        ),
        migrations.CreateModel(
            name="Question",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("prompt", models.TextField()),
                ("question_type", models.CharField(choices=[("mcq", "Multiple choice"), ("fitb", "Fill in the blank")], default="mcq", max_length=12)),
                ("correct_answer", models.JSONField(default=list)),
                ("choices", models.JSONField(blank=True, default=list)),
                ("explanation", models.TextField(blank=True)),
                ("order", models.PositiveIntegerField(default=0)),
                ("lesson", models.ForeignKey(on_delete=models.deletion.CASCADE, related_name="questions", to="lessons.lesson")),
            ],
            options={"ordering": ["order", "id"]},
        ),
    ]
