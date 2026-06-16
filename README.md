# Jyoo

Jyoo is a playful language-learning MVP by team dalbhatpower. The app is built with Expo, and the new `backend/` folder contains a lean Django REST API with PostgreSQL-ready settings, OTP auth, lessons, progress, streaks, lives, and points.

## App

Install and run the mobile app:

```bash
npm install
npm run start
```

Set the API URL for Expo when needed:

```bash
EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:8000/api npm run start
```

## Backend

Create a virtualenv, install dependencies, and configure env:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Update `.env` with your PostgreSQL `DATABASE_URL` and `TINGTING_API_TOKEN`.

Run migrations and start Django:

```bash
python manage.py migrate
python manage.py bootstrap_jyoo --with-content
python manage.py runserver
```

Build and run the backend Docker image:

```bash
docker build -t jyoo-backend ./backend
docker run --rm -p 8000:8000 --env-file backend/.env jyoo-backend
```

The image starts Gunicorn on `PORT` or `8000`. On pushes to the `prod` branch, GitHub Actions builds and publishes the backend image to GHCR as `ghcr.io/<owner>/<repo>-backend` with `prod` and `sha-<commit>` tags.

`bootstrap_jyoo` seeds the Django Groups/RBAC setup, the active MVP heart/streak/points logic, the active Gemini Flash-Lite + TTS provider profile, and starter lessons/games when the database is empty. You can also run it from the repo root with `npm run bootstrap:backend`.

For local development, `TINGTING_SEND_REAL_SMS=False` uses mock OTP delivery. Set `EXPOSE_DEV_OTP=True` only when you intentionally want the send-OTP endpoint to return the OTP during local testing.

## API

- `POST /api/auth/send-otp/`
- `POST /api/auth/verify-otp/`
- `GET /api/auth/me/`
- `POST /api/auth/complete-onboarding/`
- `GET /api/lessons/`
- `GET /api/progress/`
- `POST /api/progress/complete-lesson/`
