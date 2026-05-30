from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from apps.auths.models import OTPRequest

User = get_user_model()


@override_settings(TINGTING_SEND_REAL_SMS=False, ENABLE_OTP_RECOVERY=True, EXPOSE_DEV_OTP=True)
class OTPFlowTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.phone = "9851023212"
        self.user = User.objects.create(phone_number=self.phone, username=self.phone, display_name="Test learner")
        self.user.set_password("StrongPass1!")
        self.user.save(update_fields=["password"])

    def send_otp(self):
        response = self.client.post("/api/auth/send-otp/", {"phone_number": self.phone}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertIn("dev_otp", response.data)
        return response.data["dev_otp"]

    def test_correct_otp_matches_hash_and_logs_existing_user_in(self):
        otp = self.send_otp()
        response = self.client.post("/api/auth/verify-otp/", {"phone_number": self.phone, "otp": otp}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertIn("token", response.data)
        self.assertEqual(response.data["user"]["phone_number"], self.phone)
        self.assertTrue(OTPRequest.objects.latest("id").is_used)

    def test_wrong_otp_fails_and_increments_attempts(self):
        self.send_otp()
        response = self.client.post("/api/auth/verify-otp/", {"phone_number": self.phone, "otp": "000000"}, format="json")
        self.assertEqual(response.status_code, 400)
        otp_request = OTPRequest.objects.latest("id")
        self.assertEqual(otp_request.attempts, 1)
        self.assertFalse(otp_request.is_used)

    def test_used_otp_cannot_be_reused(self):
        otp = self.send_otp()
        first = self.client.post("/api/auth/verify-otp/", {"phone_number": self.phone, "otp": otp}, format="json")
        second = self.client.post("/api/auth/verify-otp/", {"phone_number": self.phone, "otp": otp}, format="json")
        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 400)

    def test_otp_does_not_create_new_passwordless_user(self):
        phone = "9811111111"
        send = self.client.post("/api/auth/send-otp/", {"phone_number": phone}, format="json")
        response = self.client.post("/api/auth/verify-otp/", {"phone_number": phone, "otp": send.data["dev_otp"]}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertFalse(User.objects.filter(phone_number=phone).exists())

    @override_settings(EXPOSE_DEV_OTP=False)
    def test_dev_otp_is_not_exposed_unless_explicitly_enabled(self):
        response = self.client.post("/api/auth/send-otp/", {"phone_number": self.phone}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("dev_otp", response.data)

    def test_mock_provider_response_does_not_store_raw_otp(self):
        otp = self.send_otp()
        otp_request = OTPRequest.objects.latest("id")
        self.assertNotIn(otp, str(otp_request.provider_response))


class PasswordAuthTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_register_and_login_with_password(self):
        payload = {"phone_number": "9800000001", "password": "StrongPass1!"}
        register = self.client.post("/api/auth/register-password/", payload, format="json")
        login = self.client.post("/api/auth/login-password/", payload, format="json")
        self.assertEqual(register.status_code, 201)
        self.assertEqual(login.status_code, 200)
        self.assertTrue(login.data["user"]["has_password"])
        self.assertFalse(login.data["user"]["must_change_password"])
