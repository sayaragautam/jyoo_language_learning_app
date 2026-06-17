from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ("social", "0002_duelchallenge"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name="duelchallenge",
            name="accepted_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="duelchallenge",
            name="challenger_accuracy",
            field=models.PositiveSmallIntegerField(default=0),
        ),
        migrations.AddField(
            model_name="duelchallenge",
            name="challenger_answers",
            field=models.JSONField(blank=True, default=list),
        ),
        migrations.AddField(
            model_name="duelchallenge",
            name="challenger_duration_ms",
            field=models.PositiveIntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="duelchallenge",
            name="challenger_points_awarded",
            field=models.PositiveSmallIntegerField(default=0),
        ),
        migrations.AddField(
            model_name="duelchallenge",
            name="declined_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="duelchallenge",
            name="expires_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="duelchallenge",
            name="game_type",
            field=models.CharField(default="word_rush", max_length=32),
        ),
        migrations.AddField(
            model_name="duelchallenge",
            name="opponent_accuracy",
            field=models.PositiveSmallIntegerField(default=0),
        ),
        migrations.AddField(
            model_name="duelchallenge",
            name="opponent_answers",
            field=models.JSONField(blank=True, default=list),
        ),
        migrations.AddField(
            model_name="duelchallenge",
            name="opponent_duration_ms",
            field=models.PositiveIntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="duelchallenge",
            name="opponent_points_awarded",
            field=models.PositiveSmallIntegerField(default=0),
        ),
        migrations.AddField(
            model_name="duelchallenge",
            name="round_payload",
            field=models.JSONField(blank=True, default=list),
        ),
        migrations.AddField(
            model_name="duelchallenge",
            name="total_rounds",
            field=models.PositiveSmallIntegerField(default=7),
        ),
        migrations.CreateModel(
            name="UserNotification",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                (
                    "kind",
                    models.CharField(
                        choices=[
                            ("duel_challenge", "Duel challenge"),
                            ("duel_accepted", "Duel accepted"),
                            ("duel_completed", "Duel completed"),
                            ("friend_accepted", "Friend accepted"),
                            ("system", "System"),
                        ],
                        default="system",
                        max_length=32,
                    ),
                ),
                ("title", models.CharField(max_length=120)),
                ("body", models.CharField(max_length=240)),
                ("metadata", models.JSONField(blank=True, default=dict)),
                ("read_at", models.DateTimeField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "actor",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="triggered_notifications",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "user",
                    models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="notifications", to=settings.AUTH_USER_MODEL),
                ),
            ],
            options={
                "ordering": ["-created_at"],
            },
        ),
    ]
