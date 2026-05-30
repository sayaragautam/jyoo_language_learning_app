from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError

from .services import normalize_phone


class SendOTPSerializer(serializers.Serializer):
    phone_number = serializers.CharField(max_length=32)

    def validate_phone_number(self, value):
        normalized = normalize_phone(value)
        if len(normalized) < 8:
            raise serializers.ValidationError("Enter a valid phone number.")
        return normalized


class VerifyOTPSerializer(serializers.Serializer):
    phone_number = serializers.CharField(max_length=32)
    otp = serializers.CharField(min_length=4, max_length=8)

    def validate_phone_number(self, value):
        return normalize_phone(value)


class PasswordLoginSerializer(serializers.Serializer):
    phone_number = serializers.CharField(max_length=32)
    password = serializers.CharField(min_length=8, max_length=128, trim_whitespace=False)

    def validate_phone_number(self, value):
        return normalize_phone(value)


class PasswordRegisterSerializer(serializers.Serializer):
    phone_number = serializers.CharField(max_length=32)
    password = serializers.CharField(min_length=8, max_length=128, trim_whitespace=False)

    def validate_phone_number(self, value):
        return normalize_phone(value)

    def validate_password(self, value):
        try:
            validate_password(value)
        except DjangoValidationError as error:
            raise serializers.ValidationError(list(error.messages))
        return value


class SetPasswordSerializer(serializers.Serializer):
    password = serializers.CharField(min_length=8, max_length=128, trim_whitespace=False)

    def validate_password(self, value):
        try:
            validate_password(value)
        except DjangoValidationError as error:
            raise serializers.ValidationError(list(error.messages))
        return value


class CompleteOnboardingSerializer(serializers.Serializer):
    display_name = serializers.CharField(max_length=120)
    avatar_mood = serializers.ChoiceField(choices=["delighted", "joy", "dogged", "cute", "excited", "neutral"], default="delighted")
    learning_language = serializers.CharField(max_length=64, default="Nepalbhasa")
    starting_level = serializers.CharField(max_length=120, required=False, allow_blank=True)

    def validate_display_name(self, value):
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError("Display name must be at least 2 characters.")
        return cleaned
