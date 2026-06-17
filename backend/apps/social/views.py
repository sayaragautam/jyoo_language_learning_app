from django.contrib.auth import get_user_model
from django.db.models import Q
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.auths.services import normalize_phone
from apps.progress.models import UserGameState

from .models import DuelChallenge, FriendRequest, Friendship

User = get_user_model()


def public_user_payload(user):
    state, _ = UserGameState.objects.get_or_create(user=user)
    return {
        "id": user.id,
        "phone_number": user.phone_number,
        "display_name": user.display_name or "Jyoo learner",
        "points": state.points,
        "streak": state.streak,
    }


def duel_payload(duel, viewer):
    challenger_done = duel.challenger_score is not None
    opponent_done = duel.opponent_score is not None
    viewer_score = duel.challenger_score if duel.challenger_id == viewer.id else duel.opponent_score
    other = duel.opponent if duel.challenger_id == viewer.id else duel.challenger
    return {
        "id": duel.id,
        "title": duel.title,
        "prompt": duel.prompt,
        "reward_points": duel.reward_points,
        "status": duel.status,
        "challenger": public_user_payload(duel.challenger),
        "opponent": public_user_payload(duel.opponent),
        "other": public_user_payload(other),
        "challenger_score": duel.challenger_score,
        "opponent_score": duel.opponent_score,
        "viewer_score": viewer_score,
        "viewer_has_played": viewer_score is not None,
        "both_played": challenger_done and opponent_done,
        "winner_id": duel.winner_id,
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
    friend_ids = Friendship.objects.filter(user=request.user).values_list("friend_id", flat=True)
    users = User.objects.filter(Q(id__in=friend_ids) | Q(id=request.user.id)).select_related("game_state")
    rows = sorted([public_user_payload(user) for user in users], key=lambda row: row["points"], reverse=True)
    return Response({"leaderboard": rows})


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

    title = str(request.data.get("title") or "Bahal Blitz")[:120]
    prompt = str(request.data.get("prompt") or "Five fast matches. Highest score takes the courtyard crown.")[:220]
    reward_points = int(request.data.get("reward_points") or 25)
    reward_points = max(5, min(75, reward_points))
    duel = DuelChallenge.objects.create(
        challenger=request.user,
        opponent=opponent,
        title=title,
        prompt=prompt,
        reward_points=reward_points,
        status=DuelChallenge.Status.ACTIVE,
    )
    return Response({"duel": duel_payload(duel, request.user)}, status=201)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def submit_duel_score(request, duel_id):
    duel = DuelChallenge.objects.filter(id=duel_id).select_related("challenger", "opponent", "winner").first()
    if not duel:
        return Response({"detail": "Duel not found."}, status=404)
    if request.user not in [duel.challenger, duel.opponent]:
        return Response({"detail": "This is not your duel."}, status=403)
    if duel.status == DuelChallenge.Status.COMPLETED:
        return Response({"detail": "This duel is already complete.", "duel": duel_payload(duel, request.user)}, status=400)

    score = int(request.data.get("score", 0))
    score = max(0, min(100, score))
    if request.user == duel.challenger:
        if duel.challenger_score is not None:
            return Response({"detail": "You already submitted this duel.", "duel": duel_payload(duel, request.user)}, status=400)
        duel.challenger_score = score
    else:
        if duel.opponent_score is not None:
            return Response({"detail": "You already submitted this duel.", "duel": duel_payload(duel, request.user)}, status=400)
        duel.opponent_score = score

    awarded = 0
    if duel.challenger_score is not None and duel.opponent_score is not None:
        duel.status = DuelChallenge.Status.COMPLETED
        duel.completed_at = timezone.now()
        if duel.challenger_score > duel.opponent_score:
            duel.winner = duel.challenger
        elif duel.opponent_score > duel.challenger_score:
            duel.winner = duel.opponent
        else:
            duel.winner = None
        if duel.winner:
            state, _ = UserGameState.objects.get_or_create(user=duel.winner)
            state.points += duel.reward_points
            state.save(update_fields=["points", "updated_at"])
            awarded = duel.reward_points

    duel.save()
    return Response({"duel": duel_payload(duel, request.user), "awarded": awarded})
