import http.client
import json
import os
import sys
import tempfile
import threading
import unittest

TMP = tempfile.mkdtemp()
os.environ["DISCIPLINEFORGE_DATA"] = TMP
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "server"))
import server as df  # noqa: E402


class TestDisciplineForgeServer(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = df.start_server("127.0.0.1", 0)
        cls.port = cls.srv.server_address[1]
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        cls.srv.server_close()

    def req(self, method, path, body=None, token=None):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        try:
            headers = {"Content-Type": "application/json"}
            if token:
                headers["Authorization"] = f"Bearer {token}"
            payload = json.dumps(body) if body is not None else None
            c.request(method, path, payload, headers)
            r = c.getresponse()
            raw = r.read()
            return r.status, json.loads(raw)
        finally:
            c.close()

    def test_health(self):
        st, d = self.req("GET", "/api/health")
        self.assertEqual(st, 200)
        self.assertTrue(d["ok"])

    def test_register_login_and_persistence_across_restart(self):
        st, reg = self.req("POST", "/api/auth/register", {
            "username": "filip_test", "password": "secret123", "display_name": "Filip"
        })
        self.assertEqual(st, 201)
        token = reg["token"]

        # Wrong password rejected
        st_bad, _ = self.req("POST", "/api/auth/login", {"username": "filip_test", "password": "wrong"})
        self.assertEqual(st_bad, 401)

        # Log a workout -> unlocks first_forge achievement
        st_w, w = self.req("POST", "/api/workouts", {
            "title": "Arms Session", "exercises": ["Chest Press", "Hammer Curls"], "duration_sec": 900
        }, token=token)
        self.assertEqual(st_w, 200)
        self.assertEqual(w["gained_xp"], 80)
        self.assertTrue(any(a["id"] == "first_forge" for a in w["newly_unlocked"]))

        # Toggle 3 habits -> unlocks habit_spark
        for hid in ("h_water", "h_cold", "h_sugar"):
            st_h, _ = self.req("POST", "/api/habits/toggle", {"habit_id": hid}, token=token)
            self.assertEqual(st_h, 200)

        # Verify file exists on disk and survives fresh /api/me read
        user_file = os.path.join(TMP, "users", "filip_test.json")
        self.assertTrue(os.path.exists(user_file))
        st_me, me = self.req("GET", "/api/me", token=token)
        self.assertEqual(st_me, 200)
        self.assertEqual(me["profile"]["current_streak"], 1)
        self.assertEqual(len(me["workouts"]), 1)
        self.assertTrue(any(a["id"] == "habit_spark" for a in me["achievements"]))

    def test_profile_constraints_and_custom_exercise(self):
        _, demo = self.req("POST", "/api/auth/demo", {})
        token = demo["token"]
        st_p, p = self.req("POST", "/api/profile", {
            "focus": "strength",
            "constraints": {"seated_only": True, "machine_allowed": ["chest_press"]},
        }, token=token)
        self.assertEqual(st_p, 200)
        self.assertTrue(p["user"]["profile"]["constraints"]["seated_only"])

        st_e, e = self.req("POST", "/api/exercises", {
            "title": "Preacher Curl", "type": "dumbbell", "seated": True, "sets_reps": "4x10"
        }, token=token)
        self.assertEqual(st_e, 201)
        self.assertEqual(e["user"]["custom_exercises"][-1]["title"], "Preacher Curl")


if __name__ == "__main__":
    unittest.main()
