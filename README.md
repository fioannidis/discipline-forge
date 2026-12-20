# DisciplineForge

A local-first workout, daily discipline, and mindset tracker built with **Expo (React Native + TypeScript)** and a **zero-dependency Python persistence server** that saves your progress to local JSON files across restarts.

![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?logo=typescript&logoColor=white)
![Expo](https://img.shields.io/badge/Expo-54-black?logo=expo&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.10%2B-green?logo=python&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-green)

---

## Features

- **Local Accounts & Anti-Breach Security**: Register, sign in, or use the 1-click **Local Athlete** profile. Passwords use salted PBKDF2-HMAC-SHA256, accounts automatically lock for 15 minutes after 5 failed login attempts, sessions can be revoked globally, and all state is atomically saved to `data/users/<username>.json`.
- **100% Local Spotify Control**: Connect directly from your browser to Spotify using OAuth 2.0 PKCE (zero external servers) to see what’s playing and control Play/Pause/Next/Previous while you train.
- **Lyfta-Style Exercise Library**: 20+ built-in exercises with muscle-group thumbnails, search bar, category filters, live online search via `wger.de`, and full Create/Edit/Delete/Hide support.
- **Post-Workout Progress Photos**: Upload check-in photos after your session, stored locally in `data/uploads/` and displayed in your private Progress Gallery.
- **XP, Streaks & 14 Achievements**: Earn XP from workouts, habits, custom exercises, and check-in photos, with live progress bars across 14 achievements.
- **Goggins Mindset & Stickers**: Custom dark/neon sticker cards, quotes, **Speak Quote** (Web Speech API), clip search links, and an **Accountability Mirror** prompt.
- **JSON Backup**: Export your full profile, workouts, habits, and achievements as JSON anytime.

---

## Architecture

```mermaid
flowchart LR
    UI["Expo Web / Mobile App (TypeScript)"] -->|Bearer Token + JSON| API["Local Python Server (127.0.0.1:8787)"]
    API -->|Atomic Write| Disk["data/users/<username>.json"]
    API -->|Static Hosting| Dist["dist/ (Expo Web Export)"]
```

---

## Quick Start (Local Web App)

### 1. One-Command Local Server (Recommended for daily use)

```bash
npm install
npm run build:web
python server/server.py
```

Open **http://127.0.0.1:8787** in your browser. Your accounts, workouts, habits, and achievements are stored locally in `data/users/`.

### 2. Development Mode (Expo Web / Mobile)

```bash
# Terminal 1: Start local persistence API
python server/server.py --no-browser

# Terminal 2: Start Expo dev server
npm run web
```

---

## Running Tests & Typecheck

```bash
# Python backend & persistence tests
python -m unittest discover -s tests -v

# TypeScript check
npx tsc --noEmit
```

---

## License

Released under the [MIT License](LICENSE).
