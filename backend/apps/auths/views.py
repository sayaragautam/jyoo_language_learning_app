from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework import status

from .models import OTPRequest
from .serializers import CompleteOnboardingSerializer, PasswordLoginSerializer, PasswordRegisterSerializer, SendOTPSerializer, SetPasswordSerializer, VerifyOTPSerializer
from .services import TingTingOTPClient, generate_otp, hash_otp
from apps.progress.models import UserGameState


User = get_user_model()


def has_real_password(user):
    return bool(user.password) and user.has_usable_password()


def user_payload(user):
    game_state, _ = UserGameState.objects.get_or_create(user=user)
    return {
        "id": user.id,
        "phone_number": user.phone_number,
        "display_name": user.display_name,
        "avatar_mood": user.avatar_mood,
        "learning_language": user.learning_language,
        "starting_level": user.starting_level,
        "has_completed_onboarding": user.has_completed_onboarding,
        "has_password": has_real_password(user),
        "must_change_password": user.must_change_password,
        "points": game_state.points,
        "lives": game_state.lives,
        "streak": game_state.streak,
    }


@api_view(["POST"])
@permission_classes([AllowAny])
def send_otp(request):
    if not settings.ENABLE_OTP_RECOVERY:
        return Response({"detail": "OTP recovery is disabled. Please log in with your password."}, status=status.HTTP_403_FORBIDDEN)

    serializer = SendOTPSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    phone_number = serializer.validated_data["phone_number"]

    recent_count = OTPRequest.objects.filter(
        phone_number=phone_number,
        created_at__gte=timezone.now() - timedelta(minutes=10),
    ).count()
    if recent_count >= 3:
        return Response({"detail": "Too many OTP requests. Try again soon."}, status=status.HTTP_429_TOO_MANY_REQUESTS)

    otp = generate_otp()
    result = TingTingOTPClient().send_otp(phone_number, otp)
    if not result.sent:
        return Response({"detail": "OTP provider could not send the code.", "provider": result.payload}, status=502)

    OTPRequest.objects.create(
        phone_number=phone_number,
        otp_hash=hash_otp(phone_number, otp),
        provider_response=result.payload,
        expires_at=OTPRequest.expiry_time(),
    )
    response = {"message": "OTP sent.", "phone_number": phone_number}
    if result.payload.get("mock") and settings.EXPOSE_DEV_OTP:
        response["dev_otp"] = otp
    return Response(response)


@api_view(["POST"])
@permission_classes([AllowAny])
def verify_otp(request):
    serializer = VerifyOTPSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    phone_number = serializer.validated_data["phone_number"]
    otp = serializer.validated_data["otp"]

    otp_request = OTPRequest.objects.filter(phone_number=phone_number, is_used=False).order_by("-created_at").first()
    if not otp_request or not otp_request.is_valid():
        return Response({"detail": "OTP expired or unavailable."}, status=status.HTTP_400_BAD_REQUEST)

    otp_request.attempts += 1
    if otp_request.otp_hash != hash_otp(phone_number, otp):
        otp_request.save(update_fields=["attempts"])
        return Response({"detail": "Incorrect OTP."}, status=status.HTTP_400_BAD_REQUEST)

    otp_request.is_used = True
    otp_request.save(update_fields=["attempts", "is_used"])
    user = User.objects.filter(phone_number=phone_number).first()
    if not user:
        return Response({"detail": "Create your account with a password first."}, status=status.HTTP_400_BAD_REQUEST)
    token, _ = Token.objects.get_or_create(user=user)
    UserGameState.objects.get_or_create(user=user)
    return Response({"token": token.key, "user": user_payload(user)})


@api_view(["POST"])
@permission_classes([AllowAny])
def login_password(request):
    serializer = PasswordLoginSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    phone_number = serializer.validated_data["phone_number"]
    password = serializer.validated_data["password"]
    user = User.objects.filter(phone_number=phone_number).first()
    if not user or not has_real_password(user) or not user.check_password(password):
        return Response({"detail": "Incorrect phone number or password."}, status=status.HTTP_400_BAD_REQUEST)
    token, _ = Token.objects.get_or_create(user=user)
    UserGameState.objects.get_or_create(user=user)
    return Response({"token": token.key, "user": user_payload(user)})


@api_view(["POST"])
@permission_classes([AllowAny])
def register_password(request):
    serializer = PasswordRegisterSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    phone_number = serializer.validated_data["phone_number"]
    password = serializer.validated_data["password"]
    if User.objects.filter(phone_number=phone_number).exists():
        return Response({"detail": "This phone number already has a Jyoo account. Log in instead."}, status=status.HTTP_400_BAD_REQUEST)

    user = User(phone_number=phone_number, username=phone_number, display_name="Jyoo learner")
    user.set_password(password)
    user.must_change_password = False
    user.save()
    UserGameState.objects.get_or_create(user=user)
    token, _ = Token.objects.get_or_create(user=user)
    return Response({"token": token.key, "user": user_payload(user)}, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def set_password(request):
    serializer = SetPasswordSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    request.user.set_password(serializer.validated_data["password"])
    request.user.must_change_password = False
    request.user.save(update_fields=["password", "must_change_password"])
    Token.objects.filter(user=request.user).delete()
    token = Token.objects.create(user=request.user)
    return Response({"token": token.key, "user": user_payload(request.user)})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def me(request):
    return Response({"user": user_payload(request.user)})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def complete_onboarding(request):
    serializer = CompleteOnboardingSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    request.user.display_name = serializer.validated_data["display_name"]
    request.user.avatar_mood = serializer.validated_data["avatar_mood"]
    request.user.learning_language = serializer.validated_data["learning_language"]
    request.user.starting_level = serializer.validated_data.get("starting_level", "")
    request.user.has_completed_onboarding = True
    request.user.save(update_fields=["display_name", "avatar_mood", "learning_language", "starting_level", "has_completed_onboarding"])
    return Response({"user": user_payload(request.user)})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def logout(request):
    Token.objects.filter(user=request.user).delete()
    return Response(status=status.HTTP_204_NO_CONTENT)
