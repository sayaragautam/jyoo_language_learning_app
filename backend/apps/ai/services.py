import json
import base64
import os
import re
from typing import Any

import requests
from django.conf import settings

from .models import AIProviderConfig


class GeminiUnavailable(Exception):
    pass


APPROVED_CHAT_PHRASES = {
    "sorry": "chya ma",
    "thank you": "lasakusa",
    "thanks": "lasakusa",
    "please": "binti",
    "stop": "ase",
    "good morning": "subhay",
    "hello": "subhay",
    "yes": "kha",
    "no": "makhu",
    "okay": "jyu",
    "i": "ji",
    "nepalbhasa": "Nepalbhasa",
}


def _active_config():
    try:
        return AIProviderConfig.active()
    except Exception:
        return None


def _secret_value(setting_name: str, db_value: str = "") -> str:
    return getattr(settings, setting_name, "") or db_value or ""


def _config_value(setting_name: str, db_value: str = "", default: str = "") -> str:
    return os.getenv(setting_name, "") or db_value or default


def _clean_json(text: str) -> dict[str, Any]:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.strip("`")
        if cleaned.startswith("json"):
            cleaned = cleaned[4:]
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError as error:
        raise GeminiUnavailable("Gemini returned an unreadable response.") from error


def generate_json(system_instruction: str, payload: dict[str, Any], max_tokens: int = 180) -> dict[str, Any]:
    config = _active_config()
    api_key = _secret_value("GEMINI_API_KEY", getattr(config, "gemini_api_key", ""))
    model = _config_value("GEMINI_MODEL", getattr(config, "gemini_model", ""), "gemini-2.5-flash-lite")
    api_url = _config_value("GEMINI_API_URL", getattr(config, "gemini_api_url", ""), "https://generativelanguage.googleapis.com/v1beta")
    if not api_key:
        raise GeminiUnavailable("Gemini API key is not configured.")

    url = f"{api_url}/models/{model}:generateContent"
    body = {
        "systemInstruction": {"parts": [{"text": system_instruction}]},
        "contents": [{"role": "user", "parts": [{"text": json.dumps(payload, ensure_ascii=True)}]}],
        "generationConfig": {
            "temperature": 0.25,
            "topP": 0.8,
            "maxOutputTokens": max_tokens,
            "responseMimeType": "application/json",
        },
    }
    response = requests.post(
        url,
        headers={"Content-Type": "application/json", "X-goog-api-key": api_key},
        json=body,
        timeout=settings.GEMINI_TIMEOUT_SECONDS,
    )
    if response.status_code >= 400:
        raise GeminiUnavailable("Gemini request failed.")

    data = response.json()
    try:
        text = data["candidates"][0]["content"]["parts"][0]["text"]
    except (KeyError, IndexError, TypeError) as error:
        raise GeminiUnavailable("Gemini returned no usable text.") from error
    return _clean_json(text)


def _compact_text(text: Any) -> str:
    return re.sub(r"\s+", " ", str(text or "").strip())


def _normalize_lookup(text: Any) -> str:
    normalized = _compact_text(text).lower()
    normalized = re.sub(r"[^\w\s'-]", " ", normalized)
    return re.sub(r"\s+", " ", normalized).strip()


def _known_chat_words(payload: dict[str, Any]) -> set[str]:
    return {
        _compact_text(word).strip("'\"`.,!?")
        for word in payload.get("known_words") or []
        if _compact_text(word)
    }


def _allowed_chat_phrases(payload: dict[str, Any]) -> dict[str, str]:
    known_words = _known_chat_words(payload)
    if not known_words:
        return APPROVED_CHAT_PHRASES
    return {
        english: phrase
        for english, phrase in APPROVED_CHAT_PHRASES.items()
        if phrase in known_words
    }


def _phrase_label(english: str) -> str:
    return "thank you" if english == "thanks" else english


def local_chat(payload: dict[str, Any]) -> dict[str, str]:
    message = _normalize_lookup(payload.get("message"))
    phrasebook = _allowed_chat_phrases(payload)

    direct_question = any(
        trigger in message
        for trigger in ("how do i say", "how do you say", "say ", "translate", "what is")
    )
    for english, phrase in sorted(phrasebook.items(), key=lambda item: len(item[0]), reverse=True):
        if english in message and direct_question:
            label = _phrase_label(english)
            return {
                "reply": f"To say {label}, you can use '{phrase}'.",
                "practice": phrase,
                "next_prompt": "Want to say it twice?",
            }

    if "greeting" in message and "subhay" in phrasebook.values():
        return {
            "reply": "For a tiny greeting, try 'subhay'.",
            "practice": "subhay",
            "next_prompt": "Want a quick greeting drill?",
        }

    if "quiz" in message:
        return {
            "reply": "Quick quiz: which approved phrase matches your prompt?",
            "practice": "",
            "next_prompt": "Ask me for one phrase if you get stuck.",
        }

    if "drill" in message:
        practice = next(iter(dict.fromkeys(phrasebook.values())), "")
        return {
            "reply": "Tiny drill: listen once, say it twice, then use it in a small sentence.",
            "practice": practice,
            "next_prompt": "Want another phrase after that?",
        }

    return {
        "reply": "Ask for one approved phrase, like sorry, thank you, please, or stop.",
        "practice": "",
        "next_prompt": "Which phrase do you want?",
    }


def sanitize_chat_result(payload: dict[str, Any], result: dict[str, Any]) -> dict[str, str]:
    allowed_practice = set(_known_chat_words(payload)) | set(APPROVED_CHAT_PHRASES.values())
    practice = _compact_text(result.get("practice")).strip("'\"`.,!?")
    if practice not in allowed_practice:
        practice = ""

    reply = _compact_text(result.get("reply")) or local_chat(payload)["reply"]
    next_prompt = _compact_text(result.get("next_prompt")) or "Want a tiny speaking drill next?"
    return {
        "reply": reply,
        "practice": practice,
        "next_prompt": next_prompt,
    }


def chat_prompt_payload(payload: dict[str, Any]) -> dict[str, Any]:
    return {
        **payload,
        "known_phrases": _allowed_chat_phrases(payload),
    }


def _first_quoted(prompt: str) -> str:
    match = re.search(r'"([^"]+)"|\'([^\']+)\'', prompt)
    if not match:
        return ""
    return _compact_text(match.group(1) or match.group(2))


def _target_after_question(prompt: str) -> str:
    quoted = _first_quoted(prompt)
    if quoted:
        return quoted
    cleaned = _compact_text(prompt).rstrip("?!.")
    lowered = cleaned.lower()
    for prefix in ("how do you say ", "how do i say ", "write ", "say ", "choose "):
        if lowered.startswith(prefix):
            return cleaned[len(prefix):].strip()
    return ""


def local_hint(payload: dict[str, Any]) -> dict[str, str]:
    prompt = _compact_text(payload.get("prompt"))
    prompt_lower = prompt.lower()
    question_type = payload.get("question_type")
    target = _target_after_question(prompt)

    if question_type == "fitb":
        if target:
            message = f"Build the phrase for {target}; keep the word order tight."
        else:
            message = "Fill each blank with one lesson word; keep the phrase order tight."
    elif "what does" in prompt_lower or "mean" in prompt_lower:
        message = "Translate the quoted Nepalbhasa word; choose the English meaning."
    elif "how do you say" in prompt_lower or "how do i say" in prompt_lower:
        if target:
            message = f"Look for the Nepalbhasa phrase for {target}; skip different ideas."
        else:
            message = "Look for the Nepalbhasa phrase, not the English meaning."
    elif "choose" in prompt_lower:
        if target:
            message = f"Match the whole meaning of {target}; watch extra words."
        else:
            message = "Match the whole prompt meaning; watch extra or missing words."
    else:
        message = "Use the prompt direction: meaning, phrase, or word order."

    return {
        "title": "Small clue",
        "message": message,
    }


def _mentions_answer(message: str, answer: Any) -> bool:
    normalized_answer = _normalize_lookup(answer)
    if len(normalized_answer) < 3:
        return False
    normalized_message = _normalize_lookup(message)
    return bool(re.search(rf"(?<!\w){re.escape(normalized_answer)}(?!\w)", normalized_message))


def sanitize_hint_result(payload: dict[str, Any], result: dict[str, Any]) -> dict[str, str]:
    message = _compact_text(result.get("message"))
    title = _compact_text(result.get("title")) or "Small clue"
    weak_hint = any(
        phrase in message.lower()
        for phrase in ("do it on your own", "figure it out", "try yourself", "trust yourself", "you already know")
    )
    leaked_answer = any(_mentions_answer(message, answer) for answer in payload.get("correct_answer") or [])
    if not message or weak_hint or leaked_answer:
        return local_hint(payload)
    return {"title": title, "message": message}


def local_explanation(payload: dict[str, Any]) -> dict[str, str]:
    selected = ", ".join(payload.get("selected_answer") or ["that answer"])
    return {
        "title": "Try again",
        "message": f"{selected} does not match this prompt. Compare the sound and meaning, then try again.",
    }


def synthesize_crikk_tts(text: str, voice: str | None = None) -> dict[str, str]:
    config = _active_config()
    tts_cookie = _secret_value("CRIKK_TTS_COOKIE", getattr(config, "crikk_tts_cookie", ""))
    tts_url = _config_value("CRIKK_TTS_URL", getattr(config, "crikk_tts_url", ""), "https://crikk.com/api/tts/guest")
    tts_voice = voice or _config_value("CRIKK_TTS_VOICE", getattr(config, "crikk_tts_voice", ""), "ne-NP-HemkalaNeural")
    if not tts_cookie:
        raise GeminiUnavailable("Crikk TTS cookie is not configured.")

    response = requests.post(
        tts_url,
        headers={
            "accept": "*/*",
            "content-type": "application/json",
            "origin": "https://crikk.com",
            "referer": "https://crikk.com/text-to-speech/nepali",
            "user-agent": "Mozilla/5.0",
            "cookie": tts_cookie,
        },
        json={"text": text, "voice": tts_voice},
        timeout=settings.GEMINI_TIMEOUT_SECONDS,
    )
    content_type = response.headers.get("content-type", "audio/mpeg").split(";")[0]
    if response.status_code >= 400 or "json" in content_type:
        raise GeminiUnavailable("TTS request failed.")
    return {
        "mime_type": content_type or "audio/mpeg",
        "audio_base64": base64.b64encode(response.content).decode("ascii"),
    }
