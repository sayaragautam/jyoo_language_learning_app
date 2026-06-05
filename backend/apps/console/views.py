from datetime import timedelta

from django.contrib.admin.views.decorators import staff_member_required
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.exceptions import PermissionDenied
from django.db.models import Avg, Q, Sum
from django.shortcuts import get_object_or_404, render
from django.urls import reverse
from django.utils import timezone

from apps.ai.models import AIProviderConfig
from apps.auths.models import OTPRequest
from apps.lessons.models import Lesson, PracticeGame, Question
from apps.progress.models import GameRuleConfig, LessonProgress, UserGameState
from apps.social.models import FriendRequest, Friendship


User = get_user_model()


def can(user, permission: str) -> bool:
    return user.is_superuser or user.has_perm(permission)


def admin_url(model_name: str, action: str = "changelist") -> str:
    return reverse(f"admin:{model_name}_{action}")


def admin_change_url(model_name: str, object_id: int) -> str:
    return reverse(f"admin:{model_name}_change", args=[object_id])


def percent(value: int, maximum: int) -> int:
    if maximum <= 0:
        return 0
    return max(3, round((value / maximum) * 100)) if value else 0


def base_context(request, title: str):
    return {
        "title": title,
        "nav": [
            ("Dashboard", reverse("console:dashboard")),
            ("Analytics", reverse("console:analytics")),
            ("Users", reverse("console:users")),
            ("Learning", reverse("console:learning")),
            ("Game Rules", reverse("console:game_rules")),
            ("Settings", reverse("console:settings")),
            ("Health", reverse("console:health")),
        ],
        "admin_index_url": reverse("admin:index"),
        "user": request.user,
    }


@staff_member_required(login_url="admin:login")
def dashboard(request):
    since = timezone.now() - timedelta(days=7)
    completed = LessonProgress.objects.filter(is_completed=True)
    context = base_context(request, "Dashboard")
    context.update(
        {
            "stats": [
                ("Users", User.objects.count(), "Registered learner accounts"),
                ("Active lessons", Lesson.objects.filter(is_active=True).count(), "Published lessons"),
                ("Questions", Question.objects.count(), "Total lesson prompts"),
                ("Completions", completed.count(), "All-time lesson completions"),
                ("7-day completions", completed.filter(completed_at__gte=since).count(), "Recent learning activity"),
                ("Friendships", Friendship.objects.count() // 2, "Accepted friend pairs"),
            ],
            "cards": [
                {
                    "title": "Users and RBAC",
                    "body": "Manage learners, staff users, groups, permissions, and account status.",
                    "href": reverse("console:users"),
                    "enabled": can(request.user, "users.view_user"),
                },
                {
                    "title": "Analytics",
                    "body": "Track daily completions, streak health, points, and top learner momentum.",
                    "href": reverse("console:analytics"),
                    "enabled": can(request.user, "progress.view_lessonprogress"),
                },
                {
                    "title": "Lessons, Courses, Games",
                    "body": "Create lessons, questions, pronunciation maps, and practice games.",
                    "href": reverse("console:learning"),
                    "enabled": can(request.user, "lessons.view_lesson"),
                },
                {
                    "title": "Game Logic",
                    "body": "Tune hearts, refill speed, rewards, and streak grace windows.",
                    "href": reverse("console:game_rules"),
                    "enabled": can(request.user, "progress.view_gameruleconfig"),
                },
                {
                    "title": "AI and TTS Settings",
                    "body": "Manage Gemini and TTS provider config from the backend.",
                    "href": reverse("console:settings"),
                    "enabled": can(request.user, "ai.view_aiproviderconfig"),
                },
            ],
        }
    )
    return render(request, "console/dashboard.html", context)


@staff_member_required(login_url="admin:login")
def users(request):
    if not can(request.user, "users.view_user"):
        raise PermissionDenied

    query = request.GET.get("q", "").strip()
    user_queryset = User.objects.select_related("game_state").order_by("-date_joined")
    if query:
        user_queryset = user_queryset.filter(
            Q(username__icontains=query)
            | Q(display_name__icontains=query)
            | Q(phone_number__icontains=query)
            | Q(email__icontains=query)
        )

    context = base_context(request, "Users")
    context.update(
        {
            "stats": [
                ("Total users", User.objects.count(), "All accounts"),
                ("Staff", User.objects.filter(is_staff=True).count(), "Can access admin tools"),
                ("Onboarded", User.objects.filter(has_completed_onboarding=True).count(), "Completed onboarding"),
                ("Groups", Group.objects.count(), "RBAC groups"),
            ],
            "actions": [
                ("Manage users", admin_url("users_user"), can(request.user, "users.view_user")),
                ("Add staff user", admin_url("users_user", "add"), can(request.user, "users.add_user")),
                ("Manage groups", admin_url("auth_group"), can(request.user, "auth.view_group")),
                ("OTP requests", admin_url("auths_otprequest"), can(request.user, "auths.view_otprequest")),
            ],
            "query": query,
            "users": user_queryset[:50],
        }
    )
    return render(request, "console/users.html", context)


@staff_member_required(login_url="admin:login")
def user_profile(request, user_id: int):
    if not can(request.user, "users.view_user"):
        raise PermissionDenied

    profile_user = get_object_or_404(User.objects.prefetch_related("groups"), pk=user_id)
    game_state = UserGameState.objects.filter(user=profile_user).first()
    progress_rows = list(LessonProgress.objects.filter(user=profile_user).order_by("-completed_at", "lesson_id")[:20])
    lesson_ids = {row.lesson_id for row in progress_rows}
    lesson_map = {
        str(lesson.id): lesson
        for lesson in Lesson.objects.filter(Q(id__in=[item for item in lesson_ids if item.isdigit()]) | Q(slug__in=lesson_ids))
    }
    lesson_map.update({lesson.slug: lesson for lesson in lesson_map.values()})

    completed = LessonProgress.objects.filter(user=profile_user, is_completed=True)
    total_lessons = Lesson.objects.filter(is_active=True).count()
    completed_count = completed.count()
    total_score = completed.aggregate(value=Sum("score"))["value"] or 0
    friend_count = Friendship.objects.filter(user=profile_user).count()
    otp_count = OTPRequest.objects.filter(phone_number=profile_user.phone_number).count()
    recent_requests = FriendRequest.objects.filter(Q(requester=profile_user) | Q(receiver=profile_user)).select_related(
        "requester", "receiver"
    )[:10]

    enriched_progress = []
    for progress in progress_rows:
        lesson = lesson_map.get(progress.lesson_id)
        enriched_progress.append(
            {
                "row": progress,
                "lesson_title": lesson.title if lesson else progress.lesson_id,
                "lesson_admin_url": admin_change_url("lessons_lesson", lesson.id) if lesson and can(request.user, "lessons.view_lesson") else "",
            }
        )

    context = base_context(request, profile_user.display_name or profile_user.phone_number)
    context.update(
        {
            "profile_user": profile_user,
            "game_state": game_state,
            "stats": [
                ("Points", game_state.points if game_state else 0, "Current earned points"),
                ("Lives", game_state.lives if game_state else 0, "Current heart balance"),
                ("Streak", game_state.streak if game_state else 0, "Current daily streak"),
                ("Completed", completed_count, f"Out of {total_lessons} active lessons"),
                ("Total score", total_score, "Sum of completed lesson scores"),
                ("Friends", friend_count, "Accepted friends"),
                ("OTP requests", otp_count, "Login verification attempts"),
                ("Groups", profile_user.groups.count(), "RBAC memberships"),
            ],
            "completion_percent": percent(completed_count, total_lessons),
            "progress_rows": enriched_progress,
            "recent_requests": recent_requests,
            "actions": [
                ("Edit user", admin_change_url("users_user", profile_user.id), can(request.user, "users.change_user")),
                (
                    "Game state",
                    admin_change_url("progress_usergamestate", game_state.id) if game_state else admin_url("progress_usergamestate", "add"),
                    can(request.user, "progress.change_usergamestate") if game_state else can(request.user, "progress.add_usergamestate"),
                ),
                (
                    "Lesson progress",
                    f"{admin_url('progress_lessonprogress')}?user__id__exact={profile_user.id}",
                    can(request.user, "progress.view_lessonprogress"),
                ),
                (
                    "OTP history",
                    f"{admin_url('auths_otprequest')}?phone_number__exact={profile_user.phone_number}",
                    can(request.user, "auths.view_otprequest"),
                ),
            ],
        }
    )
    return render(request, "console/user_profile.html", context)


@staff_member_required(login_url="admin:login")
def analytics(request):
    if not (can(request.user, "progress.view_lessonprogress") or can(request.user, "progress.view_usergamestate")):
        raise PermissionDenied

    today = timezone.localdate()
    days = [today - timedelta(days=offset) for offset in range(13, -1, -1)]
    completed = LessonProgress.objects.filter(is_completed=True)

    daily_rows = []
    for day in days:
        completions = completed.filter(completed_at__date=day).count()
        new_users = User.objects.filter(date_joined__date=day).count()
        daily_rows.append({"day": day, "completions": completions, "new_users": new_users})

    max_completions = max([row["completions"] for row in daily_rows] + [1])
    max_new_users = max([row["new_users"] for row in daily_rows] + [1])
    for row in daily_rows:
        row["completion_width"] = percent(row["completions"], max_completions)
        row["new_user_width"] = percent(row["new_users"], max_new_users)

    user_count = User.objects.count()
    states = UserGameState.objects.all()
    no_state_count = max(0, user_count - states.count())
    streak_buckets = [
        {"label": "0", "count": no_state_count + states.filter(streak=0).count()},
        {"label": "1", "count": states.filter(streak=1).count()},
        {"label": "2-3", "count": states.filter(streak__gte=2, streak__lte=3).count()},
        {"label": "4-7", "count": states.filter(streak__gte=4, streak__lte=7).count()},
        {"label": "8-14", "count": states.filter(streak__gte=8, streak__lte=14).count()},
        {"label": "15+", "count": states.filter(streak__gte=15).count()},
    ]
    max_bucket = max([bucket["count"] for bucket in streak_buckets] + [1])
    for bucket in streak_buckets:
        bucket["width"] = percent(bucket["count"], max_bucket)

    total_active_lessons = Lesson.objects.filter(is_active=True).count()
    possible_completions = user_count * total_active_lessons
    completed_count = completed.count()
    top_learners = UserGameState.objects.select_related("user").order_by("-points", "-streak", "-updated_at")[:10]
    stale_since = timezone.now() - timedelta(days=7)

    context = base_context(request, "Analytics")
    context.update(
        {
            "stats": [
                ("Completion rate", f"{round((completed_count / possible_completions) * 100, 1) if possible_completions else 0}%", "Completed active lesson slots"),
                ("14-day completions", sum(row["completions"] for row in daily_rows), "Recent lesson wins"),
                ("14-day new users", sum(row["new_users"] for row in daily_rows), "Fresh learner accounts"),
                ("Avg streak", round(states.aggregate(value=Avg("streak"))["value"] or 0, 1), "Across users with game state"),
                ("Total points", states.aggregate(value=Sum("points"))["value"] or 0, "All-time learner points"),
                ("At-risk learners", states.filter(last_completed_at__lt=stale_since).count(), "No completion in 7 days"),
            ],
            "daily_rows": daily_rows,
            "streak_buckets": streak_buckets,
            "top_learners": top_learners,
            "actions": [
                ("User profiles", reverse("console:users"), can(request.user, "users.view_user")),
                ("Lesson progress data", admin_url("progress_lessonprogress"), can(request.user, "progress.view_lessonprogress")),
                ("Game states", admin_url("progress_usergamestate"), can(request.user, "progress.view_usergamestate")),
                ("Lessons", admin_url("lessons_lesson"), can(request.user, "lessons.view_lesson")),
            ],
        }
    )
    return render(request, "console/analytics.html", context)


@staff_member_required(login_url="admin:login")
def learning(request):
    if not can(request.user, "lessons.view_lesson"):
        raise PermissionDenied

    context = base_context(request, "Learning")
    context.update(
        {
            "stats": [
                ("Lessons", Lesson.objects.count(), "Total lesson records"),
                ("Active lessons", Lesson.objects.filter(is_active=True).count(), "Visible to learners"),
                ("Questions", Question.objects.count(), "Lesson questions"),
                ("Practice games", PracticeGame.objects.count(), "Game records"),
            ],
            "actions": [
                ("Create lesson", admin_url("lessons_lesson", "add"), can(request.user, "lessons.add_lesson")),
                ("Manage lessons", admin_url("lessons_lesson"), can(request.user, "lessons.view_lesson")),
                ("Manage questions", admin_url("lessons_question"), can(request.user, "lessons.view_question")),
                ("Create practice game", admin_url("lessons_practicegame", "add"), can(request.user, "lessons.add_practicegame")),
                ("Manage practice games", admin_url("lessons_practicegame"), can(request.user, "lessons.view_practicegame")),
            ],
            "lessons": Lesson.objects.prefetch_related("questions")[:10],
        }
    )
    return render(request, "console/learning.html", context)


@staff_member_required(login_url="admin:login")
def game_rules(request):
    if not can(request.user, "progress.view_gameruleconfig"):
        raise PermissionDenied

    active = GameRuleConfig.active()
    context = base_context(request, "Game Rules")
    context.update(
        {
            "active_rules": active,
            "stats": [
                ("Avg streak", round(UserGameState.objects.aggregate(value=Avg("streak"))["value"] or 0, 1), "Average current streak"),
                ("Total points", UserGameState.objects.aggregate(value=Sum("points"))["value"] or 0, "All learner points"),
                ("Completed lessons", LessonProgress.objects.filter(is_completed=True).count(), "Saved completions"),
                ("Rule configs", GameRuleConfig.objects.count(), "Backend rule profiles"),
            ],
            "actions": [
                ("Create rule config", admin_url("progress_gameruleconfig", "add"), can(request.user, "progress.add_gameruleconfig")),
                ("Manage rule configs", admin_url("progress_gameruleconfig"), can(request.user, "progress.view_gameruleconfig")),
                ("User game states", admin_url("progress_usergamestate"), can(request.user, "progress.view_usergamestate")),
                ("Lesson progress", admin_url("progress_lessonprogress"), can(request.user, "progress.view_lessonprogress")),
            ],
        }
    )
    return render(request, "console/game_rules.html", context)


@staff_member_required(login_url="admin:login")
def settings(request):
    if not can(request.user, "ai.view_aiproviderconfig"):
        raise PermissionDenied

    active_ai = AIProviderConfig.active()
    active_rules = GameRuleConfig.active()
    context = base_context(request, "Settings")
    context.update(
        {
            "active_ai": active_ai,
            "active_rules": active_rules,
            "actions": [
                ("Create AI/TTS config", admin_url("ai_aiproviderconfig", "add"), can(request.user, "ai.add_aiproviderconfig")),
                ("Manage AI/TTS configs", admin_url("ai_aiproviderconfig"), can(request.user, "ai.view_aiproviderconfig")),
                ("Manage game rule configs", admin_url("progress_gameruleconfig"), can(request.user, "progress.view_gameruleconfig")),
                ("Django admin home", reverse("admin:index"), request.user.is_staff),
            ],
        }
    )
    return render(request, "console/settings.html", context)


@staff_member_required(login_url="admin:login")
def health(request):
    active_ai = AIProviderConfig.active()
    context = base_context(request, "Health")
    context.update(
        {
            "checks": [
                ("Database", "ok", "Django loaded data for this page successfully."),
                ("AI config", "ok" if active_ai and active_ai.gemini_api_key else "warn", "Gemini key is configured in env or active admin config." if active_ai else "No active admin AI config. Env vars may still be used."),
                ("TTS config", "ok" if active_ai and active_ai.crikk_tts_cookie else "warn", "TTS cookie is configured in active admin config." if active_ai else "No active admin TTS config. Env vars may still be used."),
                ("OTP recovery", "info", "Controlled by ENABLE_OTP_RECOVERY and SMS provider env settings."),
                ("RBAC", "ok", "Access is gated by Django staff login, groups, and model permissions."),
            ],
            "recent_otps": OTPRequest.objects.order_by("-created_at")[:8],
            "actions": [
                ("Django system admin", reverse("admin:index"), request.user.is_staff),
                ("OTP requests", admin_url("auths_otprequest"), can(request.user, "auths.view_otprequest")),
                ("AI/TTS configs", admin_url("ai_aiproviderconfig"), can(request.user, "ai.view_aiproviderconfig")),
            ],
        }
    )
    return render(request, "console/health.html", context)
