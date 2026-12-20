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
        ex_id = e["user"]["custom_exercises"][-1]["id"]
        self.assertEqual(e["user"]["custom_exercises"][-1]["title"], "Preacher Curl")
        self.assertTrue(any(a["id"] == "self_made" for a in e["newly_unlocked"]))

        # Edit & delete custom exercise
        st_u, u = self.req("PUT", f"/api/exercises/{ex_id}", {"sets_reps": "5x8"}, token=token)
        self.assertEqual(st_u, 200)
        self.assertEqual(u["user"]["custom_exercises"][-1]["sets_reps"], "5x8")
        st_d, d = self.req("DELETE", f"/api/exercises/{ex_id}", token=token)
        self.assertEqual(st_d, 200)
        self.assertFalse(any(x["id"] == ex_id for x in d["user"]["custom_exercises"]))

    def test_anti_breach_lockout_and_session_revocation(self):
        _, reg = self.req("POST", "/api/auth/register", {"username": "lockuser", "password": "goodpassword"})
        token = reg["token"]
        for i in range(4):
            st, _ = self.req("POST", "/api/auth/login", {"username": "lockuser", "password": "bad"})
            self.assertEqual(st, 401)
        st5, lock_body = self.req("POST", "/api/auth/login", {"username": "lockuser", "password": "bad"})
        self.assertEqual(st5, 423)
        self.assertGreater(lock_body["locked_seconds"], 0)
        # Even right password is blocked while locked
        st_right, _ = self.req("POST", "/api/auth/login", {"username": "lockuser", "password": "goodpassword"})
        self.assertEqual(st_right, 423)

        # Revoke all sessions
        st_rev, _ = self.req("POST", "/api/auth/logout-all", {}, token=token)
        self.assertEqual(st_rev, 200)
        st_after, _ = self.req("GET", "/api/me", token=token)
        self.assertEqual(st_after, 401)

    def test_photo_upload_and_delete(self):
        _, demo = self.req("POST", "/api/auth/demo", {})
        token = demo["token"]
        # 1x1 transparent PNG
        tiny_png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="
        st, res = self.req("POST", "/api/photos", {"image_b64": tiny_png, "caption": "Post pump"}, token=token)
        self.assertEqual(st, 201)
        pid = res["photo"]["id"]
        self.assertTrue(any(a["id"] == "photographer" for a in res["newly_unlocked"]))

        # Fetch uploaded image
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        try:
            c.request("GET", f"{res['photo']['url']}?token={token}")
            r = c.getresponse()
            self.assertEqual(r.status, 200)
            self.assertTrue(r.read().startswith(b"\x89PNG"))
        finally:
            c.close()

        st_del, del_res = self.req("DELETE", f"/api/photos/{pid}", token=token)
        self.assertEqual(st_del, 200)
        self.assertFalse(any(p["id"] == pid for p in del_res["user"]["photos"]))


if __name__ == "__main__":
    unittest.main()
