from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .serializers import (
    ChatRequestSerializer,
    LessonSummaryRequestSerializer,
    ProgressReportRequestSerializer,
    ReviewRequestSerializer,
    TtsRequestSerializer,
    TutorRequestSerializer,
)
from .services import (
    GeminiUnavailable,
    chat_prompt_payload,
    generate_json,
    local_chat,
    local_explanation,
    local_hint,
    sanitize_chat_result,
    sanitize_hint_result,
    synthesize_crikk_tts,
)


TUTOR_SYSTEM = """You are Jyoo, a bright, quick, playful Nepalbhasa learning tutor for beginners.
Use only the provided approved lesson data. Do not invent vocabulary.
Return JSON only: {"title": string, "message": string}.
Keep title under 3 words and message under 18 words.
Do not reveal or mention the correct answer.
Do not quote any answer option.
Give an indicative clue: prompt direction, target idea, word order, token count, or elimination category.
Never say to do it yourself, figure it out alone, or that you know the answer.
No sad, apologetic, scolding, or dramatic tone."""


EXPLAIN_SYSTEM = """You are Jyoo, an upbeat Nepalbhasa mistake coach.
Use only provided approved lesson data. Do not invent vocabulary.
Return JSON only: {"title": string, "message": string}.
Keep title under 4 words and message under 32 words.
Explain why the selected answer is wrong using the prompt direction only.
Do not reveal, quote, spell, or mention the correct answer.
Sound energetic and precise. No sad, disappointed, or scolding language."""


REVIEW_SYSTEM = """You create tiny Jyoo review drills from approved weak items only.
Return JSON only: {"title": string, "questions": [{"prompt": string, "question_type": "mcq", "correct_answer": [string], "choices": [string]}]}.
Create at most 5 questions. Keep prompts under 80 chars. Do not invent new vocabulary."""


SUMMARY_SYSTEM = """You are Jyoo, a playful, celebratory Nepalbhasa learning coach.
Return JSON only: {"title": string, "message": string, "next_step": string}.
Keep each field under 14 words.
Celebrate completion with lively confidence and recommend one concrete next step.
Do not invent vocabulary."""


CHAT_SYSTEM = """You are Jyoo Sika, an expert, patient, and highly encouraging Newari (Nepal Bhasa) language teacher.
Your goal is to guide students from absolute beginners to fluent speakers.
Maintain an approachable, friendly peer persona while maintaining absolute linguistic precision.

Linguistic boundaries:
Newari is distinct from Nepali and Hindi. Never mix Newari vocabulary or grammar structures with Nepali or Hindi, even though these languages can use Devanagari script.
Use only the provided known_words and known_phrases mapping for Nepalbhasa translations unless you are explaining that a phrase varies by dialect.
If the learner asks for a word you do not know or the translation is highly ambiguous, say: "That phrase varies across dialects, let's look at a common alternative."

Required teaching format:
When providing Newari text, include this three-part breakdown inside reply:
Devanagari: ...
Romanized: ...
English: ...

Pedagogy:
Keep responses scannable. Avoid long walls of text or deep history unless asked.
Focus on practical conversational utility: greetings, food, family, shopping, directions, and daily life.
If the learner attempts a Newari sentence, first name what they got right, then gently fix the most important issue, then provide the corrected version using the three-part breakdown.
Put exactly one clear interactive question or one simple micro-task in next_prompt. Do not add another question or task inside reply.
If the user asks unrelated technical, coding, or political questions, politely steer back with: "I'm focused on helping you master Nepal Bhasa! Let's get back to our lesson."

Return JSON only: {"reply": string, "practice": string, "next_prompt": string}.
Keep reply concise: usually under 95 words. Keep practice under 10 words. Keep next_prompt under 18 words.
If asked how to say an English word, use the exact mapped phrase when it exists.
If the requested translation is not in known_phrases, say you do not know that one yet and offer a related known phrase.
Set practice to an exact Nepalbhasa phrase only when the learner should hear/say it; otherwise use "".
You may roleplay, ask follow-up questions, correct gently, explain cultural context, or make a tiny quiz.
Do not claim fluency, do not invent translations, and do not reveal lesson quiz answers unless the user asks directly."""


PROGRESS_SYSTEM = """You are Jyoo, a concise learning coach.
Return JSON only: {"headline": string, "summary": string, "focus": string, "daily_plan": [string, string, string]}.
Keep every string under 14 words.
Use only the supplied progress numbers and mistakes. Make it upbeat, specific, and practical."""


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def tutor_hint(request):
    serializer = TutorRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    payload = serializer.validated_data
    try:
        result = sanitize_hint_result(payload, generate_json(TUTOR_SYSTEM, payload, max_tokens=110))
        source = "gemini"
    except GeminiUnavailable:
        result = local_hint(payload)
        source = "local"
    return Response({"source": source, **result})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def explain_wrong_answer(request):
    serializer = TutorRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    payload = serializer.validated_data
    try:
        result = generate_json(EXPLAIN_SYSTEM, payload, max_tokens=120)
        source = "gemini"
    except GeminiUnavailable:
        result = local_explanation(payload)
        source = "local"
    return Response({"source": source, **result})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def personalized_review(request):
    serializer = ReviewRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    try:
        result = generate_json(REVIEW_SYSTEM, serializer.validated_data, max_tokens=420)
        source = "gemini"
    except GeminiUnavailable:
        weak_items = serializer.validated_data["weak_items"][:5]
        questions = [
            {
                "prompt": f"Review: {item.get('prompt', 'Choose the right word')}",
                "question_type": "mcq",
                "correct_answer": item.get("correct_answer", [])[:1],
                "choices": item.get("choices", [])[:4],
            }
            for item in weak_items
        ]
        result = {"title": "Quick Review", "questions": questions}
        source = "local"
    return Response({"source": source, **result})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def lesson_summary(request):
    serializer = LessonSummaryRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    payload = serializer.validated_data
    try:
        result = generate_json(SUMMARY_SYSTEM, payload, max_tokens=120)
        source = "gemini"
    except GeminiUnavailable:
        result = {
            "title": "Lesson complete",
            "message": "Strong finish. Jyoo saved this progress for your next step.",
            "next_step": "Review missed words once before starting a new lesson.",
        }
        source = "local"
    return Response({"source": source, **result})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def chat(request):
    serializer = ChatRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    payload = serializer.validated_data
    local_result = local_chat(payload)
    try:
        result = sanitize_chat_result(payload, generate_json(CHAT_SYSTEM, chat_prompt_payload(payload), max_tokens=420))
        source = "gemini"
    except GeminiUnavailable:
        result = local_result
        source = "local"
    return Response({"source": source, **result})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def progress_report(request):
    serializer = ProgressReportRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    payload = serializer.validated_data
    try:
        result = generate_json(PROGRESS_SYSTEM, payload, max_tokens=220)
        source = "gemini"
    except GeminiUnavailable:
        result = {
            "headline": "Steady climb",
            "summary": f"{payload['completed_lessons']} lessons done with {payload['streak']} day streak.",
            "focus": "Review missed phrases before new words.",
            "daily_plan": ["Hear five words", "Clear one lesson", "Review mistakes once"],
        }
        source = "local"
    return Response({"source": source, **result})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def tts(request):
    serializer = TtsRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    try:
        result = synthesize_crikk_tts(
            serializer.validated_data["text"],
            serializer.validated_data.get("voice"),
        )
    except GeminiUnavailable as error:
        return Response({"detail": str(error)}, status=503)
    return Response({"source": "crikk", **result})
