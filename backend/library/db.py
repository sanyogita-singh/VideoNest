from functools import lru_cache

from django.conf import settings
from pymongo import MongoClient, ASCENDING


@lru_cache(maxsize=1)
def get_client():
    # One thread-safe MongoClient per worker; PyMongo manages its connection pool.
    return MongoClient(settings.MONGODB_URI, serverSelectionTimeoutMS=5000, tz_aware=True)


def ensure_indexes(db):
    db.users.create_index("username", unique=True)
    db.users.create_index("email", unique=True)
    db.categories.create_index("slug", unique=True)
    db.videos.create_index("youtube_id", unique=True)
    db.videos.create_index([("category_id", ASCENDING)])
    db.sessions.create_index("token_hash", unique=True)
    db.sessions.create_index("expires_at", expireAfterSeconds=0)


@lru_cache(maxsize=1)
def get_db():
    database = get_client()[settings.MONGODB_DB]
    ensure_indexes(database)
    return database
