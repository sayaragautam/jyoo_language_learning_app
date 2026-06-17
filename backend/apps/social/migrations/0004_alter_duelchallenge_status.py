from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("social", "0003_real_duels_notifications"),
    ]

    operations = [
        migrations.AlterField(
            model_name="duelchallenge",
            name="status",
            field=models.CharField(
                choices=[
                    ("pending", "Pending"),
                    ("active", "Active"),
                    ("completed", "Completed"),
                    ("declined", "Declined"),
                    ("cancelled", "Cancelled"),
                ],
                default="pending",
                max_length=16,
            ),
        ),
    ]
