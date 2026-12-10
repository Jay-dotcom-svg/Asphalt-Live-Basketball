# Asphalt & Arena

Multi-league live basketball hub for **NBA**, **WNBA**, **NCAA Men**, and **NCAA Women**, built with FastAPI, MongoDB, and React (Tailwind CSS + Radix UI).

## Features

- **Live Scoreboards & Schedules**: Auto-refreshing score ticker, daily scoreboard switcher, 7-day upcoming schedule, box scores, team stats, and quarter-by-quarter linescores.
- **Official Watch & Gamecast Redirects**: Direct links to official broadcast streams (ESPN, NBA League Pass, Prime Video, Peacock, Max, CBS, FOX) and ESPN Gamecast.
- **Standings, Leaders & Scouting**: Conference tables, season stat leaders (`PPG`, `RPG`, `APG`), team rosters/schedules, player career/game-log profiles, search (`⌘K` / `Ctrl+K`), and head-to-head player comparison.
- **Accounts, Favorites & Game Alerts**: JWT + bcrypt authentication backed by MongoDB, favorite team pinning, personalized news filtering, optional SMTP tip-off/final-score email alerts, and an Admin CMS for editorial articles and user roles.
- **System / Light / Dark Themes**: Automatic OS detection with instant Light, Dark, and System theme switching.

## Project Structure

```text
├── backend/            # FastAPI API, ESPN feed adapter, JWT auth, MongoDB models, SMTP alerts
├── frontend/           # React + CRACO + Tailwind CSS UI
└── scripts/            # Helper scripts (e.g. seed_test_users.py)
```

## Setup

### 1. Environment files

Copy the example env files and fill in your values:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Key variables in `backend/.env`:
- `MONGO_URL`: Local (`mongodb://localhost:27017`) or MongoDB Atlas (`mongodb+srv://...`)
- `DB_NAME`: Database name (default `asphalt_arena`)
- `JWT_SECRET`: Secret used to sign session tokens
- `ADMIN_EMAIL`: Comma-separated emails automatically granted `admin` role on registration

### 2. Backend

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.server:app --reload --port 8000
```

Verify API and database connectivity at `http://localhost:8000/api/health`.

Optional test user seeding (`admin@example.com` / `member@example.com`, password `Test-pass-12345!`):

```bash
python scripts/seed_test_users.py
```

### 3. Frontend

```bash
cd frontend
npm install
npm start
```

Open `http://localhost:3000`.

## Tests & Build

```bash
# Backend tests
pytest

# Frontend production build
cd frontend && npm run build
```
