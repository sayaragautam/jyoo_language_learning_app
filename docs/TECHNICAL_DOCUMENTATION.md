# Jyoo Technical Documentation

## Executive Summary

Jyoo is a language-learning application for Nepal Bhasa learners. It combines a mobile/web client built with Expo Router and React Native Web, a Django REST backend, PostgreSQL-ready persistence, token authentication, lesson/progress systems, social learning surfaces, AI-assisted tutoring, and lightweight operational tooling.

The current product is structured as a single repository with two deployable surfaces:

- Expo/React Native app exported for mobile and web.
- Django backend served by Gunicorn behind nginx, with Docker support and a GitHub Actions backend image build.

The system intentionally keeps most business authority on the backend: authentication, lesson content, progress, points, lives, streaks, leaderboards, friend state, notifications, AI provider selection, and timer validation all live server-side. The client owns interaction design, optimistic local display state, audio/animation playback, and route orchestration.

## Repository Layout

```text
.
|-- app/                         # Expo Router screens and route groups
|   |-- (tabs)/                  # Primary authenticated tab shell
|   |-- (lessons)/               # Lesson player route group
|   |-- login.tsx
|   |-- onboarding.tsx
|   |-- friends.tsx
|   |-- notifications.tsx
|   `-- chat.tsx
|-- assets/                      # Images, icons, audio, Lottie, lesson node art
|-- components/                  # Shared UI primitives and branded components
|-- constants/                   # Brand colors/fonts/copy
|-- contexts/                    # Auth, onboarding, points, lives, streak providers
|-- hooks/                       # Client-side state hooks
|-- lib/api.ts                   # Typed API client and token persistence
|-- backend/
|   |-- apps/
|   |   |-- users/               # Custom user model
|   |   |-- auths/               # Password + OTP auth
|   |   |-- lessons/             # Lessons, questions, practice games
|   |   |-- progress/            # Points, lives, streaks, timed attempts
|   |   |-- social/              # Friends, leaderboard, notifications, duel models
|   |   |-- ai/                  # Gemini/TTS provider config and fallbacks
|   |   `-- console/             # Admin-oriented console views and seed commands
|   |-- config/                  # Django settings, URL routing, WSGI/ASGI
|   |-- Dockerfile
|   `-- requirements.txt
`-- .github/workflows/cd.yml     # Backend Docker image build workflow
```

## System Architecture

```mermaid
flowchart LR
  User["Learner on mobile/web"] --> Expo["Expo Router app"]
  Expo --> ApiClient["lib/api.ts typed fetch client"]
  ApiClient --> Nginx["nginx / Cloudflare edge"]
  Nginx --> Django["Django REST API / Gunicorn"]
  Django --> Postgres["PostgreSQL-compatible database"]
  Django --> Gemini["Gemini API"]
  Django --> Crikk["Crikk TTS"]
  Django --> TingTing["TingTing OTP provider"]
  Django --> Static["Django static files / console assets"]
```

The web deployment serves the Expo static export from nginx. Requests under `/api/`, `/admin/`, `/manage/`, and `/static/` are routed to Django. Hashed Expo static assets are cacheable for long periods, while HTML stays fresh so deploys can swap bundles safely.

## Technology Choices

### Frontend

- **Expo + React Native**: one codebase for native and web delivery.
- **Expo Router**: filesystem routing, route groups for tabs and lessons, clean auth/onboarding redirects in `app/_layout.tsx`.
- **React Native Web**: enables static web export without a separate React web app.
- **AsyncStorage**: persists DRF auth tokens on client.
- **React Context**: simple app-wide state for auth, onboarding, lives, points, streaks, and toasts.
- **expo-font with direct font asset requires**: keeps the web bundle smaller by loading only used font weights.
- **Lottie + audio assets**: supports game-like rewards and correctness feedback.

### Backend

- **Django 5 + Django REST Framework**: predictable ORM, migrations, auth integration, browsable admin, and clear API boundaries.
- **DRF TokenAuthentication**: simple mobile-first auth model. Tokens are sent as `Authorization: Token <key>`.
- **Custom user model**: phone-first identity with onboarding fields and learner profile attributes.
- **PostgreSQL-ready configuration**: `dj-database-url` with SQLite-compatible CI/test overrides.
- **Gunicorn + Docker**: production backend container with static collection at build time.
- **WhiteNoise**: compressed manifest static storage for Django static assets.
- **GitHub Actions**: builds and publishes backend Docker images on `main` backend changes.

### AI and TTS

- **Gemini JSON mode**: backend requests structured JSON for hints, explanations, reviews, summaries, chat, and progress reports.
- **Local fallbacks**: every AI tutoring path has deterministic fallback behavior if Gemini is unavailable, misconfigured, or rate-limited.
- **Provider configuration model**: `AIProviderConfig` allows database-backed provider settings, while environment variables take precedence for secrets.
- **Crikk TTS integration**: server-side TTS proxy returns base64 audio for client playback.

## Frontend Architecture

### Routing and App Shell

`app/_layout.tsx` is the root composition point. It loads fonts, mounts providers, gates route access, and renders the stack:

- Unauthenticated users are redirected to `/login`.
- Authenticated users who need a password are redirected to `/set-password`.
- Authenticated users who have not completed onboarding are redirected to `/onboarding`.
- Fully onboarded users are routed into `/(tabs)`.
- `TopBarWithLives` is shown only for authenticated, onboarded users.

Primary tabs live under `app/(tabs)/`:

- Home/path view.
- Games/practice view.
- Leaderboard.
- Profile.

Standalone screens cover onboarding, auth, points/lives/streaks, friends, friend profiles, notifications, chat, progress report, and lesson play.

### API Client

`lib/api.ts` is the frontend contract boundary. It defines TypeScript response types and centralizes:

- API base URL via `EXPO_PUBLIC_API_BASE_URL`.
- Token storage with `@react-native-async-storage/async-storage`.
- JSON request/response handling.
- DRF token authorization headers.
- Error normalization from backend `detail` or `message` fields.

This keeps screens mostly focused on UI state and workflow orchestration rather than raw HTTP.

### Client State

The app uses lightweight contexts instead of a global state library:

- `AuthContext`: token bootstrap, login/register/OTP/password flows, current user.
- `OnboardingContext`: local onboarding completion behavior.
- `PointsContext`, `LivesContext`, `StreakContext`: display state used across top bar and reward surfaces.
- `ToastProvider`: app-wide user feedback.

Server state is generally fetched on screen entry rather than aggressively cached client-side. That is appropriate for the MVP, but larger scale would benefit from React Query or an equivalent request cache.

## Backend Architecture

### Django App Boundaries

The backend is split by domain:

- `users`: custom user table and learner profile fields.
- `auths`: login, registration, OTP, onboarding completion, token lifecycle.
- `lessons`: lesson content, questions, practice games, serializer APIs.
- `progress`: lives, points, streaks, lesson attempts, lesson completion.
- `social`: friend requests, friendships, leaderboard, notifications, duel data model.
- `ai`: Gemini/TTS provider configuration, prompt contracts, local fallbacks.
- `console`: operational/admin console pages and bootstrap commands.

This layout keeps each domain small enough to reason about while retaining Django's direct model/query ergonomics.

### Authentication Flow

Jyoo supports password-first auth with optional OTP recovery.

1. User registers with phone number and password.
2. Backend creates `User`, hashes password, creates `UserGameState`, and returns a DRF token.
3. Client stores token in AsyncStorage.
4. On app launch, client calls `/api/auth/me/` to validate token and hydrate user state.
5. Password login creates/reuses a DRF token.
6. Logout deletes the token server-side and clears local storage.

OTP recovery flow:

1. `/api/auth/send-otp/` normalizes the phone number, rate-limits recent requests, generates a 6-digit OTP, hashes it with `SECRET_KEY`, and sends it through TingTing.
2. `OTPRequest` stores the hash, provider response, attempt count, expiry, and used flag.
3. `/api/auth/verify-otp/` accepts only unused, unexpired OTPs with fewer than five attempts.
4. On success, the OTP is marked used and a token is returned.

Production should keep `ENABLE_OTP_RECOVERY`, `TINGTING_SEND_REAL_SMS`, and `EXPOSE_DEV_OTP` explicitly configured. `EXPOSE_DEV_OTP` must remain disabled outside local development.

### Lesson Content Model

`Lesson` is the top-level learning unit:

- Section metadata: title, subtitle, color.
- Lesson metadata: title, slug, description, mood, order, active flag.
- Ordered `Question` children.

`Question` supports:

- Multiple choice (`mcq`).
- Fill-in-the-blank (`fitb`).
- JSON `correct_answer` list.
- JSON `choices`.
- Optional Devanagari `pronunciations`.
- Explanation copy.
- Repeat counts.
- Per-answer heart loss rules through `loose_heart`.

`PracticeGame` and `PracticePair` power non-linear practice experiences such as matching, speed, memory, and quiz modes.

Content is served through authenticated read endpoints:

- `GET /api/lessons/`
- `GET /api/lessons/practice-games/`

Seed data is managed through `bootstrap_jyoo --with-content` and `seed_jyoo_content`.

### Progress, Lives, Streaks, and Timers

`UserGameState` is the denormalized per-user gamification record:

- `points`
- `lives`
- `streak`
- `last_life_refill_at`
- `last_completed_at`

`GameRuleConfig` allows active runtime configuration for:

- Maximum lives.
- Life refill interval.
- Default lesson points.
- Max practice award.
- Streak grace hours.

If no active config exists, constants in `apps.progress.views` provide defaults.

Core logic:

- `apply_life_refill` restores hearts based on elapsed time since the refill anchor.
- `next_life_refill_at` exposes the next expected refill timestamp.
- `complete_lesson` awards points once per lesson completion, updates streaks, and closes the active attempt.
- `spend_life` decrements lives after applying refill.
- `award_points` supports bounded practice rewards.

Timed lessons are represented by `LessonAttempt`. `start_lesson` derives a time limit from question count, bounded between 75 and 240 seconds. `complete_lesson` rejects expired attempts with a small server-side grace window. This makes the backend authoritative for timer-bound rewards.

### Social, Leaderboard, and Notifications

Social data is modeled with:

- `FriendRequest`: directional request with pending/accepted/rejected states.
- `Friendship`: bidirectional accepted relationship stored as two directed rows.
- `UserNotification`: inbox item with kind, actor, metadata, read timestamp.
- `DuelChallenge`: persisted challenge model with rounds, scores, accuracy, duration, awards, and winner.

Current active social surfaces:

- Friend search by phone number.
- Friend request send/respond.
- Friend list.
- Friend profile.
- Global leaderboard.
- Notification inbox and read state.

Leaderboard uses `UserGameState.points` and maps point totals into league names:

- Bahal League.
- Amber League.
- Sapphire League.
- Ruby League.
- Diamond League.

Notifications are currently API-polled rather than websocket-driven. The frontend gives a near-realtime feel by refreshing on screen entry and exposing a separate notifications screen. A future production-grade realtime layer should use Django Channels, Server-Sent Events, or a push notification service.

### Duels

The backend contains the data model and grading utilities for timed friend duels. The intended flow is:

1. Challenger creates a duel against an existing friend.
2. Opponent accepts.
3. Backend builds rounds from `PracticePair` and `Question` data.
4. Both users submit answers and duration.
5. Backend grades accuracy, speed, score, winner, and point awards.

The product currently pauses live duel creation/play from the user experience while the interaction design is rebuilt. The model remains useful for future Friends Clash-style implementation, but the public UX should not expose broken active duel flows.

### AI Tutoring

AI endpoints are designed to return constrained JSON and never become the source of truth for lesson answers:

- `POST /api/ai/hint/`
- `POST /api/ai/explain-wrong-answer/`
- `POST /api/ai/personalized-review/`
- `POST /api/ai/lesson-summary/`
- `POST /api/ai/chat/`
- `POST /api/ai/progress-report/`
- `POST /api/ai/tts/`

Prompt contracts are strict:

- Use approved lesson data.
- Return JSON only.
- Keep responses short.
- Do not reveal correct answers in hints/explanations.
- Do not invent Nepal Bhasa vocabulary.

`local_chat` and other local fallback functions protect the app when Gemini is unavailable. The fallback phrasebook is intentionally conservative. Unknown translation requests should produce an explicit "I do not know that yet" response instead of guessing.

## API Surface

Representative endpoints:

```text
GET  /api/health/

POST /api/auth/register-password/
POST /api/auth/login-password/
POST /api/auth/send-otp/
POST /api/auth/verify-otp/
POST /api/auth/set-password/
GET  /api/auth/me/
POST /api/auth/complete-onboarding/
POST /api/auth/logout/

GET  /api/lessons/
GET  /api/lessons/practice-games/

GET  /api/progress/
POST /api/progress/start-lesson/
POST /api/progress/complete-lesson/
POST /api/progress/spend-life/
POST /api/progress/award-points/

GET  /api/social/friends/
POST /api/social/friends/search/
POST /api/social/friends/requests/
POST /api/social/friends/requests/<id>/respond/
GET  /api/social/leaderboard/
GET  /api/social/friends/<id>/
GET  /api/social/notifications/
POST /api/social/notifications/read/

POST /api/ai/hint/
POST /api/ai/explain-wrong-answer/
POST /api/ai/personalized-review/
POST /api/ai/lesson-summary/
POST /api/ai/chat/
POST /api/ai/progress-report/
POST /api/ai/tts/
```

All application endpoints are authenticated by default unless explicitly marked `AllowAny`.

## Data Model Summary

```mermaid
erDiagram
  User ||--|| UserGameState : has
  User ||--o{ LessonProgress : completes
  User ||--o{ LessonAttempt : starts
  User ||--o{ FriendRequest : sends
  User ||--o{ FriendRequest : receives
  User ||--o{ Friendship : owns
  User ||--o{ UserNotification : receives
  Lesson ||--o{ Question : contains
  PracticeGame ||--o{ PracticePair : contains
  User ||--o{ DuelChallenge : challenges
  User ||--o{ DuelChallenge : receives
```

Key invariants:

- Phone numbers are unique user identifiers.
- Friendships are stored directionally but created bidirectionally.
- Friend requests cannot target self and are unique per requester/receiver pair.
- Lesson progress is unique per user/lesson id.
- Points for completed lessons are intended to be awarded once per lesson.
- Timed lesson attempts must be active and within the server-side deadline to earn points.
- AI responses are advisory and should not override persisted lesson answers.

## Security Considerations

Implemented:

- Passwords use Django password hashing.
- OTPs are hashed at rest.
- OTP attempts are capped.
- OTP request rate limiting exists per phone number over a short window.
- DRF token auth protects application APIs.
- CORS, CSRF trusted origins, HSTS, secure cookies, and SSL redirect are environment-configurable.
- Secrets are read from environment variables or `.env`, not committed.
- Gemini fallback avoids hallucinating unknown translations.
- Backend timer validation prevents client-only timer cheating for lesson rewards.

Risks and improvements:

- DRF tokens are long-lived bearer tokens. Consider token rotation or JWT refresh tokens for larger production use.
- OTP rate limiting is database-count based. Consider IP/device throttling through DRF throttles, Redis, or an edge rate limiter.
- Some gamification endpoints, especially practice awards, rely on bounded client-submitted points. A more robust design would submit event-level results and calculate rewards server-side.
- Notifications are pull-based. Realtime features need websocket/SSE/push infrastructure.
- AI provider secrets in the database are convenient but should be encrypted at rest if used beyond MVP operations.
- User enumeration can occur through friend search by phone. Product may accept this for social discovery, but abuse controls should be added for scale.

## Deployment and Operations

### Backend

The backend Docker image:

1. Uses `python:3.12-slim`.
2. Installs `requirements.txt`.
3. Copies backend source.
4. Runs `collectstatic`.
5. Runs as a non-root `appuser`.
6. Starts Gunicorn on `PORT` with configurable workers and timeout.

GitHub Actions builds backend images when files under `backend/**` change on `main`.

Runtime environment variables include:

```text
DJANGO_SECRET_KEY
DJANGO_DEBUG
DJANGO_ALLOWED_HOSTS
DJANGO_CORS_ALLOWED_ORIGINS
DJANGO_CSRF_TRUSTED_ORIGINS
DATABASE_URL
TINGTING_API_TOKEN
TINGTING_COMPANY_NAME
ENABLE_OTP_RECOVERY
TINGTING_SEND_REAL_SMS
EXPOSE_DEV_OTP
GEMINI_API_KEY
GEMINI_MODEL
GEMINI_API_URL
GEMINI_TIMEOUT_SECONDS
CRIKK_TTS_COOKIE
CRIKK_TTS_URL
CRIKK_TTS_VOICE
```

### Web

The Expo web build is exported statically and served by nginx. The production deployment should set:

```bash
EXPO_PUBLIC_API_BASE_URL=https://<domain>/api
```

Static performance choices:

- Direct font asset imports reduce unused font weights.
- Direct icon-family imports reduce vector icon font payload.
- Hashed JS/CSS/assets can be cached long-term.
- HTML should remain no-cache or short-cache to pick up new bundle hashes after deploy.

## Testing and Quality Gates

Common checks:

```bash
npm run typecheck
npm run lint
npm run test:backend
```

Backend tests use SQLite through `DATABASE_URL` override in the npm script. The backend test suite covers auth, AI fallback behavior, console smoke behavior, lessons, and progress. Social tests exist in the backend app and should be included in the regular CI test command if social/duel work becomes active again.

Recommended CI expansion:

- Add frontend unit/component tests for route guards and critical lesson flows.
- Add API contract tests around `lib/api.ts` response assumptions.
- Include social tests in `npm run test:backend`.
- Add migration check and `makemigrations --check`.
- Add a production smoke script for `/api/health/`, web root, static JS, and auth-protected 401 behavior.

## Known Constraints

- The web build is still a React Native Web bundle, not a deeply code-split web SPA.
- Social notifications are not true realtime yet.
- Duels have a persisted backend model but should remain product-paused until the rebuilt UX is complete.
- AI quality is bounded by approved lesson vocabulary and provider availability.
- Lesson IDs in progress are stored as strings for client/backend flexibility; stronger foreign keys would improve integrity.
- Practice point awards are capped but still client-submitted.

## Future Technical Direction

High-value next steps:

1. Move practice/game scoring fully server-side.
2. Replace polling notifications with Channels/SSE/push.
3. Rebuild Friends Clash as a first-class backend state machine with idempotent answer submission and resumable sessions.
4. Add a query cache layer on the client.
5. Add endpoint-level DRF throttles for auth, friend search, AI, and TTS.
6. Add observability: structured logs, error reporting, uptime checks, and request latency metrics.
7. Improve content tooling so lessons, questions, pronunciations, and phrasebook entries are managed through the console with validation.
8. Consider a normalized vocabulary/phrase table to power chat, TTS, lessons, practice games, and duels from one source of truth.
