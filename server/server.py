#!/usr/bin/env python3
"""DisciplineForge Local Persistence Server.

Standard-library Python HTTP server providing:
1. File-backed user accounts, workouts, habits, XP/streaks, achievements,
   custom exercises, and post-workout progress photos in `data/`.
2. Anti-breach protection: PBKDF2-HMAC-SHA256 passwords, 5-attempt account
   lockout (15 min), security event log, and revocable HMAC-SHA256 tokens.
3. Static hosting for the exported Expo Web app (`dist/`), plus CORS.
"""
import argparse
import base64
import datetime
import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import threading
import time
import urllib.parse
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.environ.get("DISCIPLINEFORGE_DATA", os.path.join(ROOT, "data"))
DIST_DIR = os.path.join(ROOT, "dist")
MAX_BODY = 8 * 1024 * 1024  # 8 MiB to support local progress photo uploads
MAX_PHOTO_BYTES = 5 * 1024 * 1024
MAX_FAILED_ATTEMPTS = 5
LOCKOUT_SECONDS = 15 * 60
USER_RE = re.compile(r"^[a-zA-Z0-9_-]{3,24}$")
LOCK = threading.RLock()

ACHIEVEMENTS = [
    {"id": "first_forge", "title": "First Forge", "desc": "Complete your first workout.", "category": "Strength", "xp": 50, "target": 1},
    {"id": "five_sessions", "title": "Iron Habit", "desc": "Complete 5 total workouts.", "category": "Strength", "xp": 120, "target": 5},
    {"id": "ten_sessions", "title": "Callused Mind", "desc": "Complete 10 total workouts.", "category": "Strength", "xp": 200, "target": 10},
    {"id": "twentyfive_sessions", "title": "Who's Gonna Carry", "desc": "Complete 25 total workouts.", "category": "Strength", "xp": 500, "target": 25},
    {"id": "iron_three", "title": "3-Day Streak", "desc": "Train 3 days in a row.", "category": "Consistency", "xp": 100, "target": 3},
    {"id": "uncommon_seven", "title": "Uncommon 7", "desc": "Hit a 7-day workout streak.", "category": "Consistency", "xp": 250, "target": 7},
    {"id": "thirty_savage", "title": "30-Day Savage", "desc": "Hit a 30-day workout streak.", "category": "Consistency", "xp": 1000, "target": 30},
    {"id": "habit_spark", "title": "Daily Discipline", "desc": "Check off 3 habits in one day.", "category": "Discipline", "xp": 75, "target": 3},
    {"id": "habit_iron", "title": "Relentless Routine", "desc": "Log 14 total habit check-offs.", "category": "Discipline", "xp": 150, "target": 14},
    {"id": "self_made", "title": "Self-Made", "desc": "Add a custom exercise to your library.", "category": "Mindset", "xp": 50, "target": 1},
    {"id": "photographer", "title": "Proof of Work", "desc": "Upload a post-workout progress photo.", "category": "Mindset", "xp": 75, "target": 1},
    {"id": "xp_500", "title": "Taking Souls", "desc": "Reach 500 total XP.", "category": "XP", "xp": 100, "target": 500},
    {"id": "xp_1500", "title": "Stay Hard", "desc": "Reach 1,500 total XP.", "category": "XP", "xp": 300, "target": 1500},
    {"id": "xp_5000", "title": "Uncommon Amongst Uncommon", "desc": "Reach 5,000 total XP.", "category": "XP", "xp": 750, "target": 5000},
]

DEFAULT_HABITS = [
    {"id": "h_water", "title": "Drink 3L Water", "dates": []},
    {"id": "h_cold", "title": "Cold Shower / Wake Up Early", "dates": []},
    {"id": "h_sugar", "title": "Zero Junk / Clean Fuel", "dates": []},
    {"id": "h_sleep", "title": "7.5h+ Recovery Sleep", "dates": []},
]


def _today():
    return datetime.date.today().isoformat()


def _yesterday():
    return (datetime.date.today() - datetime.timedelta(days=1)).isoformat()


def _now_iso():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


def _ensure_dirs():
    os.makedirs(os.path.join(DATA_DIR, "users"), exist_ok=True)
    os.makedirs(os.path.join(DATA_DIR, "uploads"), exist_ok=True)


def _get_secret():
    _ensure_dirs()
    key_path = os.path.join(DATA_DIR, "secret.key")
    if os.path.exists(key_path):
        with open(key_path, "r", encoding="utf-8") as fh:
            s = fh.read().strip()
            if s:
                return s.encode("utf-8")
    s = secrets.token_hex(32)
    with open(key_path, "w", encoding="utf-8") as fh:
        fh.write(s)
    return s.encode("utf-8")


def _hash_password(password, salt_hex=None):
    salt = bytes.fromhex(salt_hex) if salt_hex else secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
    return salt.hex() + ":" + dk.hex()


def _verify_password(password, stored):
    try:
        salt_hex, _ = stored.split(":", 1)
    except ValueError:
        return False
    return hmac.compare_digest(_hash_password(password, salt_hex), stored)


def _make_token(username, token_version=1):
    exp = int(time.time()) + 30 * 86400
    payload = base64.urlsafe_b64encode(
        json.dumps({"u": username, "exp": exp, "tv": token_version}).encode("utf-8")
    ).decode("ascii")
    sig = hmac.new(_get_secret(), payload.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{payload}.{sig}"


def _verify_token(token):
    if not token or "." not in token:
        return None
    payload, sig = token.rsplit(".", 1)
    expected = hmac.new(_get_secret(), payload.encode("ascii"), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):
        return None
    try:
        data = json.loads(base64.urlsafe_b64decode(payload.encode("ascii")).decode("utf-8"))
        if data.get("exp", 0) < time.time():
            return None
        u = data.get("u", "")
        if not USER_RE.match(u):
            return None
        return u, int(data.get("tv", 1))
    except Exception:
        return None


def _user_path(username):
    return os.path.join(DATA_DIR, "users", f"{username.lower()}.json")


def _load_user(username):
    p = _user_path(username)
    if not os.path.exists(p):
        return None
    with open(p, "r", encoding="utf-8") as fh:
        u = json.load(fh)
    # Backfill defaults for older user files
    u.setdefault("token_version", 1)
    u.setdefault("security", {"failed_attempts": 0, "locked_until": 0, "last_login": None, "events": []})
    u.setdefault("photos", [])
    u.setdefault("custom_exercises", [])
    u["profile"].setdefault("hidden_exercises", [])
    u["profile"].setdefault("spotify_client_id", "")
    return u


def _save_user(user):
    _ensure_dirs()
    p = _user_path(user["username"])
    tmp = p + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(user, fh, indent=2)
    os.replace(tmp, p)


def _record_security_event(user, kind, detail=""):
    sec = user.setdefault("security", {"failed_attempts": 0, "locked_until": 0, "last_login": None, "events": []})
    sec["events"].insert(0, {"type": kind, "detail": detail, "at": _now_iso()})
    sec["events"] = sec["events"][:20]


def _new_user(username, password_hash, display_name=None):
    return {
        "username": username.lower(),
        "password_hash": password_hash,
        "token_version": 1,
        "created_at": _now_iso(),
        "security": {
            "failed_attempts": 0,
            "locked_until": 0,
            "last_login": _now_iso(),
            "events": [{"type": "account_created", "detail": "Local profile initialized", "at": _now_iso()}],
        },
        "profile": {
            "display_name": (display_name or username).strip()[:32] or username,
            "focus": "arms_hypertrophy",
            "constraints": {
                "seated_only": False,
                "machine_allowed": ["chest_press", "lat_pulldown", "cable_curl", "tricep_pushdown", "leg_press"],
            },
            "daily_reminder_time": 18,
            "xp": 0,
            "current_streak": 0,
            "best_streak": 0,
            "last_workout_date": None,
            "hidden_exercises": [],
            "spotify_client_id": "",
        },
        "habits": [dict(h, dates=list(h["dates"])) for h in DEFAULT_HABITS],
        "workouts": [],
        "custom_exercises": [],
        "photos": [],
        "achievements": [],
    }


def _progress_map(user):
    p = user["profile"]
    today = _today()
    today_habits = sum(1 for h in user["habits"] if today in h.get("dates", []))
    total_habits = sum(len(h.get("dates", [])) for h in user["habits"])
    best_streak = max(p.get("current_streak", 0), p.get("best_streak", 0))
    w_count = len(user["workouts"])
    xp = p.get("xp", 0)
    return {
        "first_forge": w_count,
        "five_sessions": w_count,
        "ten_sessions": w_count,
        "twentyfive_sessions": w_count,
        "iron_three": best_streak,
        "uncommon_seven": best_streak,
        "thirty_savage": best_streak,
        "habit_spark": today_habits,
        "habit_iron": total_habits,
        "self_made": len(user.get("custom_exercises", [])),
        "photographer": len(user.get("photos", [])),
        "xp_500": xp,
        "xp_1500": xp,
        "xp_5000": xp,
    }


def _evaluate_achievements(user):
    unlocked_ids = {a["id"] for a in user["achievements"]}
    newly = []
    p = user["profile"]
    # Iterate twice so XP from one achievement can unlock an XP-tier achievement
    for _ in range(2):
        prog = _progress_map(user)
        now = _now_iso()
        for ach in ACHIEVEMENTS:
            if ach["id"] not in unlocked_ids and prog.get(ach["id"], 0) >= ach["target"]:
                user["achievements"].append({"id": ach["id"], "title": ach["title"], "unlocked_at": now})
                unlocked_ids.add(ach["id"])
                p["xp"] = p.get("xp", 0) + ach["xp"]
                newly.append(ach)
    return newly


def _public_user(user):
    xp = user["profile"].get("xp", 0)
    level = (xp // 250) + 1
    next_level_xp = level * 250
    prog = _progress_map(user)
    sec = user.get("security", {})
    return {
        "username": user["username"],
        "created_at": user.get("created_at"),
        "profile": dict(user["profile"], level=level, next_level_xp=next_level_xp),
        "security": {
            "last_login": sec.get("last_login"),
            "failed_attempts": sec.get("failed_attempts", 0),
            "max_attempts": MAX_FAILED_ATTEMPTS,
            "events": sec.get("events", [])[:8],
        },
        "habits": user["habits"],
        "workouts": user["workouts"],
        "custom_exercises": user.get("custom_exercises", []),
        "photos": user.get("photos", []),
        "achievements": user["achievements"],
        "achievement_catalog": [dict(a, progress=min(a["target"], prog.get(a["id"], 0))) for a in ACHIEVEMENTS],
    }


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):
        pass

    def handle_one_request(self):
        try:
            super().handle_one_request()
        except (BrokenPipeError, ConnectionResetError, OSError):
            self.close_connection = True

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")

    def _send_json(self, code, payload):
        body = json.dumps(payload).encode("utf-8")
        try:
            self.send_response(code)
            self._cors()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError, OSError):
            pass

    def _send_file(self, path, cache_control=None):
        ctype, _ = mimetypes.guess_type(path)
        with open(path, "rb") as fh:
            data = fh.read()
        try:
            self.send_response(200)
            self._cors()
            self.send_header("Content-Type", ctype or "application/octet-stream")
            self.send_header("Content-Length", str(len(data)))
            if cache_control:
                self.send_header("Cache-Control", cache_control)
            self.end_headers()
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError, OSError):
            pass

    def _read_json(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n < 0 or n > MAX_BODY:
            raise ValueError("request body too large")
        raw = self.rfile.read(n) if n > 0 else b"{}"
        return json.loads(raw.decode("utf-8"))

    def _auth_user(self, query_token=None):
        hdr = self.headers.get("Authorization") or ""
        tok = hdr[7:].strip() if hdr.startswith("Bearer ") else (query_token or "")
        parsed = _verify_token(tok)
        if not parsed:
            return None
        uname, tv = parsed
        with LOCK:
            user = _load_user(uname)
        if not user or user.get("token_version", 1) != tv:
            return None
        return uname

    def do_OPTIONS(self):
        try:
            self.send_response(204)
            self._cors()
            self.send_header("Content-Length", "0")
            self.end_headers()
        except OSError:
            pass

    def do_GET(self):
        u = urllib.parse.urlsplit(self.path)
        path = u.path
        qs = urllib.parse.parse_qs(u.query)
        if path == "/api/health":
            return self._send_json(200, {"ok": True, "app": "DisciplineForge", "version": "2.1.0"})

        m_up = re.match(r"^/api/uploads/([a-zA-Z0-9_-]+)/([a-zA-Z0-9_.-]+)$", path)
        if m_up:
            qtok = qs.get("token", [None])[0]
            uname = self._auth_user(query_token=qtok)
            if not uname or uname != m_up.group(1):
                return self._send_json(401, {"error": "unauthorized"})
            base = os.path.normpath(os.path.join(DATA_DIR, "uploads", uname))
            fpath = os.path.normpath(os.path.join(base, m_up.group(2)))
            if not fpath.startswith(base) or not os.path.isfile(fpath):
                return self._send_json(404, {"error": "not found"})
            return self._send_file(fpath, cache_control="private, max-age=86400")

        if path.startswith("/api/"):
            uname = self._auth_user()
            if not uname:
                return self._send_json(401, {"error": "unauthorized"})
            with LOCK:
                user = _load_user(uname)
            if not user:
                return self._send_json(404, {"error": "user not found"})
            if path in ("/api/me", "/api/export"):
                return self._send_json(200, _public_user(user))
            return self._send_json(404, {"error": "not found"})

        if os.path.isdir(DIST_DIR):
            rel = path.lstrip("/") or "index.html"
            candidate = os.path.normpath(os.path.join(DIST_DIR, rel))
            if candidate.startswith(os.path.normpath(DIST_DIR)) and os.path.isfile(candidate):
                return self._send_file(candidate)
            index_file = os.path.join(DIST_DIR, "index.html")
            if os.path.isfile(index_file):
                return self._send_file(index_file)
        return self._send_json(200, {"ok": True, "message": "DisciplineForge API running."})

    def do_POST(self):
        path = urllib.parse.urlsplit(self.path).path
        try:
            data = self._read_json()
        except ValueError as e:
            return self._send_json(400, {"error": str(e)})
        except Exception:
            return self._send_json(400, {"error": "invalid json"})

        if path == "/api/auth/register":
            username = (data.get("username") or "").strip().lower()
            password = data.get("password") or ""
            if not USER_RE.match(username):
                return self._send_json(400, {"error": "username must be 3-24 chars (letters, numbers, _ or -)"})
            if len(password) < 4:
                return self._send_json(400, {"error": "password must be at least 4 characters"})
            with LOCK:
                if _load_user(username):
                    return self._send_json(409, {"error": "username already exists"})
                user = _new_user(username, _hash_password(password), data.get("display_name"))
                _save_user(user)
            return self._send_json(201, {"token": _make_token(username, 1), "user": _public_user(user)})

        if path == "/api/auth/login":
            username = (data.get("username") or "").strip().lower()
            password = data.get("password") or ""
            with LOCK:
                user = _load_user(username)
                if not user:
                    return self._send_json(401, {"error": "invalid username or password"})
                sec = user.setdefault("security", {"failed_attempts": 0, "locked_until": 0, "events": []})
                now = time.time()
                if sec.get("locked_until", 0) > now:
                    rem = int(sec["locked_until"] - now)
                    return self._send_json(423, {
                        "error": f"Account locked due to failed attempts. Try again in {max(1, rem // 60)}m ({rem}s).",
                        "locked_seconds": rem,
                    })
                if not _verify_password(password, user.get("password_hash", "")):
                    sec["failed_attempts"] = sec.get("failed_attempts", 0) + 1
                    _record_security_event(user, "failed_login", f"Attempt {sec['failed_attempts']}/{MAX_FAILED_ATTEMPTS}")
                    if sec["failed_attempts"] >= MAX_FAILED_ATTEMPTS:
                        sec["locked_until"] = now + LOCKOUT_SECONDS
                        _record_security_event(user, "account_locked", f"Locked for {LOCKOUT_SECONDS // 60}m")
                        _save_user(user)
                        return self._send_json(423, {
                            "error": f"Too many failed attempts. Account locked for {LOCKOUT_SECONDS // 60} minutes.",
                            "locked_seconds": LOCKOUT_SECONDS,
                        })
                    _save_user(user)
                    rem_tries = MAX_FAILED_ATTEMPTS - sec["failed_attempts"]
                    return self._send_json(401, {"error": f"Invalid credentials ({rem_tries} attempts left before lockout)"})
                sec["failed_attempts"] = 0
                sec["locked_until"] = 0
                sec["last_login"] = _now_iso()
                _record_security_event(user, "login_success", "Signed in")
                _save_user(user)
            return self._send_json(200, {"token": _make_token(username, user["token_version"]), "user": _public_user(user)})

        if path == "/api/auth/demo":
            username = "athlete"
            with LOCK:
                user = _load_user(username)
                if not user:
                    user = _new_user(username, _hash_password(secrets.token_hex(16)), "Local Athlete")
                    _save_user(user)
                tv = user.get("token_version", 1)
            return self._send_json(200, {"token": _make_token(username, tv), "user": _public_user(user)})

        uname = self._auth_user()
        if not uname:
            return self._send_json(401, {"error": "unauthorized"})

        with LOCK:
            user = _load_user(uname)
            if not user:
                return self._send_json(404, {"error": "user not found"})

            if path == "/api/auth/logout-all":
                user["token_version"] = user.get("token_version", 1) + 1
                _record_security_event(user, "sessions_revoked", "All active tokens invalidated")
                _save_user(user)
                return self._send_json(200, {"ok": True})

            if path == "/api/profile":
                p = user["profile"]
                if "display_name" in data:
                    p["display_name"] = str(data["display_name"]).strip()[:32] or p["display_name"]
                if "focus" in data:
                    p["focus"] = str(data["focus"]).strip()[:40] or p["focus"]
                if "spotify_client_id" in data:
                    p["spotify_client_id"] = str(data["spotify_client_id"]).strip()[:64]
                if "hidden_exercises" in data and isinstance(data["hidden_exercises"], list):
                    p["hidden_exercises"] = [str(x)[:40] for x in data["hidden_exercises"]]
                if "constraints" in data and isinstance(data["constraints"], dict):
                    c = data["constraints"]
                    if "seated_only" in c:
                        p["constraints"]["seated_only"] = bool(c["seated_only"])
                    if "machine_allowed" in c and isinstance(c["machine_allowed"], list):
                        p["constraints"]["machine_allowed"] = [str(x) for x in c["machine_allowed"]]
                if "daily_reminder_time" in data:
                    p["daily_reminder_time"] = max(0, min(23, int(data["daily_reminder_time"])))
                _save_user(user)
                return self._send_json(200, {"user": _public_user(user)})

            if path == "/api/workouts":
                exercises = data.get("exercises") or []
                duration_sec = max(0, int(data.get("duration_sec") or 0))
                notes = str(data.get("notes") or "")[:300]
                title = str(data.get("title") or "Forge Session")[:60]
                today = _today()
                p = user["profile"]
                last = p.get("last_workout_date")
                if last == today:
                    pass
                elif last == _yesterday():
                    p["current_streak"] = p.get("current_streak", 0) + 1
                else:
                    p["current_streak"] = 1
                p["best_streak"] = max(p.get("best_streak", 0), p["current_streak"])
                p["last_workout_date"] = today

                gained_xp = 50 + 15 * len(exercises)
                p["xp"] = p.get("xp", 0) + gained_xp
                entry = {
                    "id": "w_" + secrets.token_hex(6),
                    "date": today,
                    "timestamp": _now_iso(),
                    "title": title,
                    "exercises": exercises,
                    "duration_sec": duration_sec,
                    "notes": notes,
                    "xp": gained_xp,
                }
                user["workouts"].insert(0, entry)
                newly = _evaluate_achievements(user)
                _save_user(user)
                return self._send_json(200, {"user": _public_user(user), "gained_xp": gained_xp, "newly_unlocked": newly})

            if path == "/api/habits/toggle":
                hid = data.get("habit_id")
                day = data.get("date") or _today()
                h = next((x for x in user["habits"] if x["id"] == hid), None)
                if not h:
                    return self._send_json(404, {"error": "habit not found"})
                dates = h.setdefault("dates", [])
                if day in dates:
                    dates.remove(day)
                    user["profile"]["xp"] = max(0, user["profile"].get("xp", 0) - 10)
                else:
                    dates.append(day)
                    user["profile"]["xp"] = user["profile"].get("xp", 0) + 10
                newly = _evaluate_achievements(user)
                _save_user(user)
                return self._send_json(200, {"user": _public_user(user), "newly_unlocked": newly})

            if path == "/api/habits":
                title = str(data.get("title") or "").strip()[:60]
                if not title:
                    return self._send_json(400, {"error": "habit title required"})
                user["habits"].append({"id": "h_" + secrets.token_hex(4), "title": title, "dates": []})
                _save_user(user)
                return self._send_json(201, {"user": _public_user(user)})

            if path == "/api/exercises":
                title = str(data.get("title") or "").strip()[:60]
                if not title:
                    return self._send_json(400, {"error": "exercise title required"})
                ex = {
                    "id": "ex_" + secrets.token_hex(4),
                    "title": title,
                    "type": data.get("type") if data.get("type") in ("machine", "dumbbell", "bodyweight", "cable", "barbell") else "dumbbell",
                    "seated": bool(data.get("seated", True)),
                    "sets_reps": str(data.get("sets_reps") or "3 x 12")[:24],
                    "muscle": str(data.get("muscle") or "General")[:32],
                    "details": str(data.get("details") or "Controlled eccentric, full range of motion.")[:240],
                    "image_url": str(data.get("image_url") or "")[:300],
                }
                user.setdefault("custom_exercises", []).append(ex)
                newly = _evaluate_achievements(user)
                _save_user(user)
                return self._send_json(201, {"user": _public_user(user), "newly_unlocked": newly})

            if path == "/api/photos":
                raw_b64 = str(data.get("image_b64") or "")
                m = re.match(r"^data:image/(png|jpeg|jpg|webp);base64,(.+)$", raw_b64, re.S)
                if not m:
                    return self._send_json(400, {"error": "invalid image format (PNG, JPG, or WEBP data URL required)"})
                ext = "jpg" if m.group(1) in ("jpeg", "jpg") else m.group(1)
                try:
                    img_bytes = base64.b64decode(m.group(2), validate=True)
                except Exception:
                    return self._send_json(400, {"error": "corrupt base64 image"})
                if len(img_bytes) > MAX_PHOTO_BYTES:
                    return self._send_json(400, {"error": "photo exceeds 5 MiB limit"})
                pid = "ph_" + secrets.token_hex(6)
                udir = os.path.join(DATA_DIR, "uploads", uname)
                os.makedirs(udir, exist_ok=True)
                fname = f"{pid}.{ext}"
                with open(os.path.join(udir, fname), "wb") as fh:
                    fh.write(img_bytes)
                entry = {
                    "id": pid,
                    "filename": fname,
                    "url": f"/api/uploads/{uname}/{fname}",
                    "caption": str(data.get("caption") or "Post-Workout Check-in")[:140],
                    "date": _today(),
                    "created_at": _now_iso(),
                }
                user.setdefault("photos", []).insert(0, entry)
                newly = _evaluate_achievements(user)
                _save_user(user)
                return self._send_json(201, {"user": _public_user(user), "photo": entry, "newly_unlocked": newly})

        return self._send_json(404, {"error": "not found"})

    def do_PUT(self):
        path = urllib.parse.urlsplit(self.path).path
        uname = self._auth_user()
        if not uname:
            return self._send_json(401, {"error": "unauthorized"})
        try:
            data = self._read_json()
        except Exception:
            return self._send_json(400, {"error": "invalid json"})
        m = re.match(r"^/api/exercises/([A-Za-z0-9_-]+)$", path)
        if m:
            ex_id = m.group(1)
            with LOCK:
                user = _load_user(uname)
                if not user:
                    return self._send_json(404, {"error": "user not found"})
                ex = next((x for x in user.get("custom_exercises", []) if x["id"] == ex_id), None)
                if not ex:
                    return self._send_json(404, {"error": "custom exercise not found"})
                for field in ("title", "sets_reps", "muscle", "details", "image_url"):
                    if field in data:
                        ex[field] = str(data[field]).strip()[:240]
                if "type" in data and data["type"] in ("machine", "dumbbell", "bodyweight", "cable", "barbell"):
                    ex["type"] = data["type"]
                if "seated" in data:
                    ex["seated"] = bool(data["seated"])
                _save_user(user)
                return self._send_json(200, {"user": _public_user(user)})
        return self._send_json(404, {"error": "not found"})

    def do_DELETE(self):
        path = urllib.parse.urlsplit(self.path).path
        uname = self._auth_user()
        if not uname:
            return self._send_json(401, {"error": "unauthorized"})

        m_hab = re.match(r"^/api/habits/([A-Za-z0-9_-]+)$", path)
        if m_hab:
            with LOCK:
                user = _load_user(uname)
                if not user:
                    return self._send_json(404, {"error": "user not found"})
                user["habits"] = [h for h in user["habits"] if h["id"] != m_hab.group(1)]
                _save_user(user)
                return self._send_json(200, {"user": _public_user(user)})

        m_ex = re.match(r"^/api/exercises/([A-Za-z0-9_-]+)$", path)
        if m_ex:
            with LOCK:
                user = _load_user(uname)
                if not user:
                    return self._send_json(404, {"error": "user not found"})
                user["custom_exercises"] = [x for x in user.get("custom_exercises", []) if x["id"] != m_ex.group(1)]
                _save_user(user)
                return self._send_json(200, {"user": _public_user(user)})

        m_ph = re.match(r"^/api/photos/([A-Za-z0-9_-]+)$", path)
        if m_ph:
            with LOCK:
                user = _load_user(uname)
                if not user:
                    return self._send_json(404, {"error": "user not found"})
                ph = next((x for x in user.get("photos", []) if x["id"] == m_ph.group(1)), None)
                if ph:
                    fp = os.path.join(DATA_DIR, "uploads", uname, ph["filename"])
                    if os.path.exists(fp):
                        try:
                            os.remove(fp)
                        except OSError:
                            pass
                    user["photos"] = [x for x in user["photos"] if x["id"] != m_ph.group(1)]
                    _save_user(user)
                return self._send_json(200, {"user": _public_user(user)})

        return self._send_json(404, {"error": "not found"})


def start_server(host="127.0.0.1", port=8787):
    _ensure_dirs()
    srv = ThreadingHTTPServer((host, port), Handler)
    srv.daemon_threads = True
    return srv


def main():
    ap = argparse.ArgumentParser(description="DisciplineForge Local Persistence Server")
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=8787)
    ap.add_argument("--no-browser", action="store_true")
    args = ap.parse_args()
    srv = start_server(args.host, args.port)
    url = f"http://{args.host}:{srv.server_address[1]}"
    print(f"DisciplineForge running at {url}")
    print(f"Data directory: {DATA_DIR}")
    if not args.no_browser and os.path.isdir(DIST_DIR):
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        srv.server_close()


if __name__ == "__main__":
    main()
