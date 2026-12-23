import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from django.conf import settings
from rest_framework.authentication import BaseAuthentication, SessionAuthentication

from .db import get_db


def utcnow():
    return datetime.now(timezone.utc)


def hash_token(token):
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def issue_session(user_id):
    token = secrets.token_urlsafe(32)
    get_db().sessions.insert_one({
        "token_hash": hash_token(token),
        "user_id": user_id,
        "expires_at": utcnow() + timedelta(seconds=settings.SESSION_COOKIE_AGE),
    })
    return token


def revoke_session(request):
    token = request.COOKIES.get(settings.SESSION_COOKIE_NAME)
    if token:
        get_db().sessions.delete_one({"token_hash": hash_token(token)})


def set_session_cookie(response, token):
    response.set_cookie(
        settings.SESSION_COOKIE_NAME, token,
        max_age=settings.SESSION_COOKIE_AGE,
        httponly=True, secure=settings.SESSION_COOKIE_SECURE,
        samesite=settings.SESSION_COOKIE_SAMESITE, path="/",
    )


class MongoUser:
    is_authenticated = True
    is_anonymous = False

    def __init__(self, document):
        self.document = document
        self.id = str(document["_id"])
        self.pk = self.id
        self.role = document["role"]


class MongoSessionAuthentication(BaseAuthentication):
    """Use the opaque, HttpOnly cookie to look up a MongoDB session."""

    def authenticate(self, request):
        token = request.COOKIES.get(settings.SESSION_COOKIE_NAME)
        if not token:
            return None
        db = get_db()
        session = db.sessions.find_one({
            "token_hash": hash_token(token), "expires_at": {"$gt": utcnow()},
        })
        if not session:
            return None
        user = db.users.find_one({"_id": session["user_id"]})
        if not user:
            return None
        # Enforce Django's CSRF protection on authenticated unsafe requests.
        SessionAuthentication().enforce_csrf(request)
        return MongoUser(user), session

    def authenticate_header(self, request):
        return "Session"


def enforce_csrf(request):
    # Login/registration are public, but must still validate CSRF.
    SessionAuthentication().enforce_csrf(request)
