import random
import re
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import IntegerField, Q, Value
from django.db.models.functions import Coalesce
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.auths.services import normalize_phone
from apps.lessons.models import PracticePair, Question
from apps.progress.models import UserGameState

from .models import DuelChallenge, FriendRequest, Friendship, UserNotification

User = get_user_model()
DURATION_LIMIT_MS = 90 * 1000
DUEL_EXPIRY_HOURS = 48


def display_name(user):
    return user.display_name or "Jyoo learner"


def public_user_payload(user):
    state = getattr(user, "game_state", None)
    if state is None:
        state, _ = UserGameState.objects.get_or_create(user=user)
    return {
        "id": user.id,
        "phone_number": user.phone_number,
        "display_name": display_name(user),
        "points": state.points,
        "streak": state.streak,
    }


def league_for_points(points):
    if points >= 1200:
        return {"name": "Diamond League", "tier": "diamond", "color": "#7FE7EA"}
    if points >= 600:
        return {"name": "Ruby League", "tier": "ruby", "color": "#FF6B6B"}
    if points >= 250:
        return {"name": "Sapphire League", "tier": "sapphire", "color": "#1CB0F6"}
    if points >= 100:
        return {"name": "Amber League", "tier": "amber", "color": "#FFCF4F"}
    return {"name": "Bahal League", "tier": "bahal", "color": "#58CC02"}


def normalize_answer(value):
    return re.sub(r"\s+", " ", str(value or "").strip().casefold())


def visible_rounds(round_payload):
    return [
        {
            "id": row.get("id"),
            "mode": row.get("mode", "translate"),
            "prompt": row.get("prompt", ""),
            "choices": row.get("choices", []),
            "hint": row.get("hint", ""),
        }
        for row in round_payload or []
    ]


def shuffled_choices(correct, distractors):
    seen = []
    for value in [correct, *distractors]:
        value = str(value).strip()
        if value and value not in seen:
            seen.append(value)
    random.SystemRandom().shuffle(seen)
    return seen[:4]


def build_duel_rounds(total_rounds=7):
    rng = random.SystemRandom()
    rounds = []
    pairs = list(PracticePair.objects.select_related("game").filter(game__is_active=True))
    rng.shuffle(pairs)
    all_answers = [pair.answer for pair in pairs]
    all_prompts = [pair.prompt for pair in pairs]
    for pair in pairs[: max(total_rounds * 2, total_rounds)]:
        if len(rounds) >= total_rounds:
            break
        reverse = len(rounds) % 3 == 1
        if reverse:
            correct = pair.prompt
            prompt = f"What does \"{pair.answer}\" mean?"
            choices = shuffled_choices(correct, [item for item in all_prompts if item != correct])
        else:
            correct = pair.answer
            prompt = f"How do you say \"{pair.prompt}\"?"
            choices = shuffled_choices(correct, [item for item in all_answers if item != correct])
        if len(choices) < 2:
            continue
        rounds.append(
            {
                "id": f"pair-{pair.id}-{len(rounds) + 1}",
                "mode": "meaning" if reverse else "translate",
                "prompt": prompt,
                "choices": choices,
                "correct_answer": correct,
                "hint": pair.hint or pair.game.title,
            }
        )

    if len(rounds) < total_rounds:
        questions = list(Question.objects.select_related("lesson").filter(lesson__is_active=True, question_type=Question.MULTIPLE_CHOICE))
        rng.shuffle(questions)
        for question in questions:
            if len(rounds) >= total_rounds:
                break
            correct_answers = [str(answer).strip() for answer in question.correct_answer if str(answer).strip()]
            if not correct_answers:
                continue
            correct = correct_answers[0]
            choices = shuffled_choices(correct, [choice for choice in question.choices if choice != correct])
            if len(choices) < 2:
                continue
            rounds.append(
                {
                    "id": f"question-{question.id}-{len(rounds) + 1}",
                    "mode": "quiz",
                    "prompt": question.prompt,
                    "choices": choices,
                    "correct_answer": correct,
                    "hint": question.explanation or question.lesson.title,
                }
            )
    return rounds[:total_rounds]


def player_fields(duel, user):
    if duel.challenger_id == user.id:
        return {
            "score": "challenger_score",
            "accuracy": "challenger_accuracy",
            "duration": "challenger_duration_ms",
            "answers": "challenger_answers",
            "awarded": "challenger_points_awarded",
            "other_awarded": "opponent_points_awarded",
        }
    return {
        "score": "opponent_score",
        "accuracy": "opponent_accuracy",
        "duration": "opponent_duration_ms",
        "answers": "opponent_answers",
        "awarded": "opponent_points_awarded",
        "other_awarded": "challenger_points_awarded",
    }


def grade_duel(duel, submitted_answers, duration_ms):
    answer_map = {
        str(item.get("round_id")): normalize_answer(item.get("answer"))
        for item in submitted_answers
        if isinstance(item, dict)
    }
    results = []
    correct_count = 0
    for row in duel.round_payload or []:
        selected = answer_map.get(str(row.get("id")), "")
        correct = normalize_answer(row.get("correct_answer"))
        is_correct = bool(selected) and selected == correct
        correct_count += 1 if is_correct else 0
        results.append(
            {
                "round_id": row.get("id"),
                "answer": selected,
                "is_correct": is_correct,
                "correct_answer": row.get("correct_answer"),
            }
        )
    total = max(1, len(duel.round_payload or []))
    accuracy = round((correct_count / total) * 100)
    capped_duration = max(0, min(int(duration_ms or DURATION_LIMIT_MS), DURATION_LIMIT_MS))
    speed_bonus = max(0, 100 - round((capped_duration / DURATION_LIMIT_MS) * 100))
    score = min(1000, correct_count * 120 + accuracy * 4 + speed_bonus)
    return score, accuracy, capped_duration, results


def create_notification(user, *, kind, title, body, actor=None, metadata=None):
    return UserNotification.objects.create(
        user=user,
        actor=actor,
        kind=kind,
        title=title[:120],
        body=body[:240],
        metadata=metadata or {},
    )


def award_duel_points(duel):
    if duel.challenger_score is None or duel.opponent_score is None:
        return
    if duel.challenger_points_awarded or duel.opponent_points_awarded:
        return

    challenger_award = 5
    opponent_award = 5
    if duel.challenger_score > duel.opponent_score:
        duel.winner = duel.challenger
        challenger_award = duel.reward_points
    elif duel.opponent_score > duel.challenger_score:
        duel.winner = duel.opponent
        opponent_award = duel.reward_points
    else:
        split = max(5, duel.reward_points // 2)
        challenger_award = split
        opponent_award = split
        duel.winner = None

    for user, points in [(duel.challenger, challenger_award), (duel.opponent, opponent_award)]:
        state, _ = UserGameState.objects.get_or_create(user=user)
        state.points += points
        state.save(update_fields=["points", "updated_at"])

    duel.challenger_points_awarded = challenger_award
    duel.opponent_points_awarded = opponent_award


def duel_payload(duel, viewer):
    challenger_done = duel.challenger_score is not None
    opponent_done = duel.opponent_score is not None
    viewer_score = duel.challenger_score if duel.challenger_id == viewer.id else duel.opponent_score
    viewer_accuracy = duel.challenger_accuracy if duel.challenger_id == viewer.id else duel.opponent_accuracy
    viewer_awarded = duel.challenger_points_awarded if duel.challenger_id == viewer.id else duel.opponent_points_awarded
    viewer_duration_ms = duel.challenger_duration_ms if duel.challenger_id == viewer.id else duel.opponent_duration_ms
    other = duel.opponent if duel.challenger_id == viewer.id else duel.challenger
    return {
        "id": duel.id,
        "title": duel.title,
        "prompt": duel.prompt,
        "reward_points": duel.reward_points,
        "game_type": duel.game_type,
        "total_rounds": duel.total_rounds,
        "rounds": visible_rounds(duel.round_payload) if duel.status == DuelChallenge.Status.ACTIVE else [],
        "duration_limit_ms": DURATION_LIMIT_MS,
        "status": duel.status,
        "challenger": public_user_payload(duel.challenger),
        "opponent": public_user_payload(duel.opponent),
        "other": public_user_payload(other),
        "challenger_score": duel.challenger_score,
        "opponent_score": duel.opponent_score,
        "challenger_accuracy": duel.challenger_accuracy,
        "opponent_accuracy": duel.opponent_accuracy,
        "challenger_points_awarded": duel.challenger_points_awarded,
        "opponent_points_awarded": duel.opponent_points_awarded,
        "viewer_score": viewer_score,
        "viewer_accuracy": viewer_accuracy,
        "viewer_points_awarded": viewer_awarded,
        "viewer_duration_ms": viewer_duration_ms,
        "viewer_has_played": viewer_score is not None,
        "both_played": challenger_done and opponent_done,
        "winner_id": duel.winner_id,
        "accepted_at": duel.accepted_at,
        "expires_at": duel.expires_at,
        "created_at": duel.created_at,
        "completed_at": duel.completed_at,
    }


def friendship_exists(user, other):
    return Friendship.objects.filter(user=user, friend=other).exists()


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def friends(request):
    rows = Friendship.objects.filter(user=request.user).select_related("friend", "friend__game_state").order_by("friend__display_name")
    friend_payload = [public_user_payload(row.friend) for row in rows]
    incoming = FriendRequest.objects.filter(receiver=request.user, status=FriendRequest.Status.PENDING).select_related("requester")
    outgoing = FriendRequest.objects.filter(requester=request.user, status=FriendRequest.Status.PENDING).select_related("receiver")
    return Response({
        "friends": friend_payload,
        "duels": [
            duel_payload(row, request.user)
            for row in DuelChallenge.objects.filter(Q(challenger=request.user) | Q(opponent=request.user))
            .select_related("challenger", "opponent", "winner", "challenger__game_state", "opponent__game_state")
            .order_by("-created_at")[:12]
        ],
        "incoming_requests": [
            {"id": row.id, "user": public_user_payload(row.requester), "created_at": row.created_at}
            for row in incoming
        ],
        "outgoing_requests": [
            {"id": row.id, "user": public_user_payload(row.receiver), "created_at": row.created_at}
            for row in outgoing
        ],
    })


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def search_friend(request):
    phone_number = normalize_phone(str(request.data.get("phone_number", "")))
    if len(phone_number) < 8:
        return Response({"detail": "Enter a valid phone number."}, status=400)
    user = User.objects.filter(phone_number=phone_number).first()
    if not user:
        return Response({
            "exists": False,
            "phone_number": phone_number,
            "invite_message": "Come learn Nepalbhasa with me on Jyoo. Everyone can #jyoo",
        })
    if user == request.user:
        return Response({"detail": "That is your own Jyoo account."}, status=400)
    pending = FriendRequest.objects.filter(
        Q(requester=request.user, receiver=user) | Q(requester=user, receiver=request.user),
        status=FriendRequest.Status.PENDING,
    ).first()
    return Response({
        "exists": True,
        "user": public_user_payload(user),
        "is_friend": friendship_exists(request.user, user),
        "pending_request_id": pending.id if pending else None,
        "pending_direction": "outgoing" if pending and pending.requester_id == request.user.id else "incoming" if pending else None,
    })


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def friend_requests(request):
    receiver_id = request.data.get("receiver_id")
    receiver = User.objects.filter(id=receiver_id).first()
    if not receiver:
        return Response({"detail": "Jyoo learner not found."}, status=404)
    if receiver == request.user:
        return Response({"detail": "You cannot friend yourself."}, status=400)
    if friendship_exists(request.user, receiver):
        return Response({"detail": "You are already friends."}, status=400)

    reverse_pending = FriendRequest.objects.filter(
        requester=receiver,
        receiver=request.user,
        status=FriendRequest.Status.PENDING,
    ).first()
    if reverse_pending:
        return accept_request(reverse_pending, request.user)

    request_row, created = FriendRequest.objects.get_or_create(
        requester=request.user,
        receiver=receiver,
        defaults={"status": FriendRequest.Status.PENDING},
    )
    if not created and request_row.status == FriendRequest.Status.REJECTED:
        request_row.status = FriendRequest.Status.PENDING
        request_row.responded_at = None
        request_row.save(update_fields=["status", "responded_at"])
    return Response({"request": {"id": request_row.id, "status": request_row.status, "user": public_user_payload(receiver)}})


def accept_request(friend_request, acting_user):
    if friend_request.receiver != acting_user:
        return Response({"detail": "Only the receiver can accept this request."}, status=403)
    friend_request.status = FriendRequest.Status.ACCEPTED
    friend_request.responded_at = timezone.now()
    friend_request.save(update_fields=["status", "responded_at"])
    Friendship.objects.get_or_create(user=friend_request.requester, friend=friend_request.receiver)
    Friendship.objects.get_or_create(user=friend_request.receiver, friend=friend_request.requester)
    create_notification(
        friend_request.requester,
        actor=friend_request.receiver,
        kind=UserNotification.Kind.FRIEND_ACCEPTED,
        title=f"{display_name(friend_request.receiver)} accepted your request",
        body="You can now practice, compare points, and start language duels together.",
        metadata={"friend_id": friend_request.receiver_id},
    )
    return Response({"request": {"id": friend_request.id, "status": friend_request.status}, "friend": public_user_payload(friend_request.requester)})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def respond_friend_request(request, request_id):
    action = request.data.get("action")
    friend_request = FriendRequest.objects.filter(id=request_id).select_related("requester", "receiver").first()
    if not friend_request:
        return Response({"detail": "Friend request not found."}, status=404)
    if friend_request.receiver != request.user:
        return Response({"detail": "Only the receiver can respond to this request."}, status=403)
    if friend_request.status != FriendRequest.Status.PENDING:
        return Response({"detail": "This request has already been handled."}, status=400)
    if action == "accept":
        return accept_request(friend_request, request.user)
    if action == "reject":
        friend_request.status = FriendRequest.Status.REJECTED
        friend_request.responded_at = timezone.now()
        friend_request.save(update_fields=["status", "responded_at"])
        return Response({"request": {"id": friend_request.id, "status": friend_request.status}})
    return Response({"detail": "action must be accept or reject."}, status=400)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def leaderboard(request):
    users = (
        User.objects.filter(is_active=True)
        .select_related("game_state")
        .annotate(total_points=Coalesce("game_state__points", Value(0), output_field=IntegerField()))
        .order_by("-total_points", "display_name")[:100]
    )
    rows = [public_user_payload(user) for user in users]
    ranked = []
    viewer_rank = None
    for index, row in enumerate(rows, start=1):
        row["rank"] = index
        row["is_viewer"] = row["id"] == request.user.id
        row["league"] = league_for_points(row["points"])["name"]
        if row["is_viewer"]:
            viewer_rank = index
        ranked.append(row)

    if viewer_rank is None:
        viewer_state, _ = UserGameState.objects.get_or_create(user=request.user)
        higher_count = (
            UserGameState.objects.filter(points__gt=viewer_state.points).count()
            + UserGameState.objects.filter(points=viewer_state.points, user__display_name__lt=display_name(request.user)).count()
        )
        viewer_rank = higher_count + 1
    viewer_state, _ = UserGameState.objects.get_or_create(user=request.user)
    league = league_for_points(viewer_state.points)
    return Response(
        {
            "leaderboard": ranked,
            "viewer_rank": viewer_rank,
            "league": {
                **league,
                "qualifying_rank": 10,
                "season_ends_in_days": 3,
                "subtitle": "Top 10 qualify for the weekend tournament",
            },
        }
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def friend_profile(request, user_id):
    user = User.objects.filter(id=user_id).first()
    if not user:
        return Response({"detail": "Jyoo learner not found."}, status=404)
    if user != request.user and not friendship_exists(request.user, user):
        return Response({"detail": "You can only view accepted friends."}, status=403)
    payload = public_user_payload(user)
    payload["is_self"] = user == request.user
    duels = DuelChallenge.objects.filter(
        Q(challenger=request.user, opponent=user) | Q(challenger=user, opponent=request.user)
    ).select_related("challenger", "opponent", "winner", "challenger__game_state", "opponent__game_state")[:8]
    return Response({"user": payload, "duels": [duel_payload(row, request.user) for row in duels]})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def create_duel(request):
    return Response({"detail": "Friends Clash is coming soon."}, status=503)
    opponent_id = request.data.get("opponent_id")
    opponent = User.objects.filter(id=opponent_id).first()
    if not opponent:
        return Response({"detail": "Jyoo learner not found."}, status=404)
    if opponent == request.user:
        return Response({"detail": "You cannot duel yourself."}, status=400)
    if not friendship_exists(request.user, opponent):
        return Response({"detail": "Duels are only for accepted friends."}, status=403)

    active_count = DuelChallenge.objects.filter(
        Q(challenger=request.user, opponent=opponent) | Q(challenger=opponent, opponent=request.user),
        status__in=[DuelChallenge.Status.PENDING, DuelChallenge.Status.ACTIVE],
    ).count()
    if active_count >= 3:
        return Response({"detail": "Clear one active duel before starting another."}, status=400)

    title = str(request.data.get("title") or "Friends Clash")[:120]
    prompt = str(request.data.get("prompt") or "Race through the same Nepalbhasa questions. Accuracy wins, speed breaks close calls.")[:220]
    reward_points = int(request.data.get("reward_points") or 25)
    reward_points = max(10, min(100, reward_points))
    total_rounds = int(request.data.get("total_rounds") or 7)
    total_rounds = max(5, min(10, total_rounds))
    rounds = build_duel_rounds(total_rounds)
    if len(rounds) < 5:
        return Response({"detail": "Add more lesson questions or practice pairs before starting duels."}, status=400)
    duel = DuelChallenge.objects.create(
        challenger=request.user,
        opponent=opponent,
        title=title,
        prompt=prompt,
        reward_points=reward_points,
        total_rounds=len(rounds),
        round_payload=rounds,
        status=DuelChallenge.Status.PENDING,
        expires_at=timezone.now() + timedelta(hours=DUEL_EXPIRY_HOURS),
    )
    create_notification(
        opponent,
        actor=request.user,
        kind=UserNotification.Kind.DUEL_CHALLENGE,
        title=f"{display_name(request.user)} challenged you",
        body=f"{title}: win up to {reward_points} points by answering a real language round.",
        metadata={"duel_id": duel.id},
    )
    return Response({"duel": duel_payload(duel, request.user)}, status=201)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def respond_duel(request, duel_id):
    return Response({"detail": "Friends Clash is coming soon."}, status=503)
    duel = DuelChallenge.objects.filter(id=duel_id).select_related("challenger", "opponent", "winner").first()
    if not duel:
        return Response({"detail": "Duel not found."}, status=404)
    if request.user != duel.opponent:
        return Response({"detail": "Only the challenged friend can respond."}, status=403)
    if duel.status != DuelChallenge.Status.PENDING:
        return Response({"detail": "This duel is not waiting for a response.", "duel": duel_payload(duel, request.user)}, status=400)
    if duel.expires_at and duel.expires_at < timezone.now():
        duel.status = DuelChallenge.Status.CANCELLED
        duel.save(update_fields=["status"])
        return Response({"detail": "This duel has expired.", "duel": duel_payload(duel, request.user)}, status=400)

    action = request.data.get("action")
    if action == "accept":
        duel.status = DuelChallenge.Status.ACTIVE
        duel.accepted_at = timezone.now()
        duel.save(update_fields=["status", "accepted_at"])
        create_notification(
            duel.challenger,
            actor=request.user,
            kind=UserNotification.Kind.DUEL_ACCEPTED,
            title=f"{display_name(request.user)} accepted your duel",
            body="The round is live. Play it before the challenge expires.",
            metadata={"duel_id": duel.id},
        )
        return Response({"duel": duel_payload(duel, request.user)})
    if action == "decline":
        duel.status = DuelChallenge.Status.DECLINED
        duel.declined_at = timezone.now()
        duel.save(update_fields=["status", "declined_at"])
        return Response({"duel": duel_payload(duel, request.user)})
    return Response({"detail": "action must be accept or decline."}, status=400)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def submit_duel_answers(request, duel_id):
    return Response({"detail": "Friends Clash is coming soon."}, status=503)
    with transaction.atomic():
        duel = (
            DuelChallenge.objects.select_for_update()
            .select_related("challenger", "opponent", "winner")
            .filter(id=duel_id)
            .first()
        )
        if not duel:
            return Response({"detail": "Duel not found."}, status=404)
        if request.user not in [duel.challenger, duel.opponent]:
            return Response({"detail": "This is not your duel."}, status=403)
        if duel.status == DuelChallenge.Status.PENDING:
            return Response({"detail": "Your friend has to accept this duel first.", "duel": duel_payload(duel, request.user)}, status=400)
        if duel.status == DuelChallenge.Status.COMPLETED:
            return Response({"detail": "This duel is already complete.", "duel": duel_payload(duel, request.user)}, status=400)
        if duel.status != DuelChallenge.Status.ACTIVE:
            return Response({"detail": "This duel is not playable.", "duel": duel_payload(duel, request.user)}, status=400)
        if duel.expires_at and duel.expires_at < timezone.now():
            duel.status = DuelChallenge.Status.CANCELLED
            duel.save(update_fields=["status"])
            return Response({"detail": "This duel has expired.", "duel": duel_payload(duel, request.user)}, status=400)

        fields = player_fields(duel, request.user)
        if getattr(duel, fields["score"]) is not None:
            return Response({"detail": "You already submitted this duel.", "duel": duel_payload(duel, request.user)}, status=400)

        submitted_answers = request.data.get("answers", [])
        if not isinstance(submitted_answers, list):
            return Response({"detail": "answers must be a list."}, status=400)
        score, accuracy, duration_ms, answer_results = grade_duel(duel, submitted_answers, request.data.get("duration_ms"))
        setattr(duel, fields["score"], score)
        setattr(duel, fields["accuracy"], accuracy)
        setattr(duel, fields["duration"], duration_ms)
        setattr(duel, fields["answers"], answer_results)

        if duel.challenger_score is not None and duel.opponent_score is not None:
            duel.status = DuelChallenge.Status.COMPLETED
            duel.completed_at = timezone.now()
            award_duel_points(duel)

        duel.save()

    if duel.status == DuelChallenge.Status.COMPLETED:
        for user, actor, points, accuracy in [
            (duel.challenger, duel.opponent, duel.challenger_points_awarded, duel.challenger_accuracy),
            (duel.opponent, duel.challenger, duel.opponent_points_awarded, duel.opponent_accuracy),
        ]:
            if duel.winner_id == user.id:
                title = "You won the duel"
                body = f"+{points} points. Accuracy {accuracy}%."
            elif duel.winner_id is None:
                title = "Duel ended in a draw"
                body = f"Both learners earned +{points} points."
            else:
                title = "Duel completed"
                body = f"You earned +{points} practice points. Review the answers and run it back."
            create_notification(
                user,
                actor=actor,
                kind=UserNotification.Kind.DUEL_COMPLETED,
                title=title,
                body=body,
                metadata={"duel_id": duel.id},
            )

    return Response({"duel": duel_payload(duel, request.user), "awarded": getattr(duel, player_fields(duel, request.user)["awarded"])})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def submit_duel_score(request, duel_id):
    return Response({"detail": "Duel scores are graded by submitted answers now. Use the answers endpoint."}, status=410)


def notification_payload(notification):
    return {
        "id": notification.id,
        "kind": notification.kind,
        "title": notification.title,
        "body": notification.body,
        "metadata": notification.metadata,
        "is_read": notification.read_at is not None,
        "created_at": notification.created_at,
        "actor": public_user_payload(notification.actor) if notification.actor else None,
    }


def level_for_points(points):
    if points >= 1200:
        return "Jyoo Champion"
    if points >= 600:
        return "Rooftop Rival"
    if points >= 250:
        return "Market Sprinter"
    if points >= 100:
        return "Bahal Builder"
    return "Fresh Learner"


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def notifications(request):
    state, _ = UserGameState.objects.get_or_create(user=request.user)
    rows = UserNotification.objects.filter(user=request.user).select_related("actor", "actor__game_state")[:20]
    pending_duels = DuelChallenge.objects.filter(opponent=request.user, status=DuelChallenge.Status.PENDING).count()
    smart = [
        {
            "id": "points-summary",
            "kind": "points",
            "title": f"{state.points} total points",
            "body": f"Current level: {level_for_points(state.points)}.",
            "metadata": {"points": state.points, "level": level_for_points(state.points)},
            "is_read": True,
            "created_at": state.updated_at,
            "actor": None,
        },
        {
            "id": "level-summary",
            "kind": "level",
            "title": f"{level_for_points(state.points)} level",
            "body": f"{state.streak} day streak. Finish lessons or duels to climb faster.",
            "metadata": {"streak": state.streak},
            "is_read": True,
            "created_at": state.updated_at,
            "actor": None,
        },
    ]
    if state.lives >= 5:
        smart.append(
            {
                "id": "heart-reset",
                "kind": "heart_reset",
                "title": "Your hearts are full",
                "body": "You can jump back into lessons without waiting.",
                "metadata": {"lives": state.lives},
                "is_read": True,
                "created_at": state.updated_at,
                "actor": None,
            }
        )
    return Response(
        {
            "notifications": [notification_payload(row) for row in rows],
            "smart_notifications": smart,
            "unread_count": UserNotification.objects.filter(user=request.user, read_at__isnull=True).count(),
            "pending_duels": pending_duels,
        }
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def mark_notifications_read(request):
    UserNotification.objects.filter(user=request.user, read_at__isnull=True).update(read_at=timezone.now())
    return Response({"ok": True})
