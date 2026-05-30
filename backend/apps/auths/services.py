import hashlib
import random
from dataclasses import dataclass

import requests
from django.conf import settings


def normalize_phone(number: str) -> str:
    return "".join(ch for ch in number.strip() if ch.isdigit() or ch == "+")


def generate_otp(length: int = 6) -> str:
    return "".join(str(random.randint(0, 9)) for _ in range(length))


def hash_otp(phone_number: str, otp: str) -> str:
    raw = f"{settings.SECRET_KEY}:{phone_number}:{otp}".encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


@dataclass
class OTPDeliveryResult:
    sent: bool
    payload: dict


class TingTingOTPClient:
    def send_otp(self, phone_number: str, otp: str) -> OTPDeliveryResult:
        message = "Jyoo says: your Patan shortcut code is {otp}. Quick quick!"
        payload = {
            "number": phone_number,
            "message": message,
            "sms_send_options": "text",
            "otp_options": "personnel",
            "otp": otp,
            "company_name": settings.TINGTING_COMPANY_NAME,
        }

        if not settings.TINGTING_SEND_REAL_SMS:
            safe_payload = {key: value for key, value in payload.items() if key != "otp"}
            return OTPDeliveryResult(sent=True, payload={"mock": True, "details": safe_payload})

        response = requests.post(
            settings.TINGTING_API_URL,
            json=payload,
            headers={"Authorization": f"Bearer {settings.TINGTING_API_TOKEN}"},
            timeout=12,
        )
        try:
            body = response.json()
        except ValueError:
            body = {"raw": response.text}

        return OTPDeliveryResult(sent=response.ok and body.get("success", False), payload=body)
