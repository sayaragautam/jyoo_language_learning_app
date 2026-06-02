from datetime import timedelta

from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import GameRuleConfig, LessonProgress, UserGameState

MAX_LIVES = 5
LIFE_REFILL_SECONDS = 4 * 60 * 60
DEFAULT_LESSON_POINTS = 50
MAX_PRACTICE_AWARD = 100
STREAK_GRACE_HOURS = 48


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
def complete_lesson(request):
    lesson_id = str(request.data.get("lesson_id", ""))
    rules = active_rules()
    points = int(request.data.get("points", rules["default_lesson_points"]))
    if not lesson_id:
        return Response({"detail": "lesson_id is required."}, status=400)

    now = timezone.now()
    progress, created = LessonProgress.objects.get_or_create(
        user=request.user,
        lesson_id=lesson_id,
        defaults={"is_completed": True, "score": points, "completed_at": now},
    )
    game_state, _ = UserGameState.objects.get_or_create(user=request.user)
    game_state = apply_life_refill(game_state, rules)
    was_completed = progress.is_completed
    if not created and was_completed:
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
