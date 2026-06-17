import AsyncStorage from '@react-native-async-storage/async-storage';

export type JyooUser = {
  id: number;
  phone_number: string;
  display_name: string;
  avatar_mood: JyooMood;
  learning_language: string;
  starting_level: string;
  has_completed_onboarding: boolean;
  has_password: boolean;
  must_change_password: boolean;
  points: number;
  lives: number;
  streak: number;
};

export type JyooMood = 'crying' | 'delighted' | 'joy' | 'dogged' | 'cute' | 'excited' | 'neutral' | 'weirded';

export type CompleteOnboardingPayload = {
  display_name: string;
  avatar_mood: JyooMood;
  learning_language: string;
  starting_level: string;
};

export type PublicJyooUser = {
  id: number;
  phone_number: string;
  display_name: string;
  points: number;
  streak: number;
  rank?: number;
  is_viewer?: boolean;
  league?: string;
};

export type FriendRequestItem = {
  id: number;
  user: PublicJyooUser;
  created_at: string;
};

export type DuelChallenge = {
  id: number;
  title: string;
  prompt: string;
  reward_points: number;
  game_type: string;
  total_rounds: number;
  rounds: DuelRound[];
  duration_limit_ms: number;
  status: 'pending' | 'active' | 'completed' | 'declined' | 'cancelled';
  challenger: PublicJyooUser;
  opponent: PublicJyooUser;
  other: PublicJyooUser;
  challenger_score: number | null;
  opponent_score: number | null;
  challenger_accuracy: number;
  opponent_accuracy: number;
  challenger_points_awarded: number;
  opponent_points_awarded: number;
  viewer_score: number | null;
  viewer_accuracy: number;
  viewer_points_awarded: number;
  viewer_duration_ms: number | null;
  viewer_has_played: boolean;
  both_played: boolean;
  winner_id: number | null;
  accepted_at: string | null;
  expires_at: string | null;
  created_at: string;
  completed_at: string | null;
};

export type DuelRound = {
  id: string;
  mode: 'translate' | 'meaning' | 'quiz';
  prompt: string;
  choices: string[];
  hint: string;
};

export type DuelAnswer = {
  round_id: string;
  answer: string;
};

export type JyooNotification = {
  id: number | string;
  kind: string;
  title: string;
  body: string;
  metadata: Record<string, unknown>;
  is_read: boolean;
  created_at: string;
  actor: PublicJyooUser | null;
};

export type BackendQuestion = {
  id: number;
  prompt: string;
  question_type: 'mcq' | 'fitb';
  correct_answer: string[];
  choices: string[];
  pronunciations: Record<string, string>;
  explanation: string;
  repeat: number;
  loose_heart: boolean[];
  order: number;
};

export type BackendLesson = {
  id: number;
  title: string;
  slug: string;
  description: string;
  section_title: string;
  section_subtitle: string;
  section_color: string;
  mood: JyooMood;
  order: number;
  questions: BackendQuestion[];
};

export type PracticePair = {
  id: number;
  prompt: string;
  answer: string;
  hint: string;
  order: number;
};

export type PracticeGame = {
  id: number;
  title: string;
  slug: string;
  subtitle: string;
  description: string;
  game_type: 'match' | 'speed' | 'memory' | 'quiz';
  reward_points: number;
  color: string;
  order: number;
  pairs: PracticePair[];
};

export type ProgressState = {
  points: number;
  lives: number;
  max_lives: number;
  life_refill_seconds: number;
  next_life_refill_at: string | null;
  streak: number;
  last_completed_at: string | null;
  server_local_date: string;
  server_weekday: number;
  completed_lessons: string[];
};

export type LessonAttemptStart = {
  attempt_id: number;
  lesson_id: string;
  started_at: string;
  time_limit_seconds: number;
  expires_at: string;
};

export type LeaderboardLeague = {
  name: string;
  tier: string;
  color: string;
  qualifying_rank: number;
  season_ends_in_days: number;
  subtitle: string;
};

export type AiTutorPayload = {
  lesson_id: string;
  question_id?: number;
  prompt: string;
  question_type: 'mcq' | 'fitb';
  correct_answer?: string[];
  choices?: string[];
  selected_answer?: string[];
};

export type AiTutorResponse = {
  source: 'gemini' | 'local';
  title: string;
  message: string;
};

export type AiLessonSummaryResponse = {
  source: 'gemini' | 'local';
  title: string;
  message: string;
  next_step: string;
};

export type AiReviewQuestion = {
  prompt: string;
  question_type: 'mcq';
  correct_answer: string[];
  choices: string[];
};

export type AiReviewResponse = {
  source: 'gemini' | 'local';
  title: string;
  questions: AiReviewQuestion[];
};

export type TtsResponse = {
  source: 'crikk';
  mime_type: string;
  audio_base64: string;
};

export type AiChatResponse = {
  source: 'gemini' | 'local';
  reply: string;
  practice: string;
  next_prompt: string;
};

export type AiProgressReportResponse = {
  source: 'gemini' | 'local';
  headline: string;
  summary: string;
  focus: string;
  daily_plan: string[];
};

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000/api';
const TOKEN_KEY = '@jyoo_auth_token';

export async function getStoredToken() {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function setStoredToken(token: string | null) {
  if (token) {
    await AsyncStorage.setItem(TOKEN_KEY, token);
  } else {
    await AsyncStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await getStoredToken();
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Token ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  const text = await response.text();
  let data: any = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { detail: text };
    }
  }
  if (!response.ok) {
    throw new Error(data.detail || data.message || 'Jyoo could not reach the courtyard.');
  }
  return data;
}

export const api = {
  sendOtp: (phoneNumber: string) =>
    request<{ message: string; phone_number: string; dev_otp?: string }>('/auth/send-otp/', {
      method: 'POST',
      body: JSON.stringify({ phone_number: phoneNumber }),
    }),
  verifyOtp: (phoneNumber: string, otp: string) =>
    request<{ token: string; user: JyooUser }>('/auth/verify-otp/', {
      method: 'POST',
      body: JSON.stringify({ phone_number: phoneNumber, otp }),
    }),
  loginWithPassword: (phoneNumber: string, password: string) =>
    request<{ token: string; user: JyooUser }>('/auth/login-password/', {
      method: 'POST',
      body: JSON.stringify({ phone_number: phoneNumber, password }),
    }),
  registerWithPassword: (phoneNumber: string, password: string) =>
    request<{ token: string; user: JyooUser }>('/auth/register-password/', {
      method: 'POST',
      body: JSON.stringify({ phone_number: phoneNumber, password }),
    }),
  setPassword: (password: string) =>
    request<{ token: string; user: JyooUser }>('/auth/set-password/', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  me: () => request<{ user: JyooUser }>('/auth/me/'),
  completeOnboarding: (payload: CompleteOnboardingPayload) =>
    request<{ user: JyooUser }>('/auth/complete-onboarding/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () =>
    request<void>('/auth/logout/', {
      method: 'POST',
    }),
  startLesson: (lessonId: string | number) =>
    request<LessonAttemptStart>('/progress/start-lesson/', {
      method: 'POST',
      body: JSON.stringify({ lesson_id: lessonId }),
    }),
  completeLesson: (lessonId: string, points = 50, attemptId?: number | null) =>
    request<{ points: number; streak: number; completed_lesson: string }>('/progress/complete-lesson/', {
      method: 'POST',
      body: JSON.stringify({ lesson_id: lessonId, points, attempt_id: attemptId }),
    }),
  progressState: () => request<ProgressState>('/progress/'),
  spendLife: () =>
    request<ProgressState>('/progress/spend-life/', {
      method: 'POST',
    }),
  awardPoints: (points: number, reason = 'practice') =>
    request<{ points: number; awarded: number; reason: string }>('/progress/award-points/', {
      method: 'POST',
      body: JSON.stringify({ points, reason }),
    }),
  friends: () =>
    request<{
      friends: PublicJyooUser[];
      duels: DuelChallenge[];
      incoming_requests: FriendRequestItem[];
      outgoing_requests: FriendRequestItem[];
    }>('/social/friends/'),
  searchFriend: (phoneNumber: string) =>
    request<
      | { exists: false; phone_number: string; invite_message: string }
      | {
          exists: true;
          user: PublicJyooUser;
          is_friend: boolean;
          pending_request_id: number | null;
          pending_direction: 'incoming' | 'outgoing' | null;
        }
    >('/social/friends/search/', {
      method: 'POST',
      body: JSON.stringify({ phone_number: phoneNumber }),
    }),
  sendFriendRequest: (receiverId: number) =>
    request<{ request: { id: number; status: string; user?: PublicJyooUser }; friend?: PublicJyooUser }>('/social/friends/requests/', {
      method: 'POST',
      body: JSON.stringify({ receiver_id: receiverId }),
    }),
  respondFriendRequest: (requestId: number, action: 'accept' | 'reject') =>
    request<{ request: { id: number; status: string }; friend?: PublicJyooUser }>(`/social/friends/requests/${requestId}/respond/`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),
  leaderboard: () => request<{ leaderboard: PublicJyooUser[]; viewer_rank: number | null; league: LeaderboardLeague }>('/social/leaderboard/'),
  friendProfile: (userId: string | number) => request<{ user: PublicJyooUser & { is_self: boolean }; duels: DuelChallenge[] }>(`/social/friends/${userId}/`),
  createDuel: (opponentId: number, payload: { title?: string; prompt?: string; reward_points?: number; total_rounds?: number } = {}) =>
    request<{ duel: DuelChallenge }>('/social/friends/duels/', {
      method: 'POST',
      body: JSON.stringify({ opponent_id: opponentId, ...payload }),
    }),
  respondDuel: (duelId: number, action: 'accept' | 'decline') =>
    request<{ duel: DuelChallenge }>(`/social/friends/duels/${duelId}/respond/`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),
  submitDuelAnswers: (duelId: number, answers: DuelAnswer[], durationMs: number) =>
    request<{ duel: DuelChallenge; awarded: number }>(`/social/friends/duels/${duelId}/answers/`, {
      method: 'POST',
      body: JSON.stringify({ answers, duration_ms: durationMs }),
    }),
  notifications: () =>
    request<{
      notifications: JyooNotification[];
      smart_notifications: JyooNotification[];
      unread_count: number;
      pending_duels: number;
    }>('/social/notifications/'),
  markNotificationsRead: () =>
    request<{ ok: boolean }>('/social/notifications/read/', {
      method: 'POST',
    }),
  lessons: () => request<{ lessons: BackendLesson[] }>('/lessons/'),
  practiceGames: () => request<{ practice_games: PracticeGame[] }>('/lessons/practice-games/'),
  aiHint: (payload: AiTutorPayload) =>
    request<AiTutorResponse>('/ai/hint/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  aiExplainWrongAnswer: (payload: AiTutorPayload) =>
    request<AiTutorResponse>('/ai/explain-wrong-answer/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  aiLessonSummary: (payload: { lesson_title: string; total_questions: number; mistakes: number; hints_used: number }) =>
    request<AiLessonSummaryResponse>('/ai/lesson-summary/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  aiPersonalizedReview: (payload: { weak_items: Array<Record<string, unknown>> }) =>
    request<AiReviewResponse>('/ai/personalized-review/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  aiChat: (payload: { message: string; recent_messages?: Array<Record<string, string>>; known_words?: string[] }) =>
    request<AiChatResponse>('/ai/chat/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  aiProgressReport: (payload: {
    points: number;
    streak: number;
    lives: number;
    completed_lessons: number;
    recent_mistakes?: Array<Record<string, unknown>>;
  }) =>
    request<AiProgressReportResponse>('/ai/progress-report/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  tts: (payload: { text: string; voice?: string }) =>
    request<TtsResponse>('/ai/tts/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
