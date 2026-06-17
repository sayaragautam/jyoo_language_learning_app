from datetime import timedelta

from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.lessons.models import Lesson

from .models import GameRuleConfig, LessonAttempt, LessonProgress, UserGameState

MAX_LIVES = 5
LIFE_REFILL_SECONDS = 4 * 60 * 60
DEFAULT_LESSON_POINTS = 50
MAX_PRACTICE_AWARD = 100
STREAK_GRACE_HOURS = 48
LESSON_SECONDS_PER_QUESTION = 18
LESSON_TIMER_GRACE_SECONDS = 5


def active_rules():
    config = GameRuleConfig.active()
    return {
        "max_lives": config.max_lives if config else MAX_LIVES,
        "life_refill_seconds": config.life_refill_seconds if config else LIFE_REFILL_SECONDS,
        "default_lesson_points": config.default_lesson_points if config else DEFAULT_LESSON_POINTS,
        "max_practice_award": config.max_practice_award if config else MAX_PRACTICE_AWARD,
        "streak_grace_hours": config.streak_grace_hours if config else STREAK_GRACE_HOURS,
    }


def apply_life_refill(game_state, rules=None):
    rules = rules or active_rules()
    max_lives = rules["max_lives"]
    life_refill_seconds = rules["life_refill_seconds"]
    now = timezone.now()
    if game_state.lives >= max_lives:
        if not game_state.last_life_refill_at:
            game_state.last_life_refill_at = now
            game_state.save(update_fields=["last_life_refill_at", "updated_at"])
        return game_state

    refill_anchor = game_state.last_life_refill_at or game_state.updated_at or now
    elapsed_seconds = max(0, int((now - refill_anchor).total_seconds()))
    hearts_to_restore = elapsed_seconds // life_refill_seconds
    if hearts_to_restore <= 0:
        return game_state

    game_state.lives = min(max_lives, game_state.lives + hearts_to_restore)
    game_state.last_life_refill_at = now if game_state.lives == max_lives else refill_anchor + timedelta(seconds=hearts_to_restore * life_refill_seconds)
    game_state.save(update_fields=["lives", "last_life_refill_at", "updated_at"])
    return game_state


def next_life_refill_at(game_state, rules=None):
    rules = rules or active_rules()
    if game_state.lives >= rules["max_lives"]:
        return None
    anchor = game_state.last_life_refill_at or game_state.updated_at or timezone.now()
    return anchor + timedelta(seconds=rules["life_refill_seconds"])


def progress_payload(game_state, completed, rules=None):
    rules = rules or active_rules()
    next_refill = next_life_refill_at(game_state, rules)
    local_today = timezone.localdate()
    return {
        "points": game_state.points,
        "lives": game_state.lives,
        "max_lives": rules["max_lives"],
        "life_refill_seconds": rules["life_refill_seconds"],
        "next_life_refill_at": next_refill.isoformat() if next_refill else None,
        "streak": game_state.streak,
        "last_completed_at": game_state.last_completed_at.isoformat() if game_state.last_completed_at else None,
        "server_local_date": local_today.isoformat(),
        "server_weekday": local_today.weekday(),
        "completed_lessons": completed,
    }


def lesson_time_limit(lesson):
    question_count = lesson.questions.count()
    return max(75, min(240, question_count * LESSON_SECONDS_PER_QUESTION))


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def state(request):
    rules = active_rules()
    game_state, _ = UserGameState.objects.get_or_create(user=request.user)
    game_state = apply_life_refill(game_state, rules)
    completed = list(
        LessonProgress.objects.filter(user=request.user, is_completed=True).values_list("lesson_id", flat=True)
    )
    return Response(progress_payload(game_state, completed, rules))


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def start_lesson(request):
    lesson_id = str(request.data.get("lesson_id", ""))
    lesson = Lesson.objects.filter(id=lesson_id, is_active=True).prefetch_related("questions").first()
    if not lesson:
        return Response({"detail": "Lesson not found."}, status=404)
    limit = lesson_time_limit(lesson)
    attempt = LessonAttempt.objects.create(user=request.user, lesson_id=lesson_id, time_limit_seconds=limit)
    return Response(
        {
            "attempt_id": attempt.id,
            "lesson_id": lesson_id,
            "started_at": attempt.started_at.isoformat(),
            "time_limit_seconds": limit,
            "expires_at": (attempt.started_at + timedelta(seconds=limit)).isoformat(),
        },
        status=201,
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def complete_lesson(request):
    lesson_id = str(request.data.get("lesson_id", ""))
    rules = active_rules()
    points = int(request.data.get("points", rules["default_lesson_points"]))
    attempt_id = request.data.get("attempt_id")
    if not lesson_id:
        return Response({"detail": "lesson_id is required."}, status=400)

    now = timezone.now()
    attempt = None
    if attempt_id:
        attempt = LessonAttempt.objects.filter(id=attempt_id, user=request.user, lesson_id=lesson_id).first()
        if not attempt:
            return Response({"detail": "Lesson attempt not found."}, status=404)
        if attempt.status != LessonAttempt.Status.ACTIVE:
            return Response({"detail": "This lesson attempt is already closed."}, status=400)
        elapsed_seconds = (now - attempt.started_at).total_seconds()
        if elapsed_seconds > attempt.time_limit_seconds + LESSON_TIMER_GRACE_SECONDS:
            attempt.status = LessonAttempt.Status.EXPIRED
            attempt.completed_at = now
            attempt.save(update_fields=["status", "completed_at"])
            return Response(
                {
                    "detail": "Time is up. Restart the lesson to earn points.",
                    "timed_out": True,
                    "time_limit_seconds": attempt.time_limit_seconds,
                },
                status=400,
            )

    progress, created = LessonProgress.objects.get_or_create(
        user=request.user,
        lesson_id=lesson_id,
        defaults={"is_completed": True, "score": points, "completed_at": now},
    )
    game_state, _ = UserGameState.objects.get_or_create(user=request.user)
    game_state = apply_life_refill(game_state, rules)
    was_completed = progress.is_completed
    if not created and was_completed:
        if attempt:
            attempt.status = LessonAttempt.Status.COMPLETED
            attempt.completed_at = now
            attempt.save(update_fields=["status", "completed_at"])
        return Response({"points": game_state.points, "streak": game_state.streak, "completed_lesson": lesson_id})

    progress.is_completed = True
    progress.score = points
    progress.completed_at = now
    progress.save(update_fields=["is_completed", "score", "completed_at"])

    if created or not was_completed:
        game_state.points += points
    if game_state.last_completed_at and now - game_state.last_completed_at <= timedelta(hours=rules["streak_grace_hours"]):
        if now.date() != game_state.last_completed_at.date():
            game_state.streak += 1
    else:
        game_state.streak = 1
    game_state.last_completed_at = now
    game_state.save()
    if attempt:
        attempt.status = LessonAttempt.Status.COMPLETED
        attempt.completed_at = now
        attempt.points_awarded = points if created or not was_completed else 0
        attempt.save(update_fields=["status", "completed_at", "points_awarded"])
    return Response({"points": game_state.points, "streak": game_state.streak, "completed_lesson": lesson_id})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def spend_life(request):
    rules = active_rules()
    game_state, _ = UserGameState.objects.get_or_create(user=request.user)
    game_state = apply_life_refill(game_state, rules)
    if game_state.lives <= 0:
        return Response({"detail": "No hearts left.", **progress_payload(game_state, [], rules)}, status=400)

    if game_state.lives == rules["max_lives"]:
        game_state.last_life_refill_at = timezone.now()
    game_state.lives -= 1
    game_state.save(update_fields=["lives", "last_life_refill_at", "updated_at"])
    return Response(progress_payload(game_state, [], rules))


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def award_points(request):
    points = int(request.data.get("points", 0))
    rules = active_rules()
    reason = str(request.data.get("reason", "practice"))
    if points <= 0 or points > rules["max_practice_award"]:
        return Response({"detail": f"points must be between 1 and {rules['max_practice_award']}."}, status=400)

    game_state, _ = UserGameState.objects.get_or_create(user=request.user)
    game_state.points += points
    game_state.save(update_fields=["points", "updated_at"])
    return Response({"points": game_state.points, "awarded": points, "reason": reason})
