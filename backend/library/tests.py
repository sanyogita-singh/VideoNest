"""API integration tests. Use mongomock by default or an isolated real MongoDB database."""
import os
from uuid import uuid4
from datetime import timedelta
from importlib import import_module
from unittest import SkipTest
from unittest.mock import patch

try:
    mongomock = import_module("mongomock")
except ImportError:
    mongomock = None

from django.contrib.auth.hashers import check_password, make_password
from django.core.cache import cache
from django.core.management import call_command
from django.test import SimpleTestCase, override_settings
from pymongo import MongoClient
from rest_framework.test import APIClient

from .authentication import utcnow
from .db import get_db


@override_settings(ALLOWED_HOSTS=["testserver"], SECURE_SSL_REDIRECT=False, SESSION_COOKIE_SECURE=False, CSRF_COOKIE_SECURE=False)
class VideoNestTests(SimpleTestCase):
    def setUp(self):
        uri = os.getenv("VIDEONEST_TEST_MONGODB_URI")
        self.mongo = MongoClient(uri, tz_aware=True, serverSelectionTimeoutMS=5000) if uri else mongomock.MongoClient(tz_aware=True)
        self.database_name = "videonest_test_" + uuid4().hex
        self.settings_override = override_settings(MONGODB_DB=self.database_name)
        self.settings_override.enable()
        self.client_patch = patch("library.db.get_client", return_value=self.mongo)
        self.client_patch.start()
        get_db.cache_clear()
        cache.clear()
        self.db = get_db()
        call_command("seed_demo", verbosity=0)
        self.client = APIClient(enforce_csrf_checks=True)
        self.password = "An-Original!Test123"
        self.db.users.insert_one({"username": "admin", "email": "admin@example.test", "name": "Admin Test",
                                  "password_hash": make_password(self.password), "role": "admin", "saved_video_ids": [], "created_at": utcnow()})

    def tearDown(self):
        get_db.cache_clear()
        self.mongo.drop_database(self.database_name)
        self.mongo.close()
        self.client_patch.stop()
        self.settings_override.disable()

    def csrf_headers(self, client=None):
        client = client or self.client
        if "csrftoken" not in client.cookies:
            self.assertEqual(client.get("/api/auth/csrf/").status_code, 200)
        return {"HTTP_X_CSRFTOKEN": client.cookies["csrftoken"].value}

    def register(self, client=None, username="student"):
        client = client or self.client
        return client.post("/api/auth/register/", {"name": "Test Student", "username": username, "email": username + "@example.test", "password": self.password, "role": "admin"}, format="json", **self.csrf_headers(client))

    def login(self, username="student", client=None):
        client = client or self.client
        return client.post("/api/auth/login/", {"username": username, "password": self.password}, format="json", **self.csrf_headers(client))

    def video_payload(self):
        category = self.db.categories.find_one()
        return {"title": "API test lesson", "description": "A test of valid course input", "category_id": str(category["_id"]),
                "youtube_url": "https://youtu.be/-fW2X7fh7Yg", "creator": "Test", "level": "Beginner"}

    def test_health_and_public_listing(self):
        self.assertEqual(self.client.get("/api/health/").status_code, 200)
        response = self.client.get("/api/videos/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["count"], 7)
        self.assertEqual(len(self.client.get("/api/categories/").json()), 5)

    def test_search_filter_page_and_details(self):
        response = self.client.get("/api/videos/?q=Python")
        self.assertGreater(response.json()["count"], 0)
        video = response.json()["results"][0]
        filtered = self.client.get("/api/videos/", {"category": video["category_id"], "page_size": 1})
        self.assertEqual(len(filtered.json()["results"]), 1)
        self.assertEqual(self.client.get("/api/videos/" + video["id"] + "/").status_code, 200)
        self.assertEqual(self.client.get("/api/videos/not-an-id/").status_code, 404)

    def test_registration_hashing_and_role(self):
        response = self.register()
        self.assertEqual(response.status_code, 201, response.content)
        self.assertEqual(response.json()["user"]["role"], "student")
        self.assertNotIn("password", response.json()["user"])
        record = self.db.users.find_one({"username": "student"})
        self.assertNotIn("password", record)
        self.assertNotEqual(record["password_hash"], self.password)
        self.assertTrue(check_password(self.password, record["password_hash"]))
        self.assertEqual(self.register().status_code, 409)

    def test_login_requires_csrf_and_valid_password(self):
        no_csrf = self.client.post("/api/auth/login/", {"username": "admin", "password": self.password}, format="json")
        self.assertEqual(no_csrf.status_code, 403)
        invalid = self.client.post("/api/auth/login/", {"username": "admin", "password": "incorrect"}, format="json", **self.csrf_headers())
        self.assertEqual(invalid.status_code, 401)

    def test_cookie_login_and_logout(self):
        self.assertEqual(self.login("admin").status_code, 200)
        self.assertTrue(self.client.cookies["vn_session"]["httponly"])
        self.assertEqual(self.client.get("/api/auth/me/").json()["user"]["role"], "admin")
        self.assertEqual(self.db.sessions.count_documents({}), 1)
        response = self.client.post("/api/auth/logout/", {}, format="json", **self.csrf_headers())
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(self.client.get("/api/auth/me/").json()["user"])
        self.assertEqual(self.db.sessions.count_documents({}), 0)

    def test_session_expiry(self):
        self.assertEqual(self.login("admin").status_code, 200)
        self.db.sessions.update_many({}, {"$set": {"expires_at": utcnow() - timedelta(seconds=60)}})
        self.assertIsNone(self.client.get("/api/auth/me/").json()["user"])
        self.assertEqual(self.client.get("/api/admin/stats/").status_code, 401)

    def test_student_cannot_manage_admin_content(self):
        self.assertEqual(self.client.post("/api/videos/", self.video_payload(), format="json").status_code, 401)
        self.assertEqual(self.register().status_code, 201)
        self.assertEqual(self.login().status_code, 200)
        self.assertEqual(self.client.get("/api/admin/stats/").status_code, 403)
        self.assertEqual(self.client.post("/api/videos/", self.video_payload(), format="json", **self.csrf_headers()).status_code, 403)
        self.assertEqual(self.client.post("/api/categories/", {"name": "Secret subject"}, format="json", **self.csrf_headers()).status_code, 403)

    def test_admin_category_crud(self):
        self.assertEqual(self.login("admin").status_code, 200)
        headers = self.csrf_headers()
        response = self.client.post("/api/categories/", {"name": "Testing", "description": "Testing lessons"}, format="json", **headers)
        self.assertEqual(response.status_code, 201, response.content)
        category_id = response.json()["id"]
        self.assertEqual(self.client.post("/api/categories/", {"name": "Testing"}, format="json", **headers).status_code, 409)
        self.assertEqual(self.client.put("/api/categories/" + category_id + "/", {"name": "Quality Assurance"}, format="json", **headers).status_code, 200)
        self.assertEqual(self.client.delete("/api/categories/" + category_id + "/", **headers).status_code, 204)
        occupied = self.db.videos.find_one()["category_id"]
        self.assertEqual(self.client.delete("/api/categories/" + str(occupied) + "/", **headers).status_code, 409)

    def test_admin_video_crud_and_invalid_links(self):
        self.assertEqual(self.login("admin").status_code, 200)
        payload = self.video_payload()
        headers = self.csrf_headers()
        bad = self.client.post("/api/videos/", {**payload, "youtube_url": "https://example.com/watch?v=-fW2X7fh7Yg"}, format="json", **headers)
        self.assertEqual(bad.status_code, 400)
        self.assertEqual(self.client.post("/api/videos/", payload, format="json").status_code, 403)
        created = self.client.post("/api/videos/", payload, format="json", **headers)
        self.assertEqual(created.status_code, 201, created.content)
        self.assertEqual(self.client.post("/api/videos/", payload, format="json", **headers).status_code, 409)
        video_id = created.json()["id"]
        edited = self.client.put("/api/videos/" + video_id + "/", {**payload, "title": "Updated"}, format="json", **headers)
        self.assertEqual(edited.status_code, 200)
        self.assertEqual(edited.json()["title"], "Updated")
        self.assertEqual(self.client.delete("/api/videos/" + video_id + "/", **headers).status_code, 204)
        self.assertEqual(self.client.get("/api/videos/" + video_id + "/").status_code, 404)

    def test_watchlist_is_private_and_idempotent(self):
        video_id = str(self.db.videos.find_one()["_id"])
        self.assertEqual(self.client.get("/api/watchlist/").status_code, 401)
        self.register()
        self.login()
        headers = self.csrf_headers()
        for _ in range(2):
            self.assertEqual(self.client.put("/api/watchlist/" + video_id + "/", {}, format="json", **headers).status_code, 200)
        self.assertEqual(len(self.client.get("/api/watchlist/").json()), 1)
        second = APIClient(enforce_csrf_checks=True)
        self.register(second, "other")
        self.login("other", second)
        self.assertEqual(second.get("/api/watchlist/").json(), [])
        self.assertEqual(self.client.delete("/api/watchlist/" + video_id + "/", **headers).status_code, 200)
        self.assertEqual(self.client.get("/api/watchlist/").json(), [])

    def test_legacy_password_endpoints_removed(self):
        self.assertEqual(self.client.get("/api/get-users/").status_code, 404)
        self.assertEqual(self.client.get("/api/get-admin/").status_code, 404)

    def test_admin_stats(self):
        self.assertEqual(self.login("admin").status_code, 200)
        response = self.client.get("/api/admin/stats/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"videos": 7, "categories": 5, "students": 0})
