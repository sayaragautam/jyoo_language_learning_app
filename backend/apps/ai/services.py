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
    "again": "puna",
    "big": "thulo",
    "carefully": "ramro",
    "cheap": "sasto",
    "come": "wa",
    "delicious": "mitho",
    "eat": "na",
    "expensive": "maha",
    "father": "baa",
    "fire": "mim",
    "give": "biu",
    "go": "ya",
    "good morning": "subhay",
    "hello": "subhay",
    "here": "thwo",
    "home": "chhen",
    "how much": "guli",
    "i": "ji",
    "i am learning nepalbhasa": "ji Nepalbhasa sikay",
    "i learn nepalbhasa": "ji Nepalbhasa sikay",
    "learn": "sikay",
    "left": "dabu",
    "listen": "nya",
    "mother": "maa",
    "nearby": "neta",
    "nepalbhasa": "Nepalbhasa",
    "no": "makhu",
    "okay": "jyu",
    "one": "chha",
    "pack": "lapte",
    "please": "binti",
    "remember": "samjhay",
    "rice": "ja",
    "right": "jwa",
    "say": "dha",
    "see you": "yana",
    "sorry": "chya ma",
    "small": "chhota",
    "stop": "ase",
    "tea": "chaa",
    "temple": "dega",
    "temple nearby": "dega neta",
    "thank you": "lasakusa",
    "thank you see you": "subhay yana",
    "thanks": "lasakusa",
    "this": "thwo",
    "welcome": "subhay",
    "where": "gana",
    "yes": "kha",
}

CHAT_DEVANAGARI = {
    "ase": "असे",
    "baa": "बा",
    "binti": "बिन्ती",
    "biu": "बिउ",
    "chaa": "चा",
    "chha": "छ",
    "chhen": "छें",
    "chhota": "छोटा",
    "chya ma": "छ्य मा",
    "dabu": "दाबु",
    "dega": "देग",
    "dega neta": "देग नेता",
    "dha": "धा",
    "gana": "गन",
    "guli": "गुलि",
    "ja": "जा",
    "ji": "जि",
    "ji Nepalbhasa sikay": "जि नेपालभाषा सिकय",
    "jwa": "ज्व",
    "jyu": "ज्यु",
    "kha": "ख",
    "lapte": "लप्ते",
    "lasakusa": "लसकुसा",
    "maa": "मा",
    "maha": "मह",
    "makhu": "मखु",
    "mim": "मिम",
    "mitho": "मिठो",
    "na": "न",
    "Nepalbhasa": "नेपालभाषा",
    "neta": "नेता",
    "nya": "न्य",
    "puna": "पुना",
    "ramro": "राम्रो",
    "samjhay": "सम्झय",
    "sasto": "सस्तो",
    "sikay": "सिकय",
    "subhay": "सुभाय",
    "subhay yana": "सुभाय याना",
    "thulo": "थुलो",
    "thwo": "थ्वो",
    "wa": "वा",
    "ya": "या",
    "yana": "याना",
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


def _english_for_phrase(phrase: str) -> str:
    for english, mapped_phrase in APPROVED_CHAT_PHRASES.items():
        if mapped_phrase == phrase and english != "thanks":
            return _phrase_label(english)
    return "practice phrase"


def _format_chat_phrase(phrase: str, english: str, lead: str = "Use this common beginner form.") -> str:
    return (
        f"{lead}\n"
        f"Devanagari: {CHAT_DEVANAGARI.get(phrase, phrase)}\n"
        f"Romanized: {phrase}\n"
        f"English: {english}"
    )


def _direct_translation_target(message: str) -> str:
    patterns = [
        r"how do (?:i|you|u) say (?P<target>.+?)(?: in (?:newari|nepal bhasa|nepalbhasa))?$",
        r"translate (?P<target>.+?)(?: to (?:newari|nepal bhasa|nepalbhasa))?$",
        r"what is (?P<target>.+?)(?: in (?:newari|nepal bhasa|nepalbhasa))?$",
    ]
    for pattern in patterns:
        match = re.search(pattern, message)
        if match:
            return _normalize_lookup(match.group("target"))
    return ""


def local_chat(payload: dict[str, Any]) -> dict[str, str]:
    message = _normalize_lookup(payload.get("message"))
    phrasebook = _allowed_chat_phrases(payload)
    available_phrases = list(dict.fromkeys(phrasebook.values()))

    target = _direct_translation_target(message)
    if target:
        for english, phrase in sorted(phrasebook.items(), key=lambda item: len(item[0]), reverse=True):
            if target == english:
                label = _phrase_label(english)
                return {
                    "reply": _format_chat_phrase(phrase, label),
                    "practice": phrase,
                    "next_prompt": "Say it back once.",
                }
        practice = next((phrase for phrase in ("lasakusa", "subhay", "jyu") if phrase in available_phrases), "")
        return {
            "reply": f"I do not know the Nepal Bhasa for \"{target}\" yet. I can translate only approved lesson words right now.",
            "practice": practice,
            "next_prompt": "Try a lesson word.",
        }

    direct_question = any(trigger in message for trigger in ("say ", "translate", "what is"))
    for english, phrase in sorted(phrasebook.items(), key=lambda item: len(item[0]), reverse=True):
        if direct_question and re.search(rf"(^|\\s){re.escape(english)}($|\\s)", message):
            label = _phrase_label(english)
            return {
                "reply": _format_chat_phrase(phrase, label),
                "practice": phrase,
                "next_prompt": "Say it back once.",
            }

    if any(word in message for word in ("talk", "chat", "conversation", "naturally", "natural")):
        practice = next((phrase for phrase in ("subhay", "ji", "Nepalbhasa") if phrase in available_phrases), "")
        return {
            "reply": "Yes. I will keep it truthful and practical. Tell me one real thing from your day, and I will turn only the known parts into Nepal Bhasa.",
            "practice": practice,
            "next_prompt": "What did your day look like?",
        }

    if "greeting" in message and "subhay" in phrasebook.values():
        return {
            "reply": _format_chat_phrase("subhay", "hello / good morning", "A friendly beginner greeting is this."),
            "practice": "subhay",
            "next_prompt": "Use it to greet me.",
        }

    if "quiz" in message or "test" in message:
        practice = available_phrases[0] if available_phrases else ""
        return {
            "reply": "Quick quiz: I give English, you answer in Nepal Bhasa. Start with: thank you.",
            "practice": practice,
            "next_prompt": "Reply with the phrase.",
        }

    if "drill" in message or "practice" in message:
        practice = next((phrase for phrase in ("lasakusa", "chya ma", "binti", "chaa") if phrase in available_phrases), "")
        return {
            "reply": "Tiny drill: hear it, say it twice, then use it in one real sentence. I will correct the most important issue first.",
            "practice": practice,
            "next_prompt": "Say the phrase back.",
        }

    if any(word in message for word in ("market", "tea", "price", "buy", "shop")):
        practice = next((phrase for phrase in ("chaa", "guli", "biu", "maha") if phrase in available_phrases), "")
        return {
            "reply": "Market mode: keep it short and useful. We can practice tea, price, this one, cheap, and give.",
            "practice": practice,
            "next_prompt": "Tea or price first?",
        }

    if any(word in message for word in ("sad", "tired", "bored", "hard", "confused", "stuck")):
        practice = next((phrase for phrase in ("ramro", "puna", "jyu") if phrase in available_phrases), "")
        return {
            "reply": "That is normal. We can slow down: one phrase, one sound, one small win.",
            "practice": practice,
            "next_prompt": "What felt hardest?",
        }

    if any(word in message for word in ("code", "coding", "politics", "political", "server", "debug", "programming")):
        return {
            "reply": "I'm focused on helping you master Nepal Bhasa! Let's get back to our lesson.",
            "practice": "",
            "next_prompt": "Which phrase should we practice?",
        }

    if message:
        practice = next((phrase for phrase in ("lasakusa", "subhay", "jyu") if phrase in available_phrases), "")
        return {
            "reply": "I am with you. Say it in your own words; I will keep the Nepal Bhasa precise and avoid guessing unknown translations.",
            "practice": practice,
            "next_prompt": "Translation, roleplay, quiz, or correction?",
        }

    return {
        "reply": "I am here. Ask me anything about practice, pronunciation, phrases, or a tiny roleplay.",
        "practice": "",
        "next_prompt": "What should we practice first?",
    }


def sanitize_chat_result(payload: dict[str, Any], result: dict[str, Any]) -> dict[str, str]:
    allowed_practice = set(_known_chat_words(payload)) | set(APPROVED_CHAT_PHRASES.values())
    practice = _compact_text(result.get("practice")).strip("'\"`.,!?")
    if practice not in allowed_practice:
        practice = ""

    reply = str(result.get("reply") or "").strip()
    reply = re.sub(r"[ \t]+", " ", reply)
    reply = re.sub(r"\n{3,}", "\n\n", reply) or local_chat(payload)["reply"]
    if practice and "Devanagari:" not in reply:
        reply = f"{reply}\n\n{_format_chat_phrase(practice, _english_for_phrase(practice))}"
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
