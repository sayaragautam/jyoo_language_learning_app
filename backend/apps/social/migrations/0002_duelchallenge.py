from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ("social", "0001_initial"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="DuelChallenge",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("title", models.CharField(default="Bahal Blitz", max_length=120)),
                ("prompt", models.CharField(default="Score more practice matches before the timer mood fades.", max_length=220)),
                ("reward_points", models.PositiveIntegerField(default=25)),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("pending", "Pending"),
                            ("active", "Active"),
                            ("completed", "Completed"),
                            ("cancelled", "Cancelled"),
                        ],
                        default="pending",
                        max_length=16,
                    ),
                ),
                ("challenger_score", models.PositiveSmallIntegerField(blank=True, null=True)),
                ("opponent_score", models.PositiveSmallIntegerField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("completed_at", models.DateTimeField(blank=True, null=True)),
                (
                    "challenger",
                    models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="sent_duels", to=settings.AUTH_USER_MODEL),
                ),
                (
                    "opponent",
                    models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="received_duels", to=settings.AUTH_USER_MODEL),
                ),
                (
                    "winner",
                    models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="won_duels", to=settings.AUTH_USER_MODEL),
                ),
            ],
            options={
                "ordering": ["-created_at"],
            },
        ),
        migrations.AddConstraint(
            model_name="duelchallenge",
            constraint=models.CheckConstraint(condition=~models.Q(("challenger", models.F("opponent"))), name="no_self_duel"),
        ),
    ]
