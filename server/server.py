#!/usr/bin/env python3
"""DisciplineForge Local Persistence Server.

Standard-library Python HTTP server that provides:
1. File-backed user accounts, workouts, habits, XP/streaks, and achievements
   persisted atomically in `data/users/<username>.json`.
2. PBKDF2-HMAC-SHA256 password hashing and HMAC-SHA256 session tokens.
3. Static hosting for the exported Expo Web app (`dist/`), plus CORS for Expo dev.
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
MAX_BODY = 2 * 1024 * 1024
USER_RE = re.compile(r"^[a-zA-Z0-9_-]{3,24}$")
LOCK = threading.RLock()

ACHIEVEMENTS = [
    {"id": "first_forge", "title": "First Forge", "desc": "Complete your first workout.", "icon": "flame", "xp": 50},
    {"id": "iron_three", "title": "3-Day Streak", "desc": "Train 3 days in a row.", "icon": "zap", "xp": 100},
    {"id": "uncommon_seven", "title": "Uncommon 7", "desc": "Hit a 7-day workout streak.", "icon": "shield", "xp": 250},
    {"id": "ten_sessions", "title": "Callused Mind", "desc": "Complete 10 total workouts.", "icon": "award", "xp": 200},
    {"id": "habit_spark", "title": "Daily Discipline", "desc": "Check off 3 habits in a single day.", "icon": "check-circle", "xp": 75},
    {"id": "xp_500", "title": "Taking Souls", "desc": "Reach 500 total XP.", "icon": "trending-up", "xp": 100},
    {"id": "xp_1500", "title": "Stay Hard", "desc": "Reach 1,500 total XP.", "icon": "crown", "xp": 300},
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


def _ensure_dirs():
    os.makedirs(os.path.join(DATA_DIR, "users"), exist_ok=True)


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
        salt_hex, dk_hex = stored.split(":", 1)
    except ValueError:
        return False
    expected = _hash_password(password, salt_hex)
    return hmac.compare_digest(expected, stored)


def _make_token(username):
    exp = int(time.time()) + 30 * 86400
    payload = base64.urlsafe_b64encode(json.dumps({"u": username, "exp": exp}).encode("utf-8")).decode("ascii")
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
        return u if USER_RE.match(u) else None
    except Exception:
        return None


def _user_path(username):
    return os.path.join(DATA_DIR, "users", f"{username.lower()}.json")


def _load_user(username):
    p = _user_path(username)
    if not os.path.exists(p):
        return None
    with open(p, "r", encoding="utf-8") as fh:
        return json.load(fh)


def _save_user(user):
    _ensure_dirs()
    p = _user_path(user["username"])
    tmp = p + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(user, fh, indent=2)
    os.replace(tmp, p)


def _new_user(username, password_hash, display_name=None):
    return {
        "username": username.lower(),
        "password_hash": password_hash,
        "created_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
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
        },
        "habits": [dict(h, dates=list(h["dates"])) for h in DEFAULT_HABITS],
        "workouts": [],
        "custom_exercises": [],
        "achievements": [],
    }


def _evaluate_achievements(user):
    unlocked_ids = {a["id"] for a in user["achievements"]}
    newly = []
    p = user["profile"]
    today = _today()
    today_habits = sum(1 for h in user["habits"] if today in h.get("dates", []))

    checks = {
        "first_forge": len(user["workouts"]) >= 1,
        "iron_three": p.get("current_streak", 0) >= 3 or p.get("best_streak", 0) >= 3,
        "uncommon_seven": p.get("current_streak", 0) >= 7 or p.get("best_streak", 0) >= 7,
        "ten_sessions": len(user["workouts"]) >= 10,
        "habit_spark": today_habits >= 3,
        "xp_500": p.get("xp", 0) >= 500,
        "xp_1500": p.get("xp", 0) >= 1500,
    }
    now = datetime.datetime.now(datetime.timezone.utc).isoformat()
    for ach in ACHIEVEMENTS:
        if ach["id"] not in unlocked_ids and checks.get(ach["id"]):
            entry = {"id": ach["id"], "title": ach["title"], "unlocked_at": now}
            user["achievements"].append(entry)
            p["xp"] = p.get("xp", 0) + ach["xp"]
            newly.append(ach)
    return newly


def _public_user(user):
    xp = user["profile"].get("xp", 0)
    level = (xp // 250) + 1
    next_level_xp = level * 250
    return {
        "username": user["username"],
        "created_at": user.get("created_at"),
        "profile": dict(user["profile"], level=level, next_level_xp=next_level_xp),
        "habits": user["habits"],
        "workouts": user["workouts"],
        "custom_exercises": user.get("custom_exercises", []),
        "achievements": user["achievements"],
        "achievement_catalog": ACHIEVEMENTS,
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
        self.send_header("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")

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

    def _send_file(self, path):
        ctype, _ = mimetypes.guess_type(path)
        with open(path, "rb") as fh:
            data = fh.read()
        try:
            self.send_response(200)
            self._cors()
            self.send_header("Content-Type", ctype or "application/octet-stream")
            self.send_header("Content-Length", str(len(data)))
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

    def _auth_username(self):
        hdr = self.headers.get("Authorization") or ""
        if hdr.startswith("Bearer "):
            return _verify_token(hdr[7:].strip())
        return None

    def do_OPTIONS(self):
        try:
            self.send_response(204)
            self._cors()
            self.send_header("Content-Length", "0")
            self.end_headers()
        except OSError:
            pass

    def do_GET(self):
        path = urllib.parse.urlsplit(self.path).path
        if path == "/api/health":
            return self._send_json(200, {"ok": True, "app": "DisciplineForge", "version": "2.0.0"})

        if path.startswith("/api/"):
            uname = self._auth_username()
            if not uname:
                return self._send_json(401, {"error": "unauthorized"})
            with LOCK:
                user = _load_user(uname)
            if not user:
                return self._send_json(404, {"error": "user not found"})
            if path == "/api/me":
                return self._send_json(200, _public_user(user))
            if path == "/api/export":
                return self._send_json(200, _public_user(user))
            return self._send_json(404, {"error": "not found"})

        # Static Expo Web bundle (dist/)
        if os.path.isdir(DIST_DIR):
            rel = path.lstrip("/") or "index.html"
            candidate = os.path.normpath(os.path.join(DIST_DIR, rel))
            if candidate.startswith(os.path.normpath(DIST_DIR)) and os.path.isfile(candidate):
                return self._send_file(candidate)
            index_file = os.path.join(DIST_DIR, "index.html")
            if os.path.isfile(index_file):
                return self._send_file(index_file)
        return self._send_json(200, {"ok": True, "message": "DisciplineForge API running. Build web bundle with `npx expo export --platform web`."})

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
            return self._send_json(201, {"token": _make_token(username), "user": _public_user(user)})

        if path == "/api/auth/login":
            username = (data.get("username") or "").strip().lower()
            password = data.get("password") or ""
            with LOCK:
                user = _load_user(username)
            if not user or not _verify_password(password, user.get("password_hash", "")):
                return self._send_json(401, {"error": "invalid username or password"})
            return self._send_json(200, {"token": _make_token(username), "user": _public_user(user)})

        if path == "/api/auth/demo":
            username = "athlete"
            with LOCK:
                user = _load_user(username)
                if not user:
                    user = _new_user(username, _hash_password(secrets.token_hex(16)), "Local Athlete")
                    _save_user(user)
            return self._send_json(200, {"token": _make_token(username), "user": _public_user(user)})

        uname = self._auth_username()
        if not uname:
            return self._send_json(401, {"error": "unauthorized"})

        with LOCK:
            user = _load_user(uname)
            if not user:
                return self._send_json(404, {"error": "user not found"})

            if path == "/api/profile":
                p = user["profile"]
                if "display_name" in data:
                    p["display_name"] = str(data["display_name"]).strip()[:32] or p["display_name"]
                if "focus" in data:
                    p["focus"] = str(data["focus"]).strip()[:40] or p["focus"]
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
                    "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(),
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
                h = {"id": "h_" + secrets.token_hex(4), "title": title, "dates": []}
                user["habits"].append(h)
                _save_user(user)
                return self._send_json(201, {"user": _public_user(user)})

            if path == "/api/exercises":
                title = str(data.get("title") or "").strip()[:50]
                if not title:
                    return self._send_json(400, {"error": "exercise title required"})
                ex = {
                    "id": "ex_" + secrets.token_hex(4),
                    "title": title,
                    "type": data.get("type") if data.get("type") in ("machine", "dumbbell", "bodyweight", "cable") else "dumbbell",
                    "seated": bool(data.get("seated", True)),
                    "sets_reps": str(data.get("sets_reps") or "3x12")[:24],
                    "muscle": str(data.get("muscle") or "General")[:24],
                    "details": str(data.get("details") or "Controlled eccentric, full range of motion.")[:200],
                }
                user.setdefault("custom_exercises", []).append(ex)
                _save_user(user)
                return self._send_json(201, {"user": _public_user(user)})

        return self._send_json(404, {"error": "not found"})

    def do_DELETE(self):
        path = urllib.parse.urlsplit(self.path).path
        uname = self._auth_username()
        if not uname:
            return self._send_json(401, {"error": "unauthorized"})
        m = re.match(r"^/api/habits/([A-Za-z0-9_-]+)$", path)
        if m:
            hid = m.group(1)
            with LOCK:
                user = _load_user(uname)
                if not user:
                    return self._send_json(404, {"error": "user not found"})
                user["habits"] = [h for h in user["habits"] if h["id"] != hid]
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
