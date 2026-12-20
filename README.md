# DisciplineForge

A local-first workout, daily discipline, and mindset tracker built with **Expo (React Native + TypeScript)** and a **zero-dependency Python persistence server** that saves your progress to local JSON files across restarts.

![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?logo=typescript&logoColor=white)
![Expo](https://img.shields.io/badge/Expo-54-black?logo=expo&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.10%2B-green?logo=python&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-green)

---

## Features

- **Local Accounts & Persistence**: Register, sign in, or use the 1-click **Local Athlete** profile. Passwords use salted PBKDF2-HMAC-SHA256, sessions use HMAC-SHA256 tokens, and all state is atomically saved to `data/users/<username>.json` so your progress survives every restart.
- **Constraint-Aware Forge Tab**: Smart workout filtering (`Seated-Only Mode`, `Allowed Machines`, and `Primary Focus`), live session timer, exercise check-offs, session notes, and custom exercise creation.
- **Daily Discipline Habits**: Track daily habits with `+10 XP` per check, custom habit creation, and persistent completion history.
- **XP, Streaks & Achievements**: Earn XP from workouts and habits, level up, maintain daily streaks, and unlock 7 achievement badges (*First Forge*, *3-Day Streak*, *Uncommon 7*, *Callused Mind*, *Daily Discipline*, *Taking Souls*, *Stay Hard*).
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
