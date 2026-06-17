import Ionicons from '@expo/vector-icons/Ionicons';
import { createAudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, BackHandler, Easing, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import CustomButton from "../../components/CustomButton";
import { JyooMascot } from "../../components/JyooMascot";
import { RewardLottie } from "../../components/RewardLottie";
import { BrandColors, BrandFonts } from "../../constants/Brand";
import { useDisplayLives } from "../../contexts/LivesContext";
import { usePoints } from "../../contexts/PointsContext";
import { useStreak } from "../../contexts/StreakContext";
import { useCompletedLessons } from "../../hooks/useCompletedLessons";
import { useLives } from "../../hooks/useLives";
import { api, AiLessonSummaryResponse, AiReviewResponse, AiTutorPayload, AiTutorResponse, BackendLesson } from "../../lib/api";
import trophyAnimation from "../../assets/media/Trophy.lottie";

import "../globals.css";

const DEVANAGARI_FALLBACK: Record<string, string> = {
  ase: "असे",
  baa: "बा",
  binti: "बिन्ती",
  biu: "बिउ",
  chaa: "चा",
  chha: "छ",
  chhen: "छें",
  chhota: "छोटा",
  "chya ma": "छ्य मा",
  dabu: "दाबु",
  dega: "देग",
  "dega neta": "देग नेता",
  dha: "धा",
  gana: "गन",
  guli: "गुलि",
  ja: "जा",
  ji: "जि",
  "ji Nepalbhasa sikay": "जि नेपालभाषा सिकय",
  jwa: "ज्व",
  jyu: "ज्यु",
  kha: "ख",
  lapte: "लप्ते",
  lasakusa: "लसकुसा",
  maa: "मा",
  maha: "मह",
  makhu: "मखु",
  mim: "मिम",
  mitho: "मिठो",
  na: "न",
  Nepalbhasa: "नेपालभाषा",
  neta: "नेता",
  nya: "न्य",
  puna: "पुना",
  ramro: "राम्रो",
  samjhay: "सम्झय",
  sasto: "सस्तो",
  sikay: "सिकय",
  subhay: "सुभाय",
  "subhay yana": "सुभाय याना",
  thulo: "थुलो",
  thwo: "थ्वो",
  wa: "वा",
  ya: "या",
  yana: "याना",
};

function shuffled<T>(items: T[]) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

// Helper to play short lesson feedback sounds.
async function playSound(type: 'correct' | 'incorrect') {
  try {
    const file = type === 'correct'
      ? require('../../assets/media/correct.mp3')
      : require('../../assets/media/incorrect.mp3');
    const player = createAudioPlayer(file, { keepAudioSessionActive: true });
    player.volume = type === 'correct' ? 0.72 : 0.58;
    player.play();
    setTimeout(() => player.remove(), 2500);
  } catch {}
}

// Helper to check if a question is "at risk" (not safe)
function isQuestionAtRisk(answerData: any, appearance: number) {
  if (answerData && answerData.looseHeart && Array.isArray(answerData.looseHeart)) {
    if (appearance < answerData.looseHeart.length) {
      return !!answerData.looseHeart[appearance];
    }
    // If beyond array, default to at risk
    return true;
  }
  // If no looseHeart, default to at risk
  return true;
}

function getPlayableLessonPhrase(text: string | string[] | undefined | null, devanagari?: string) {
  const visiblePhrase = Array.isArray(text) ? text.join(" ") : String(text || "").trim()
  const cleanPhrase = visiblePhrase.replace(/[?!.,]/g, "").trim()
  const phrase = devanagari || DEVANAGARI_FALLBACK[visiblePhrase] || DEVANAGARI_FALLBACK[cleanPhrase]
  if (!visiblePhrase || !phrase) return null
  return { visiblePhrase, phrase }
}

function quotedPromptTarget(prompt: string) {
  const match = prompt.match(/"([^"]+)"|'([^']+)'/)
  return (match?.[1] || match?.[2] || "").trim()
}

function localCoachHint(prompt: string, questionType: "mcq" | "fitb"): AiTutorResponse {
  const cleanPrompt = String(prompt || "").trim()
  const promptLower = cleanPrompt.toLowerCase()
  const target = quotedPromptTarget(cleanPrompt)
  let message = "Use the prompt direction: meaning, phrase, or word order."

  if (questionType === "fitb") {
    message = target
      ? `Build the phrase for ${target}; keep the word order tight.`
      : "Fill each blank with one lesson word; keep the phrase order tight."
  } else if (promptLower.includes("what does") || promptLower.includes("mean")) {
    message = "Translate the quoted Nepalbhasa word; choose the English meaning."
  } else if (promptLower.includes("how do you say") || promptLower.includes("how do i say")) {
    message = target
      ? `Look for the Nepalbhasa phrase for ${target}; skip different ideas.`
      : "Look for the Nepalbhasa phrase, not the English meaning."
  } else if (promptLower.includes("choose")) {
    message = target
      ? `Match the whole meaning of ${target}; watch extra words.`
      : "Match the whole prompt meaning; watch extra or missing words."
  }

  return { source: "local", title: "Small clue", message }
}

function isWeakHintMessage(message: string) {
  const normalized = String(message || "").toLowerCase()
  return (
    !normalized.trim() ||
    normalized.includes("do it on your own") ||
    normalized.includes("figure it out") ||
    normalized.includes("try yourself") ||
    normalized.includes("trust yourself") ||
    normalized.includes("you already know")
  )
}

function toPlayableLesson(lesson: BackendLesson) {
  const question: Record<string, string> = {};
  const answer: Record<string, any> = {};

  lesson.questions
    .slice()
    .sort((a, b) => a.order - b.order)
    .forEach((item, index) => {
      const key = String(index + 1);
      const correct = item.question_type === "fitb" ? item.correct_answer : item.correct_answer[0];
      const correctList = Array.isArray(item.correct_answer) ? item.correct_answer : [String(item.correct_answer)];
      question[key] = item.prompt;
      answer[key] = {
        id: item.id,
        types: item.question_type,
        repeat: item.repeat || 1,
        looseHeart: item.loose_heart?.length ? item.loose_heart : [true],
        pronunciations: item.pronunciations || {},
        correct,
        incorrect: item.question_type === "mcq" ? item.choices.filter((choice) => !correctList.includes(choice)) : [],
        extra: item.question_type === "fitb" ? item.choices.filter((choice) => !correctList.includes(choice)) : [],
        explanation: item.explanation,
      };
    });

  return {
    title: lesson.title,
    content: lesson.description,
    question,
    answer,
  };
}

export default function LessonScreen() {
  const { id } = useLocalSearchParams()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const [lesson, setLesson] = useState<any>(null)
  const [isLoadingLesson, setIsLoadingLesson] = useState(true)
  const [lessonError, setLessonError] = useState<string | null>(null)
  const [currentQ, setCurrentQ] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null)
  const [options, setOptions] = useState<string[]>([])
  // New state variables for FITB
  const [answerType, setAnswerType] = useState<"mcq" | "fitb">("mcq")
  const [selectedOptions, setSelectedOptions] = useState<string[]>([])
  const [availableOptions, setAvailableOptions] = useState<string[]>([])
  // Question repetition tracking
  const [questionOrder, setQuestionOrder] = useState<string[]>([])
  const [questionAppearances, setQuestionAppearances] = useState<Record<string, number>>({})
  // UI display state - used for showing appearance count in UI only after animations
  const [displayAppearances, setDisplayAppearances] = useState<Record<string, number>>({})
  // Points tracking
  const [justAwardedPoints, setJustAwardedPoints] = useState(false);
  const [pointsAmount, setPointsAmount] = useState(5); // Track whether showing 5 or 50 points
  // Animation refs
  const anim = useRef(new Animated.Value(1)).current
  const transitionAnim = useRef(new Animated.Value(1)).current
  const shakeAnim = useRef(new Animated.Value(0)).current
  const slideOutAnim = useRef(new Animated.Value(0)).current
  const slideInAnim = useRef(new Animated.Value(100)).current
  const { lives, spendLifeSync } = useLives()
  const { displayLives, updateDisplayLives } = useDisplayLives() // Use context for immediate UI updates
  const [localLives, setLocalLives] = useState(lives) // Local lives state for component-level logic
  const [showOutOfLives, setShowOutOfLives] = useState(false)
  const [showBackConfirm, setShowBackConfirm] = useState(false)
  const [aiCoach, setAiCoach] = useState<AiTutorResponse | null>(null)
  const [showMistakeCoach, setShowMistakeCoach] = useState(false)
  const [isAiLoading, setIsAiLoading] = useState(false)
  const [isExplainLoading, setIsExplainLoading] = useState(false)
  const [lastWrongAnswer, setLastWrongAnswer] = useState<string[]>([])
  const [hintsUsed, setHintsUsed] = useState<Record<string, boolean>>({})
  const [mistakeCount, setMistakeCount] = useState(0)
  const [earnedPoints, setEarnedPoints] = useState(0)
  const [completionPoints, setCompletionPoints] = useState(50)
  const [isLessonComplete, setIsLessonComplete] = useState(false)
  const [completionSummary, setCompletionSummary] = useState<AiLessonSummaryResponse | null>(null)
  const [isSummaryLoading, setIsSummaryLoading] = useState(false)
  const [reviewPack, setReviewPack] = useState<AiReviewResponse | null>(null)
  const [isReviewLoading, setIsReviewLoading] = useState(false)
  const [attemptId, setAttemptId] = useState<number | null>(null)
  const [timeLimitSeconds, setTimeLimitSeconds] = useState(120)
  const [timeRemaining, setTimeRemaining] = useState(120)
  const [hasTimedOut, setHasTimedOut] = useState(false)
  const [spokenText, setSpokenText] = useState<string | null>(null)
  const [mistakeItems, setMistakeItems] = useState<Record<string, unknown>[]>([])
  const backConfirmAnim = useRef(new Animated.Value(0)).current
  const { markLessonCompleted } = useCompletedLessons() // Track completed lessons
  const { setPoints } = usePoints();
  const { streak: currentStreak, setStreak } = useStreak(); // Server is source of truth for streak.
  const pointsAnim = useRef(new Animated.Value(0)).current;

  const completeLessonEverywhere = useCallback((lessonId: string, completionPoints = 50) => {
    api
      .completeLesson(lessonId, completionPoints, attemptId)
      .then(({ points, streak }) => {
        markLessonCompleted(lessonId)
        setPoints(points)
        setStreak(streak)
        if (streak > currentStreak) {
          ;(globalThis as any).showStreakMet = streak
        }
      })
      .catch((error) => {
        if (String(error instanceof Error ? error.message : "").toLowerCase().includes("time")) {
          setHasTimedOut(true)
          return
        }
        if (!attemptId) {
          markLessonCompleted(lessonId)
        }
      })
  }, [attemptId, currentStreak, markLessonCompleted, setPoints, setStreak])

  const finishLesson = useCallback((finalQuestionPoints = 0) => {
    if (hasTimedOut || timeRemaining <= 0) {
      setHasTimedOut(true)
      return
    }
    const totalPoints = 50 + earnedPoints + finalQuestionPoints
    transitionAnim.setValue(1)
    slideOutAnim.setValue(0)
    slideInAnim.setValue(100)
    setCompletionPoints(totalPoints)
    const lessonId = Array.isArray(id) ? id[0] : id
    if (lessonId) {
      completeLessonEverywhere(String(lessonId), totalPoints)
    }
    setPointsAmount(totalPoints)
    setJustAwardedPoints(true)
    pointsAnim.setValue(1)
    Animated.timing(pointsAnim, {
      toValue: 0,
      duration: 1200,
      useNativeDriver: true,
    }).start(() => setJustAwardedPoints(false))

    setIsLessonComplete(true)
    setIsSummaryLoading(true)
    api
      .aiLessonSummary({
        lesson_title: lesson?.title || "Jyoo lesson",
        total_questions: questionOrder.length || 1,
        mistakes: mistakeCount,
        hints_used: Object.keys(hintsUsed).length,
      })
      .then(setCompletionSummary)
      .catch(() => {
        setCompletionSummary({
          source: "local",
          title: "Lesson complete",
          message: "Good finish. Jyoo found your next practice step.",
          next_step: mistakeCount > 0 ? "Review missed words once." : "Start the next lesson.",
        })
      })
      .finally(() => setIsSummaryLoading(false))
  }, [completeLessonEverywhere, earnedPoints, hasTimedOut, hintsUsed, id, lesson?.title, mistakeCount, pointsAnim, questionOrder.length, slideInAnim, slideOutAnim, timeRemaining, transitionAnim])

  const speakNewari = useCallback((text: string | string[] | undefined | null, devanagari?: string) => {
    const playable = getPlayableLessonPhrase(text, devanagari)
    if (!playable) return
    setSpokenText(playable.visiblePhrase)
    const fallbackSpeech = () => {
      Speech.stop()
      Speech.speak(playable.phrase, {
        language: "ne-NP",
        rate: 0.86,
        pitch: 1.18,
        onDone: () => setSpokenText(null),
        onStopped: () => setSpokenText(null),
        onError: () => setSpokenText(null),
      })
    }
    api
      .tts({ text: playable.phrase })
      .then(async ({ audio_base64, mime_type }) => {
        const player = createAudioPlayer(`data:${mime_type};base64,${audio_base64}`)
        player.volume = 0.94
        player.play()
        setTimeout(() => {
          player.remove()
          setSpokenText(null)
        }, 6000)
      })
      .catch(fallbackSpeech)
  }, [])

  useEffect(() => {
    let lessonId = Array.isArray(id) ? id[0] : id
    let isMounted = true

    const loadLesson = async () => {
      setIsLoadingLesson(true)
      setLessonError(null)
      try {
        const { lessons } = await api.lessons()
        const backendLesson = lessons.find((item) => String(item.id) === String(lessonId))
        if (!isMounted) return
        if (!backendLesson) {
          setLesson(null)
          setLessonError("Jyoo could not find that lesson in Django.")
          return
        }

        const loadedLesson = toPlayableLesson(backendLesson)
        const attempt = await api.startLesson(String(backendLesson.id))
        if (!isMounted) return

      // Generate question order based on repetition
      const generateQuestionOrder = () => {
        const answers = loadedLesson.answer || {}
        const keys = Object.keys(answers)
        const appearances: Record<string, number> = {}
        
        // If lesson ID is "0", don't shuffle questions (maintain original order)
        if (lessonId === "0") {
          // Just initialize appearances and return keys in original order
          keys.forEach(qKey => {
            appearances[qKey] = 0
          })
          return { order: keys, appearances }
        }
        
        // For other lesson IDs, use the normal shuffling logic
        // Create expanded array with questions repeated based on their "repeat" property
        const expandedKeys: string[] = []
        
        // First add all questions that need to be repeated at least once
        keys.forEach(qKey => {
          // Use type assertion to handle TypeScript indexing concerns
          const answer = (answers as any)[qKey]
          const repeatTimes = answer?.repeat || 1
          
          // Initialize the appearances counter for this question
          appearances[qKey] = 0
          
          if (repeatTimes > 1) {
            // Add this question once to ensure it appears early
            expandedKeys.push(qKey)
          }
        })
        
        // Now add all questions (including the ones added above)
        keys.forEach(qKey => {
          // Use type assertion to handle TypeScript indexing concerns
          const answer = (answers as any)[qKey]
          const repeatTimes = answer?.repeat || 1
          
          // Add this question for the total number of repetitions needed
          for (let i = 0; i < repeatTimes; i++) {
            // For questions with repeat > 1, skip the first occurrence if already added
            if (!(i === 0 && repeatTimes > 1 && expandedKeys.includes(qKey))) {
              expandedKeys.push(qKey)
            }
          }
        })
        
        // Shuffle the expanded keys, but keep questions with repeat > 1 near the beginning
        const priorityKeys = expandedKeys.filter(k => {
          // Use type assertion to handle TypeScript indexing concerns
          const answer = (answers as any)[k]
          return (answer?.repeat || 1) > 1 && appearances[k] === 0
        })
        
        const remainingKeys = expandedKeys.filter(k => !priorityKeys.includes(k))
        
        // Fisher-Yates shuffle for remaining keys
        for (let i = remainingKeys.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1))
          const temp = remainingKeys[i]
          remainingKeys[i] = remainingKeys[j]
          remainingKeys[j] = temp
        }
        
        // Combine priority keys with shuffled remaining keys
        const result = [...priorityKeys, ...remainingKeys]
        return { order: result, appearances }
      }
      
      const { order, appearances } = generateQuestionOrder()

      // Get the first question and its answer type
      const firstKey = order[0] || Object.keys(loadedLesson.answer || {})[0] || "1"
      const firstAnswer = loadedLesson.answer ? (loadedLesson.answer as any)[firstKey] : null
      const initialType = firstAnswer?.types === "fitb" ? "fitb" : "mcq"

      // Set all initial states in one render cycle
      setLesson(loadedLesson)
      setCurrentQ(0)
      setQuestionOrder(order)
      setQuestionAppearances(appearances)
      setDisplayAppearances(appearances) // Initialize display appearances to match logical appearances
      setSelected(null)
      setIsCorrect(null)
      setSelectedOptions([])
      setAiCoach(null)
      setShowMistakeCoach(false)
      setLastWrongAnswer([])
      setHintsUsed({})
      setMistakeCount(0)
      setEarnedPoints(0)
      setCompletionPoints(50)
      setIsLessonComplete(false)
      setAttemptId(attempt.attempt_id)
      setTimeLimitSeconds(attempt.time_limit_seconds)
      setTimeRemaining(attempt.time_limit_seconds)
      setHasTimedOut(false)
      setCompletionSummary(null)
      setReviewPack(null)
      setMistakeItems([])
      setLastWrongAnswer([])
      setSpokenText(null)
      setAnswerType(initialType)
      setPointsAmount(5) // Reset points amount to default
      } catch (error) {
        if (!isMounted) return
        setLesson(null)
        setLessonError(error instanceof Error ? error.message : "Could not load lesson.")
      } finally {
        if (isMounted) setIsLoadingLesson(false)
      }
    }

    if (lessonId) {
      loadLesson()
    } else {
      setLesson(null)
      setLessonError("No lesson selected.")
      setIsLoadingLesson(false)
    }

    return () => {
      isMounted = false
    }
  }, [id])

  useEffect(() => {
    if (!lesson || isLessonComplete || hasTimedOut) return
    const timer = setInterval(() => {
      setTimeRemaining((value) => {
        if (value <= 1) {
          clearInterval(timer)
          setHasTimedOut(true)
          return 0
        }
        return value - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [hasTimedOut, isLessonComplete, lesson])

  // Detect if this lesson has questions/answers
  const questions = useMemo(() => lesson?.question || { 1: lesson?.title }, [lesson])
  const answers = useMemo(() => lesson?.answer || {
    1: { correct: lesson?.content, incorrect: [] },
  }, [lesson])
  
  // Use the generated question order instead of simple index
  const qKey = questionOrder[currentQ] || Object.keys(questions)[0] || "1"
  const qText = questions[qKey as keyof typeof questions]
  const answerData = (answers as any)[qKey]
  
  // Get current appearance count for this question
  // Set answer type based on the question - use answerData directly
  const correct = answerData?.correct
  const incorrect = useMemo(() => answerData?.incorrect || [], [answerData])
  const extra = useMemo(() => answerData?.extra || [], [answerData])

  const currentLessonId = Array.isArray(id) ? id[0] : id
  const currentCorrectAnswers = useMemo(() => {
    if (Array.isArray(correct)) return correct.map(String)
    return correct ? [String(correct)] : []
  }, [correct])
  const currentChoices = useMemo(() => {
    const values = answerType === "fitb" ? [...currentCorrectAnswers, ...extra] : [...currentCorrectAnswers, ...incorrect]
    return Array.from(new Set(values.map(String))).slice(0, 10)
  }, [answerType, currentCorrectAnswers, extra, incorrect])

  const rememberMistake = useCallback((selectedAnswer: string[]) => {
    setMistakeItems((items) => [
      ...items,
      {
        prompt: String(qText || ""),
        selected_answer: selectedAnswer,
        correct_answer: currentCorrectAnswers,
        choices: currentChoices,
      },
    ].slice(-8))
  }, [currentChoices, currentCorrectAnswers, qText])

  const askJyooReview = useCallback(async () => {
    const weakItems = mistakeItems.length
      ? mistakeItems
      : questionOrder.slice(0, 5).map((key) => {
          const item = (answers as any)[key]
          const correctValue = Array.isArray(item?.correct) ? item.correct : item?.correct ? [item.correct] : []
          return {
            prompt: questions[key as keyof typeof questions],
            correct_answer: correctValue,
            choices: Array.from(new Set([...correctValue, ...(item?.incorrect || []), ...(item?.extra || [])])).slice(0, 4),
          }
        })
    if (!weakItems.length || isReviewLoading) return
    setIsReviewLoading(true)
    try {
      const response = await api.aiPersonalizedReview({ weak_items: weakItems })
      setReviewPack(response)
    } catch {
      setReviewPack({
        source: "local",
        title: "Jyoo review",
        questions: weakItems.slice(0, 3).map((item) => ({
          prompt: String(item.prompt || "Review this phrase"),
          question_type: "mcq",
          correct_answer: Array.isArray(item.correct_answer) ? item.correct_answer.map(String).slice(0, 1) : [],
          choices: Array.isArray(item.choices) ? item.choices.map(String).slice(0, 4) : [],
        })),
      })
    } finally {
      setIsReviewLoading(false)
    }
  }, [answers, isReviewLoading, mistakeItems, questionOrder, questions])

  const aiPayload = useCallback(
    (selectedAnswer: string[] = [], includeAnswer = true): AiTutorPayload | null => {
      if (!currentLessonId || !qText || currentCorrectAnswers.length === 0) return null
      const payload: AiTutorPayload = {
        lesson_id: String(currentLessonId),
        question_id: answerData?.id,
        prompt: String(qText),
        question_type: answerType,
        choices: currentChoices,
        selected_answer: selectedAnswer,
      }
      if (includeAnswer) payload.correct_answer = currentCorrectAnswers
      return payload
    },
    [answerData?.id, answerType, currentChoices, currentCorrectAnswers, currentLessonId, qText],
  )

  const advanceAfterCorrect = useCallback((questionPoints = 0) => {
    setShowMistakeCoach(false)
    const newAppearances = { ...questionAppearances, [qKey]: (questionAppearances[qKey] || 0) + 1 }
    setQuestionAppearances(newAppearances)

    if (currentQ >= questionOrder.length - 1) {
      finishLesson(questionPoints)
      return
    }

    Animated.parallel([
      Animated.timing(slideOutAnim, {
        toValue: -100,
        duration: 220,
        useNativeDriver: true,
        easing: Easing.out(Easing.ease),
      }),
      Animated.timing(slideInAnim, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
        easing: Easing.out(Easing.ease),
      }),
    ]).start()

    setTimeout(() => {
      slideOutAnim.setValue(0)
      slideInAnim.setValue(100)
      transitionAnim.setValue(1)
      setDisplayAppearances(newAppearances)
      setSelected(null)
      setSelectedOptions([])
      setIsCorrect(null)
      setAiCoach(null)
      setCurrentQ((value) => Math.min(value + 1, questionOrder.length - 1))
    }, 260)
  }, [currentQ, finishLesson, qKey, questionAppearances, questionOrder.length, slideInAnim, slideOutAnim, transitionAnim])

  const askJyooHint = useCallback(async () => {
    const payload = aiPayload([], false)
    if (!payload || isAiLoading || hintsUsed[qKey]) return
    setIsAiLoading(true)
    try {
      const response = await api.aiHint(payload)
      const leakedAnswer = currentCorrectAnswers.some((answer) =>
        response.message.toLowerCase().includes(answer.toLowerCase()),
      )
      const localHint = localCoachHint(String(qText || ""), answerType)
      setAiCoach(
        leakedAnswer || isWeakHintMessage(response.message)
          ? localHint
          : response,
      )
      setHintsUsed((current) => ({ ...current, [qKey]: true }))
    } catch {
      setAiCoach(localCoachHint(String(qText || ""), answerType))
      setHintsUsed((current) => ({ ...current, [qKey]: true }))
    } finally {
      setIsAiLoading(false)
    }
  }, [aiPayload, answerType, currentCorrectAnswers, hintsUsed, isAiLoading, qKey, qText])

  const askJyooExplanation = useCallback(async () => {
    const payload = aiPayload(lastWrongAnswer, false)
    if (!payload || isExplainLoading || !lastWrongAnswer.length) return
    setIsExplainLoading(true)
    try {
      const response = await api.aiExplainWrongAnswer(payload)
      const leakedAnswer = currentCorrectAnswers.some((answer) =>
        response.message.toLowerCase().includes(answer.toLowerCase()),
      )
      setAiCoach(
        leakedAnswer
          ? { source: "local", title: "Try again", message: "That choice does not match the prompt direction. Compare the sound pattern, then retry." }
          : response,
      )
    } catch {
      setAiCoach({ source: "local", title: "Try again", message: "Compare the missed choice with the lesson phrase, then try one cleaner match." })
    } finally {
      setIsExplainLoading(false)
    }
  }, [aiPayload, currentCorrectAnswers, isExplainLoading, lastWrongAnswer])

  // Set answer type when question changes
  useEffect(() => {
    if (!answerData) return

    const newType = answerData.types === "fitb" ? "fitb" : "mcq"
    setAnswerType(newType)
    setSelectedOptions([])
    setAiCoach(null)
    setShowMistakeCoach(false)
    setLastWrongAnswer([])
  }, [qKey, answerData])
  // Shuffle options only when question changes
  useEffect(() => {    
    // Skip if no answer data is available
    if (!answerData) return
    
    // Create a more stable shuffle function
    const shuffleArray = (array: string[]): string[] => {
      if (!Array.isArray(array) || array.length === 0) return []
      
      // Create a copy with deterministic shuffle
      const shuffled = [...array]
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        const temp = shuffled[i]
        shuffled[i] = shuffled[j]
        shuffled[j] = temp
      }
      return shuffled
    }

    // Prepare options based on answer type from data
    const isTypeFilb = answerData.types === "fitb"
    
    if (!isTypeFilb) { // MCQ questions
      // For MCQ, single correct answer with incorrect options
      let optsToShuffle: string[] = []
      
      if (typeof correct === 'string') {
        if (Array.isArray(incorrect) && incorrect.length > 0) {
          optsToShuffle = [correct, ...incorrect]
        } else {
          optsToShuffle = [correct] // At least include the correct answer
        }
      } else if (Array.isArray(correct) && correct.length > 0) {
        optsToShuffle = [correct[0], ...(Array.isArray(incorrect) ? incorrect : [])]
      }
      
      // Ensure we have options to display and set them immediately
      if (optsToShuffle.length > 0) {
        setOptions(shuffleArray(optsToShuffle))
      }
      
      // Reset states
      setSelected(null)
      setIsCorrect(null)
      setSelectedOptions([])
      setAvailableOptions([]) // Clear FITB options
    } 
    else { // FITB questions
      // For FITB, combine correct answers and extra options
      const correctOptions = Array.isArray(correct) ? correct : [String(correct)]
      const extraOptions = Array.isArray(extra) ? extra : []
      const allOptions = [...correctOptions, ...extraOptions]
      // Do NOT shuffle for FITB
      setAvailableOptions(allOptions)
      setOptions([])
      
      // Reset states
      setSelected(null)
      setIsCorrect(null)
      setSelectedOptions([])
    }
  }, [qKey, answerData, correct, incorrect, extra])

  // Animate transition between questions
  useEffect(() => {
    // Reset slide animations for new question
    slideOutAnim.setValue(0)
    slideInAnim.setValue(0)
    
    Animated.timing(transitionAnim, {
      toValue: 1,
      duration: 400,
      useNativeDriver: true,
      easing: Easing.out(Easing.exp),
    }).start()
  }, [qKey, slideInAnim, slideOutAnim, transitionAnim])

  // Handle back button press
  const handleBackPress = useCallback(() => {
    setShowBackConfirm(true)
    Animated.spring(backConfirmAnim, {
      toValue: 1,
      useNativeDriver: true,
      tension: 100,
      friction: 8,
    }).start()
    return true // Prevent default back action
  }, [backConfirmAnim])

  // Handle hardware back button on Android
  useEffect(() => {
    const backHandler = BackHandler.addEventListener("hardwareBackPress", handleBackPress)
    return () => backHandler.remove()
  }, [handleBackPress])

  // Handle back confirmation
  const confirmBack = () => {
    Animated.timing(backConfirmAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setShowBackConfirm(false)
      router.replace("/(tabs)")
    })
  }

  const cancelBack = () => {
    Animated.timing(backConfirmAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setShowBackConfirm(false)
    })
  }

  const timerPercent = Math.max(0, Math.min(1, timeRemaining / Math.max(1, timeLimitSeconds)))
  const timerMinutes = Math.floor(timeRemaining / 60)
  const timerSeconds = String(timeRemaining % 60).padStart(2, "0")
  const timerUrgent = timeRemaining <= 20

  const handleSelect = (opt: string) => {
    if (hasTimedOut || timeRemaining <= 0) {
      setHasTimedOut(true)
      return
    }
    if (localLives === 0) return // Use localLives for UI logic

    // Handle MCQ type questions
    if (answerType === "mcq") {
      setSelected(opt)
      const correctChoice = opt === correct
      setIsCorrect(correctChoice)
      
      // Play the appropriate sound based on whether the answer is correct
      playSound(correctChoice ? 'correct' : 'incorrect')
      
      // Only update appearance count on correct answers - this happens in the animation callback
      
      // Handle wrong answers and heart deduction
      if (!correctChoice) {
        setMistakeCount((count) => count + 1)
        setLastWrongAnswer([opt])
        setShowMistakeCoach(true)
        rememberMistake([opt])
        // Get the current appearance count (0-based) for this question
        const currentAppearanceCount = questionAppearances[qKey] || 0
        
        // Check the backend heart-risk setting for this question.
        if (answerData && answerData.looseHeart && Array.isArray(answerData.looseHeart)) {
          // If appearance count is within the looseHeart array bounds
          if (currentAppearanceCount < answerData.looseHeart.length) {
            // Get the specific looseHeart value for this appearance
            const shouldLooseHeart = answerData.looseHeart[currentAppearanceCount]
            
            // Deduct heart only if the looseHeart setting is true for this appearance
            if (shouldLooseHeart) {
              const newLivesCount = Math.max(0, localLives - 1);
              setLocalLives(newLivesCount);
              updateDisplayLives(newLivesCount); // Update display immediately
              spendLifeSync()
            }                } else {
                  // If we're beyond the looseHeart array length, default to true (lose heart)
                  const newLivesCount = Math.max(0, localLives - 1);
                  setLocalLives(newLivesCount);
                  updateDisplayLives(newLivesCount); // Update display immediately
                  spendLifeSync()
                }              } else {
                // If no looseHeart setting is found, default to always deduct heart
                const newLivesCount = Math.max(0, localLives - 1);
                setLocalLives(newLivesCount);
                updateDisplayLives(newLivesCount); // Update display immediately
                spendLifeSync()
              }
      }
      const questionPoints = correctChoice && isQuestionAtRisk(answerData, questionAppearances[qKey] || 0) ? 5 : 0
      if (questionPoints > 0) {
        setEarnedPoints((points) => points + questionPoints)
        setPointsAmount(questionPoints);
        setJustAwardedPoints(true);
        pointsAnim.setValue(1);
        Animated.timing(pointsAnim, {
          toValue: 0,
          duration: 800,
          useNativeDriver: true,
        }).start(() => setJustAwardedPoints(false));
      }
      if (correctChoice && currentQ >= questionOrder.length - 1) {
        finishLesson(questionPoints)
        return
      }

      Animated.sequence([
        Animated.timing(anim, {
          toValue: 0.95,
          duration: 80,
          useNativeDriver: true,
          easing: Easing.out(Easing.ease),
        }),
        Animated.spring(anim, {
          toValue: 1,
          friction: 3,
          useNativeDriver: true,
        }),
      ]).start()

      if (correctChoice) {
        advanceAfterCorrect(questionPoints)
      } else {
        Animated.sequence([
          Animated.timing(shakeAnim, {
            toValue: 1,
            duration: 60,
            useNativeDriver: true,
          }),
          Animated.timing(shakeAnim, {
            toValue: -1,
            duration: 60,
            useNativeDriver: true,
          }),
          Animated.timing(shakeAnim, {
            toValue: 0,
            duration: 60,
            useNativeDriver: true,
          }),
        ]).start()
      }
    }
    // Handle FITB type questions
    else if (answerType === "fitb") {
      // First, prepare the new state but don't update yet
      const newSelectedOptions = [...selectedOptions, opt]
      const newAvailableOptions = availableOptions.filter((item) => item !== opt)
      
      // Update state in a batch to avoid React phase conflicts
      // This prevents the "useInsertionEffect must not schedule updates" error
      setSelectedOptions(newSelectedOptions)
      setAvailableOptions(newAvailableOptions)

      // Animate selection - but don't update state inside animation callbacks
      Animated.sequence([
        Animated.timing(anim, {
          toValue: 0.95,
          duration: 80,
          useNativeDriver: true,
          easing: Easing.out(Easing.ease),
        }),
        Animated.spring(anim, {
          toValue: 1,
          friction: 3,
          useNativeDriver: true,
        }),
      ]).start(() => {
        // Check if all blanks are filled (number of selections equals number of correct answers)
        if (Array.isArray(correct) && newSelectedOptions.length === correct.length) {
          // Compare selected sequence with correct sequence
          const isAllCorrect = correct.every(
            (correctAns, index) => correctAns === newSelectedOptions[index],
          )

          // Play sound for FITB only after answer is validated
          playSound(isAllCorrect ? 'correct' : 'incorrect');

          if (isAllCorrect) {
            const questionPoints = isQuestionAtRisk(answerData, questionAppearances[qKey] || 0) ? 5 : 0
            if (questionPoints > 0) {
              setEarnedPoints((points) => points + questionPoints)
              setPointsAmount(questionPoints);
              setJustAwardedPoints(true);
              pointsAnim.setValue(1);
              Animated.timing(pointsAnim, {
                toValue: 0,
                duration: 800,
                useNativeDriver: true,
              }).start(() => setJustAwardedPoints(false));
            }
            if (currentQ >= questionOrder.length - 1) {
              finishLesson(questionPoints)
              return
            }
            setIsCorrect(true)
            advanceAfterCorrect(questionPoints)
          } else {
            setMistakeCount((count) => count + 1)
            setLastWrongAnswer(newSelectedOptions.map(String))
            setShowMistakeCoach(true)
            rememberMistake(newSelectedOptions.map(String))
            // For incorrect answers, use a single animation sequence
            Animated.sequence([
              Animated.timing(shakeAnim, {
                toValue: 1,
                duration: 60,
                useNativeDriver: true,
              }),
              Animated.timing(shakeAnim, {
                toValue: -1,
                duration: 60,
                useNativeDriver: true,
              }),
              Animated.timing(shakeAnim, {
                toValue: 0,
                duration: 60,
                useNativeDriver: true,
              })
            ]).start(() => {
              // Use requestAnimationFrame to ensure we're in the right React phase
              requestAnimationFrame(() => {
                // Set isCorrect first
                setIsCorrect(false)

                // Then after a short delay, reset everything
                setTimeout(() => {
                  // Reset all options back to available options tray
                  const allOptions = [...newSelectedOptions, ...newAvailableOptions]
                  const shuffledOptions = shuffled(allOptions)

                  // Update all states at once to avoid cascading updates
                  setAvailableOptions(shuffledOptions)
                  setSelectedOptions([])
                  setIsCorrect(null)

                  // Do NOT update appearance count for wrong answers
                  // Check the looseHeart setting for heart deduction
                  const currentAppearanceCount = questionAppearances[qKey] || 0

                  // Check the backend heart-risk setting for this question.
                  if (answerData && answerData.looseHeart && Array.isArray(answerData.looseHeart)) {
                    // If appearance count is within the looseHeart array bounds
                    if (currentAppearanceCount < answerData.looseHeart.length) {
                      // Get the specific looseHeart value for this appearance
                      const shouldLooseHeart = answerData.looseHeart[currentAppearanceCount]

                      // Deduct heart only if the looseHeart setting is true for this appearance
                      if (shouldLooseHeart) {
                        const newLivesCount = Math.max(0, localLives - 1);
                        setLocalLives(newLivesCount);
                        updateDisplayLives(newLivesCount); // Update display immediately
                        spendLifeSync()
                      }
                    } else {                  // If we're beyond the looseHeart array length, default to true (lose heart)
                  const newLivesCount = Math.max(0, localLives - 1);
                  setLocalLives(newLivesCount);
                  updateDisplayLives(newLivesCount); // Update display immediately
                  spendLifeSync()
                    }
                  } else {                // If no looseHeart setting is found, default to always deduct heart
                const newLivesCount = Math.max(0, localLives - 1);
                setLocalLives(newLivesCount);
                updateDisplayLives(newLivesCount); // Update display immediately
                spendLifeSync()
                  }
                }, 600)
              })
            })
          }
        }
      })
    }
  }

  // Function to handle removing a selected option and putting it back in the option tray
  const handleRemoveOption = (opt: string, index: number) => {
    // Don't allow changes if the answer has been evaluated
    if (isCorrect !== null) return
    
    // First prepare the new state without updating yet
    const newSelectedOptions = [...selectedOptions]
    newSelectedOptions.splice(index, 1) // Remove at specific index
    const newAvailableOptions = [...availableOptions, opt] // Add back to available options
    
    // Batch state updates to avoid React phase conflicts
    setSelectedOptions(newSelectedOptions)
    setAvailableOptions(newAvailableOptions)
    
    // Animate the removal
    Animated.sequence([
      Animated.timing(anim, {
        toValue: 0.9,
        duration: 50,
        useNativeDriver: true,
        easing: Easing.out(Easing.ease),
      }),
      Animated.spring(anim, {
        toValue: 1,
        friction: 3,
        useNativeDriver: true,
      }),
    ]).start()
  }

  // Show calming message and redirect if lives are 0
  useEffect(() => {
    if (localLives === 0 || displayLives === 0) {
      setShowOutOfLives(true)
    }
  }, [localLives, displayLives])

  // Keep localLives in sync with global lives
  useEffect(() => {
    setLocalLives(lives);
    updateDisplayLives(lives); // Also update display lives when global lives change
  }, [lives, updateDisplayLives])

  // Handle cleanup when question changes or component unmounts
  useEffect(() => {
    // This will be called when currentQ changes or component unmounts
    // Return a cleanup function
    return () => {
      // Clear any timeouts that might be pending to avoid state updates after unmount
    }
  }, [currentQ])

  // Allow retry if wrong answer for MCQ only
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>
    if (isCorrect === false && answerType === "mcq") {
      timeout = setTimeout(() => {
        setSelected(null)
        setIsCorrect(null)
      }, 700)
    }
    return () => {
      if (timeout) clearTimeout(timeout)
    }
  }, [isCorrect, answerType])

  useEffect(() => {
    if (isLessonComplete && !reviewPack && !isReviewLoading) {
      askJyooReview()
    }
  }, [askJyooReview, isLessonComplete, isReviewLoading, reviewPack])

  if (isLessonComplete && lesson) {
    const usedHintCount = Object.keys(hintsUsed).length
    return (
      <ScrollView
        style={{
          flex: 1,
          backgroundColor: "#fffaf0",
        }}
        contentContainerStyle={{
          minHeight: "100%",
          paddingTop: insets.top + 22,
          paddingBottom: insets.bottom + 24,
          paddingHorizontal: 22,
          justifyContent: "center",
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ alignItems: "center", marginBottom: 26 }}>
          <RewardLottie
            source={trophyAnimation}
            style={{ width: 156, height: 156, marginBottom: -8 }}
            loop={false}
            fallbackIcon="trophy"
            fallbackColor={BrandColors.ink}
            fallbackBackgroundColor={BrandColors.yellow}
            fallbackSize={54}
          />
          <Text style={{ color: BrandColors.coral, fontFamily: BrandFonts.display, fontSize: 17, lineHeight: 20, marginTop: 18, textAlign: "center" }}>
            Winner round
          </Text>
          <Text style={{ color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 38, lineHeight: 40, textAlign: "center" }}>
            Lesson cleared
          </Text>
          <Text style={{ color: "#7a6f5a", fontFamily: BrandFonts.body, fontSize: 16, textAlign: "center", marginTop: 4 }}>
            {lesson.title}
          </Text>
        </View>

        <View style={{ flexDirection: "row", gap: 10, marginBottom: 14 }}>
          {[
            { label: "Score", value: `+${completionPoints}`, icon: "star" as const },
            { label: "Mistakes", value: String(mistakeCount), icon: "repeat" as const },
            { label: "Hints", value: String(usedHintCount), icon: "bulb" as const },
          ].map((item) => (
            <View
              key={item.label}
              style={{
                flex: 1,
                minHeight: 92,
                borderRadius: 18,
                backgroundColor: "#ffffff",
                borderWidth: 1,
                borderColor: "#f0e1b2",
                alignItems: "center",
                justifyContent: "center",
                gap: 4,
              }}
            >
              <Ionicons name={item.icon} size={20} color={BrandColors.coral} />
              <Text style={{ color: BrandColors.ink, fontFamily: BrandFonts.number, fontSize: 24 }}>{item.value}</Text>
              <Text style={{ color: "#7b7280", fontFamily: BrandFonts.nav, fontSize: 12 }}>{item.label}</Text>
            </View>
          ))}
        </View>

        <View
          style={{
            borderRadius: 24,
            backgroundColor: "#ffffff",
            borderWidth: 1,
            borderColor: "#f0e1b2",
            padding: 18,
            marginBottom: 18,
            shadowColor: "#d79a1e",
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.14,
            shadowRadius: 18,
            elevation: 5,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 12 }}>
            <JyooMascot mood={mistakeCount === 0 ? "excited" : "delighted"} size={58} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 12, textTransform: "uppercase" }}>
                Jyoo says
              </Text>
              <Text style={{ color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 22, lineHeight: 24 }}>
                {isSummaryLoading ? "Checking your round" : completionSummary?.title ?? "Good finish"}
              </Text>
            </View>
          </View>
          <Text style={{ color: BrandColors.ink, fontFamily: BrandFonts.body, fontSize: 15, lineHeight: 22, marginTop: 4 }}>
            {isSummaryLoading ? "Jyoo is picking your next tiny practice step." : completionSummary?.message ?? "Your progress is saved."}
          </Text>
          {!isSummaryLoading && (
            <Text style={{ color: "#3d8b5f", fontFamily: BrandFonts.nav, fontSize: 14, lineHeight: 20, marginTop: 10 }}>
              Next: {completionSummary?.next_step ?? "Continue your path."}
            </Text>
          )}
        </View>

        <View
          style={{
            borderRadius: 22,
            backgroundColor: "#f1f5f8",
            padding: 14,
            marginBottom: 18,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 20, lineHeight: 22 }}>
                {isReviewLoading ? "Jyoo is making review" : reviewPack?.title ?? "Tiny review"}
              </Text>
              <Text style={{ color: "#667085", fontFamily: BrandFonts.body, fontSize: 13 }}>
                Built from this lesson, not random chat.
              </Text>
            </View>
            <Pressable
              onPress={askJyooReview}
              disabled={isReviewLoading}
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                backgroundColor: BrandColors.ink,
                alignItems: "center",
                justifyContent: "center",
                opacity: isReviewLoading ? 0.6 : 1,
              }}
            >
              <Ionicons name={isReviewLoading ? "hourglass" : "refresh"} size={17} color={BrandColors.white} />
            </Pressable>
          </View>
          {(reviewPack?.questions || []).slice(0, 3).map((item, index) => {
            const answer = item.correct_answer[0] || ""
            return (
              <View
                key={`${item.prompt}-${index}`}
                style={{
                  borderRadius: 16,
                  backgroundColor: "#ffffff",
                  borderWidth: 1,
                  borderColor: "#e2e8f0",
                  padding: 12,
                  marginTop: index === 0 ? 0 : 8,
                }}
              >
                <Text style={{ color: BrandColors.ink, fontFamily: BrandFonts.nav, fontSize: 14, lineHeight: 19 }}>
                  {item.prompt}
                </Text>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 8 }}>
                  <Text style={{ color: BrandColors.coral, fontFamily: BrandFonts.display, fontSize: 18, flex: 1 }}>
                    {answer}
                  </Text>
                  <Pressable
                    onPress={() => speakNewari(answer)}
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 17,
                      backgroundColor: spokenText === answer ? BrandColors.yellow : "#fff7dc",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Ionicons name="volume-high" size={16} color={BrandColors.ink} />
                  </Pressable>
                </View>
              </View>
            )
          })}
        </View>

        <Pressable
          onPress={() => router.replace("/(tabs)")}
          style={{
            height: 56,
            borderRadius: 20,
            backgroundColor: BrandColors.coral,
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "row",
            gap: 8,
          }}
        >
          <Text style={{ color: BrandColors.white, fontFamily: BrandFonts.button, fontSize: 18 }}>Continue</Text>
          <Ionicons name="arrow-forward" size={19} color={BrandColors.white} />
        </Pressable>
      </ScrollView>
    )
  }

  if (!lesson) {
    return (
      <View
        style={{
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
          flex: 1,
          backgroundColor: "white",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Text style={{ color: "black", fontSize: 24, marginBottom: 12 }}>
          {isLoadingLesson ? "Loading lesson..." : "Lesson not found"}
        </Text>
        {lessonError && (
          <Text style={{ color: "#64748b", fontSize: 15, marginBottom: 24, maxWidth: 280, textAlign: "center" }}>
            {lessonError}
          </Text>
        )}
        <Pressable
          onPress={() => router.replace("/(tabs)")}
          style={{
            backgroundColor: BrandColors.ink,
            paddingVertical: 12,
            paddingHorizontal: 24,
            borderRadius: 18,
            shadowColor: "#17192b",
            shadowOffset: { width: 0, height: 3 },
            shadowOpacity: 0.22,
            shadowRadius: 8,
            elevation: 6,
          }}
        >
          <Text style={{ color: BrandColors.white, fontSize: 16, fontFamily: BrandFonts.display }}>
            Go back to lessons
          </Text>
        </Pressable>
      </View>
    )
  }

  return (
    <Animated.View
      style={{
        flex: 1,
        paddingTop: insets.top, // Add safe area padding back since no header
        paddingBottom: insets.bottom,
        paddingLeft: insets.left,
        paddingRight: insets.right,
        backgroundColor: "#fff",
        opacity: 1,
        justifyContent: "flex-start",
        alignItems: "center",
        transform: [
            {
              translateY: 0,
            },
            {
              translateX: Animated.add(
                shakeAnim.interpolate({
                  inputRange: [-1, 0, 1],
                  outputRange: [-18, 0, 18],
                }),
                slideOutAnim
              ),
            },
          ],
        }}
      >
        {/* Points Animation Popup */}
        {justAwardedPoints && (
          <Animated.View
            style={{
              position: 'absolute',
              top: 30,
              left: 0,
              right: 0,
              alignItems: 'center',
              opacity: pointsAnim,
              zIndex: 2000,
              transform: [{ translateY: pointsAnim.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }],
            }}
            pointerEvents="none"
          >
            <View style={{ backgroundColor: '#58cc02', borderRadius: 999, paddingHorizontal: 18, paddingVertical: 8, shadowColor: '#46a302', shadowOpacity: 0.2, shadowRadius: 10 }}>
              <Text style={{ color: BrandColors.white, fontFamily: BrandFonts.display, fontSize: 18 }}>{`+${pointsAmount} pts!`}</Text>
            </View>
          </Animated.View>
        )}
        {/* Back Confirmation Popup */}
        {showBackConfirm && (
          <Animated.View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: "rgba(0,0,0,0.7)",
              justifyContent: "center",
              alignItems: "center",
              zIndex: 1000,
              opacity: backConfirmAnim,
              transform: [
                {
                  scale: backConfirmAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.8, 1],
                  }),
                },
              ],
            }}
          >
            <View
              style={{
                backgroundColor: "#f8fafc",
                borderRadius: 24,
                padding: 32,
                alignItems: "center",
                width: 320,
                maxWidth: "90%",
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.3,
                shadowRadius: 16,
                elevation: 12,
              }}
            >
              <Text
                style={{
	                  color: "black",
	                  fontSize: 24,
	                  fontFamily: BrandFonts.display,
                  marginBottom: 16,
                  textAlign: "center",
                }}
              >
                {"Are you sure?"}
              </Text>
              <Text
                style={{
	                  color: "black",
	                  fontSize: 18,
	                  fontFamily: BrandFonts.body,
                  textAlign: "center",
                  marginBottom: 32,
                }}
              >
                {"If you go back now, you'll lose a life and your progress in this lesson."}
              </Text>
              <View style={{ flexDirection: "row", gap: 16 }}>
                <Pressable
                  onPress={cancelBack}
                  style={{
                    backgroundColor: "#64748b",
                    borderRadius: 16,
                    paddingVertical: 12,
                    paddingHorizontal: 24,
                    flex: 1,
                  }}
                >
                  <Text
                    style={{
	                      color: "white",
	                      fontSize: 18,
	                      fontFamily: BrandFonts.button,
                      textAlign: "center",
                    }}
                  >
                    {"Stay"}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={confirmBack}
                  style={{
                    backgroundColor: "#ef4444",
                    borderRadius: 16,
                    paddingVertical: 12,
                    paddingHorizontal: 24,
                    flex: 1,
                  }}
                >
                  <Text
                    style={{
	                      color: "white",
	                      fontSize: 18,
	                      fontFamily: BrandFonts.button,
                      textAlign: "center",
                    }}
                  >
                    {"Leave"}
                  </Text>
                </Pressable>
              </View>
            </View>
          </Animated.View>
        )}

        {showOutOfLives && (
          <View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: "rgba(0,0,0,0.8)",
              justifyContent: "center",
              alignItems: "center",
              zIndex: 1000,
            }}
          >
            <View
              style={{
                backgroundColor: "#f8fafc",
                borderRadius: 24,
                padding: 32,
                alignItems: "center",
                width: 320,
                maxWidth: "90%",
              }}
            >
              <Text
                style={{
	                  color: "black",
	                  fontSize: 24,
	                  fontFamily: BrandFonts.display,
                  marginBottom: 16,
                  textAlign: "center",
                }}
              >
                {"All lives are over"}
              </Text>
              <Text
                style={{
	                  color: "black",
	                  fontSize: 18,
	                  fontFamily: BrandFonts.body,
                  textAlign: "center",
                  marginBottom: 32,
                }}
              >
                {
                  "Take a deep breath, relax, and come back soon! New lives will be available shortly."
                }
              </Text>
              <Pressable
                onPress={() => {
                  setShowOutOfLives(false)
                  router.replace("/(tabs)")
                }}
                style={{
                  backgroundColor: BrandColors.ink,
                  borderRadius: 16,
                  paddingVertical: 12,
                  paddingHorizontal: 36,
                }}
              >
                <Text style={{ color: BrandColors.white, fontSize: 18, fontFamily: BrandFonts.display }}>{"OK"}</Text>
              </Pressable>
            </View>
          </View>
        )}

        {hasTimedOut && (
          <View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: "rgba(23,25,43,0.82)",
              justifyContent: "center",
              alignItems: "center",
              zIndex: 1200,
              paddingHorizontal: 26,
            }}
          >
            <View
              style={{
                width: "100%",
                maxWidth: 340,
                borderRadius: 24,
                backgroundColor: BrandColors.white,
                padding: 24,
                alignItems: "center",
              }}
            >
              <JyooMascot mood="dogged" size={78} />
              <Text style={{ color: BrandColors.coral, fontFamily: BrandFonts.display, fontSize: 18, marginTop: 10 }}>
                Time is up
              </Text>
              <Text style={{ color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 34, lineHeight: 36, textAlign: "center" }}>
                Run the lesson again
              </Text>
              <Text style={{ color: "#73788A", fontFamily: BrandFonts.body, fontSize: 15, lineHeight: 21, textAlign: "center", marginTop: 8 }}>
                Timed rounds keep the league fair. Finish before the clock to earn points.
              </Text>
              <Pressable
                onPress={() => router.replace("/(tabs)")}
                style={{
                  height: 52,
                  borderRadius: 18,
                  backgroundColor: BrandColors.ink,
                  alignItems: "center",
                  justifyContent: "center",
                  paddingHorizontal: 24,
                  marginTop: 20,
                }}
              >
                <Text style={{ color: BrandColors.white, fontFamily: BrandFonts.button, fontSize: 16 }}>Back to path</Text>
              </Pressable>
            </View>
          </View>
        )}

        <View
          style={{
            width: "100%",
            paddingHorizontal: 20,
            paddingTop: 12,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
              <Ionicons name="timer" size={18} color={timerUrgent ? BrandColors.coral : BrandColors.ink} />
              <Text style={{ color: timerUrgent ? BrandColors.coral : BrandColors.ink, fontFamily: BrandFonts.number, fontSize: 18 }}>
                {timerMinutes}:{timerSeconds}
              </Text>
            </View>
            <Text style={{ color: "#73788A", fontFamily: BrandFonts.nav, fontSize: 12 }}>
              {currentQ + 1}/{questionOrder.length || 1}
            </Text>
          </View>
          <View style={{ height: 10, borderRadius: 999, backgroundColor: "#EEF1F3", overflow: "hidden" }}>
            <View
              style={{
                width: `${timerPercent * 100}%`,
                height: "100%",
                borderRadius: 999,
                backgroundColor: timerUrgent ? BrandColors.coral : "#58CC02",
              }}
            />
          </View>
        </View>

        <View
          style={{
            width: "100%",
            alignItems: "center",
            marginTop: 24,
            marginBottom: 30, // Slightly reduced to give more space to content
            paddingHorizontal: 20,
          }}
        >
          <View style={{ alignItems: "center" }}>
            {answerData?.repeat > 0 && (
              <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
                <Text
                  style={{
	                    color: "#64748b",
	                    fontSize: 14,
	                    fontFamily: BrandFonts.nav,
                    marginRight: 6,
                  }}
                >
                  {(() => {
                    // Use displayAppearances instead of questionAppearances for UI rendering
                    const currentAppearance = displayAppearances[qKey] || 0;
                    const totalRepeats = answerData.repeat || 1;
                    
                    if (currentAppearance === 0) {
                      return "First Attempt";
                    } else {
                      return `Review ${currentAppearance + 1}/${totalRepeats}`;
                    }
                  })()}
                </Text>
                {(() => {
                  // Determine heart risk status based on looseHeart setting
                  // Use displayAppearances instead of questionAppearances for UI rendering
                  const currentAppearanceIndex = displayAppearances[qKey] || 0;
                  let heartAtRisk = true; // Default to at risk
                  
                  if (answerData && 
                      answerData.looseHeart && 
                      Array.isArray(answerData.looseHeart) && 
                      currentAppearanceIndex < answerData.looseHeart.length) {
                    heartAtRisk = answerData.looseHeart[currentAppearanceIndex];
                  }
                  
                  return heartAtRisk ? (
                    <Text
                      style={{
	                        color: "#ef4444",
	                        fontSize: 12,
	                        fontFamily: BrandFonts.nav,
                        backgroundColor: "rgba(239, 68, 68, 0.1)",
                        paddingHorizontal: 6,
                        paddingVertical: 2,
                        borderRadius: 4,
                      }}
                    >
                      ❤️ at risk
                    </Text>
                  ) : (
                    <Text
                      style={{
	                        color: "#22c55e",
	                        fontSize: 12,
	                        fontFamily: BrandFonts.nav,
                        backgroundColor: "rgba(34, 197, 94, 0.1)",
                        paddingHorizontal: 6,
                        paddingVertical: 2,
                        borderRadius: 4,
                      }}
                    >
                      ❤️ safe
                    </Text>
                  );
                })()}
              </View>
            )}
            <Text
              style={{
	                color: "black",
	                fontSize: 32,
	                fontFamily: BrandFonts.display,
                textAlign: "center",
                lineHeight: 40,
              }}
            >
              {typeof qText === "string" ? qText : ""}
            </Text>
            <View
              style={{
                marginTop: 16,
                width: "100%",
                maxWidth: 360,
                borderRadius: 22,
                backgroundColor: "#fff7dc",
                borderWidth: 1,
                borderColor: "#f4dc91",
                padding: 12,
                shadowColor: "#f4dc91",
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.22,
                shadowRadius: 16,
                elevation: 2,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                  <JyooMascot mood={showMistakeCoach ? "dogged" : "cute"} size={38} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: BrandColors.ink, fontFamily: BrandFonts.nav, fontSize: 13 }}>
                      Jyoo says
                    </Text>
                    <Text style={{ color: "#775f24", fontFamily: BrandFonts.body, fontSize: 12 }} numberOfLines={1}>
                      One gentle nudge per question
                    </Text>
                  </View>
                </View>
                <Pressable
                  onPress={askJyooHint}
                  disabled={isAiLoading || isCorrect === true || !!hintsUsed[qKey]}
                  style={{
                    minHeight: 34,
                    borderRadius: 17,
                    paddingHorizontal: 13,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 5,
                    backgroundColor: isAiLoading || hintsUsed[qKey] ? "#a99a68" : BrandColors.ink,
                    opacity: isCorrect === true ? 0.5 : 1,
                  }}
                >
                  <Ionicons name={isAiLoading ? "hourglass" : "bulb"} size={14} color={BrandColors.white} />
                  <Text style={{ color: BrandColors.white, fontFamily: BrandFonts.button, fontSize: 13 }}>
                    {isAiLoading ? "Thinking" : hintsUsed[qKey] ? "Used" : "Hint"}
                  </Text>
                </Pressable>
              </View>
              {aiCoach && (
                <View
                  style={{
                    marginTop: 10,
                    borderRadius: 16,
                    backgroundColor: "#ffffff",
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    borderWidth: 1,
                    borderColor: "#f0e3ad",
                  }}
                >
                  <Text style={{ color: BrandColors.coral, fontFamily: BrandFonts.display, fontSize: 16, lineHeight: 18 }}>
                    {aiCoach.title}
                  </Text>
                  <Text style={{ color: BrandColors.ink, fontFamily: BrandFonts.body, fontSize: 14, lineHeight: 19, marginTop: 2 }}>
                    {aiCoach.message}
                  </Text>
                </View>
              )}
              {!aiCoach && showMistakeCoach && (
                <View
                  style={{
                    marginTop: 10,
                    borderRadius: 16,
                    backgroundColor: "#ffffff",
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    borderWidth: 1,
                    borderColor: "#f0e3ad",
                  }}
                >
                  <Text style={{ color: BrandColors.coral, fontFamily: BrandFonts.display, fontSize: 16, lineHeight: 18 }}>
                    Almost
                  </Text>
                  <Text style={{ color: BrandColors.ink, fontFamily: BrandFonts.body, fontSize: 14, lineHeight: 19, marginTop: 2 }}>
                    Jyoo marked that miss. Use the nudge only if you want help.
                  </Text>
                  <Pressable
                    onPress={askJyooExplanation}
                    disabled={isExplainLoading || !lastWrongAnswer.length}
                    style={{
                      marginTop: 10,
                      alignSelf: "flex-start",
                      minHeight: 34,
                      borderRadius: 17,
                      paddingHorizontal: 12,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                      backgroundColor: BrandColors.ink,
                      opacity: isExplainLoading ? 0.65 : 1,
                    }}
                  >
                    <Ionicons name="chatbubble-ellipses" size={14} color={BrandColors.white} />
                    <Text style={{ color: BrandColors.white, fontFamily: BrandFonts.button, fontSize: 13 }}>
                      {isExplainLoading ? "Jyoo thinks" : "Ask why"}
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          </View>
        </View>

        <View
          style={{
            flex: 1,
            width: "100%",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          {/* For FITB: Display the blanks area where selected options will be placed */}
          {answerType === "fitb" && (
            <View
              style={{
                width: "90%",
                minHeight: 120,
                backgroundColor: "#f1f5f9",
                marginBottom: 30,
                borderRadius: 16,
                padding: 16,
                borderWidth: 0,
                borderColor:
                  isCorrect === true ? "#22c55e" : isCorrect === false ? "#ef4444" : "#000000",
                shadowColor: '#dbe2ea',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.45,
                shadowRadius: 16,
                elevation: 2,
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 12,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              {selectedOptions.length > 0 ? (
                selectedOptions.map((opt, i) => (
                  <Animated.View
                    key={`selected-${i}-${opt}`}
                    style={{ marginVertical: 6 }}
                  >
                    <CustomButton
                      text={opt}
                      onPress={() => handleRemoveOption(opt, i)}
                      backgroundColor="#FFFFFF"
                      textColor="#000000"
                      borderColor="#E5E4E0"
                      borderWidth={0}
                      shadowColor="#E5E4E0"
                      shadowOpacity={0.45}
                      shadowOffset={{ width: 0, height: 5 }}
                      shadowRadius={10}
                      elevation={2}
                      borderRadius={12}
                      paddingVertical={12}
	                      paddingHorizontal={18}
	                      fontSize={20}
	                      fontWeight="600"
	                      fontFamily={BrandFonts.nav}
                      disabled={isCorrect !== null}
                    />
                  </Animated.View>
                ))
              ) : (
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "center",
                    alignItems: "center",
                    width: "100%",
                    gap: 16,
                  }}
                >
                  {Array(Array.isArray(correct) ? correct.length : 3).fill(0).map((_, i) => (
                    <View
                      key={`blank-${i}`}
                      style={{
                        width: 80,
                        height: 44,
                        backgroundColor: "rgba(255,255,255,0.1)",
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: "rgba(255,255,255,0.3)",
                        borderStyle: "dashed",
                        justifyContent: "center",
                        alignItems: "center",
                      }}
                    >
	                      <Text style={{ color: "rgba(255,255,255,0.3)", fontSize: 20, fontFamily: BrandFonts.number }}>
                        {i + 1}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* Options area - display differently based on answer type */}
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "center",
              alignItems: "flex-start",
              gap: 20,
              width: "100%",
              paddingHorizontal: 20,
              paddingBottom: 30,
            }}
          >
            {answerType === "mcq" ? (
              // Render MCQ options using CustomButton with free flow layout
              <>
                {options.length > 0 ? (
                  options.map((opt, i) => {
                    const playable = getPlayableLessonPhrase(opt, answerData?.pronunciations?.[opt])
                    return (
                      <Animated.View
                        key={`mcq-${i}-${opt}`}
                        style={{
                          alignItems: "center",
                          gap: 8,
                          transform: [{ scale: selected === opt ? anim : 1 }],
                        }}
                      >
                        {!!playable && (
                          <Pressable
                            onPress={() => speakNewari(opt, answerData?.pronunciations?.[opt])}
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: 17,
                              backgroundColor: spokenText === opt ? BrandColors.yellow : "#f1f5f8",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Ionicons name={spokenText === opt ? "volume-high" : "volume-medium"} size={17} color={BrandColors.ink} />
                          </Pressable>
                        )}
                        <CustomButton
                          text={typeof opt === "string" ? opt : ""}
                          onPress={() => selected == null && handleSelect(opt)}
                          backgroundColor={
                            selected === opt
                              ? isCorrect == null
                                ? "#E5E4E0" // Selected but not evaluated
                                : isCorrect
                                  ? "#22c55e" // Correct - green
                                  : "#ef4444" // Incorrect - red
                              : "#FFFFFF" // Default white
                          }
                          textColor={
                            selected === opt && isCorrect !== null
                              ? "#FFFFFF" // White text on colored background
                              : "#000000" // Black text on white background
                          }
                          borderColor="#E5E4E0"
                          borderWidth={0}
                          shadowColor="#E5E4E0"
                          shadowOpacity={0.45}
                          shadowOffset={{ width: 0, height: 5 }}
                          shadowRadius={10}
                          elevation={3}
                          borderRadius={16}
                          paddingVertical={20}
                          paddingHorizontal={28}
	                          fontSize={20}
	                          fontWeight="600"
	                          fontFamily={BrandFonts.nav}
                          disabled={selected !== null && selected !== opt}
                        />
                      </Animated.View>
                    )
                  })
                ) : (
                  <Text
                    style={{
                      color: "#64748b",
	                      fontSize: 16,
	                      fontFamily: BrandFonts.body,
                    }}
                  >
                    Loading options...
                  </Text>
                )}
              </>
            ) : (
              // Render FITB options tray using CustomButton
              availableOptions.map((opt, i) => {
                const playable = getPlayableLessonPhrase(opt, answerData?.pronunciations?.[opt])
                return (
                  <Animated.View
                    key={`available-${i}-${opt}`}
                    style={{ marginVertical: 6, alignItems: "center", gap: 8, transform: [{ scale: anim }] }}
                  >
                    {!!playable && (
                      <Pressable
                        onPress={() => speakNewari(opt, answerData?.pronunciations?.[opt])}
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 16,
                          backgroundColor: spokenText === opt ? BrandColors.yellow : "#f1f5f8",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Ionicons name={spokenText === opt ? "volume-high" : "volume-medium"} size={16} color={BrandColors.ink} />
                      </Pressable>
                    )}
                    <CustomButton
                      text={opt}
                      onPress={() => handleSelect(opt)}
                      backgroundColor="#FFFFFF"
                      textColor="#000000"
                      borderColor="#E5E4E0"
                      borderWidth={0}
                      shadowColor="#E5E4E0"
                      shadowOpacity={0.45}
                      shadowOffset={{ width: 0, height: 5 }}
                      shadowRadius={10}
                      elevation={2}
                      borderRadius={12}
                      paddingVertical={12}
                      paddingHorizontal={18}
	                    fontSize={20}
	                    fontWeight="500"
	                    fontFamily={BrandFonts.nav}
                      disabled={isCorrect !== null}
                    />
                  </Animated.View>
                )
              })
            )}
          </View>
        </View>
      </Animated.View>
  )
}
