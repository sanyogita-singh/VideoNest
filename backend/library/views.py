import logging
import re
from bson import ObjectId
from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.http import FileResponse, HttpResponse, JsonResponse
from django.middleware.csrf import get_token, rotate_token
from django.utils.text import slugify
from pymongo.errors import DuplicateKeyError, PyMongoError
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import exception_handler

from .authentication import enforce_csrf, issue_session, revoke_session, set_session_cookie, utcnow
from .db import get_db
from .permissions import IsAdmin, ReadOnlyOrAdmin
from .serializers import CategorySerializer, LoginSerializer, RegisterSerializer, VideoSerializer, youtube_id_from_url

logger = logging.getLogger(__name__)
DUMMY_PASSWORD_HASH = make_password("unused-dummy-password-for-timing")


class LoginThrottle(AnonRateThrottle):
    scope = "login"


class RegisterThrottle(AnonRateThrottle):
    scope = "register"


def api_exception_handler(exc, context):
    if isinstance(exc, PyMongoError):
        logger.warning("MongoDB request failed (%s)", type(exc).__name__)
        return Response({"detail": "The database is temporarily unavailable. Please try again."}, status=503)
    return exception_handler(exc, context)


def csrf_failure(request, reason=""):
    return JsonResponse({"detail": "Security token expired. Refresh the page and try again."}, status=403)


def object_id(value):
    if not ObjectId.is_valid(value):
        raise NotFound("Not found.")
    return ObjectId(value)


def user_data(doc):
    return {"id": str(doc["_id"]), "username": doc["username"], "name": doc["name"], "email": doc["email"], "role": doc["role"]}


def category_data(doc, count=0):
    return {"id": str(doc["_id"]), "name": doc["name"], "description": doc.get("description", ""), "video_count": count}


def video_data(doc, names):
    category_id = str(doc["category_id"])
    return {
        "id": str(doc["_id"]), "title": doc["title"], "description": doc["description"],
        "category_id": category_id, "category_name": names.get(category_id, "General"),
        "youtube_id": doc["youtube_id"], "youtube_url": doc["youtube_url"],
        "level": doc.get("level", "Beginner"), "creator": doc.get("creator", ""),
        "created_at": doc["created_at"].isoformat(),
    }


def category_names(db):
    return {str(doc["_id"]): doc["name"] for doc in db.categories.find({}, {"name": 1})}


def require_category(db, category_id):
    found = db.categories.find_one({"_id": ObjectId(category_id)})
    if not found:
        raise ValidationError({"category_id": "Select an existing category."})
    return found["_id"]


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def health(request):
    get_db().command("ping")
    return Response({"status": "ok", "database": "connected"})


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def csrf(request):
    get_token(request)
    return Response({"detail": "Security token ready."})


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([RegisterThrottle])
def register(request):
    enforce_csrf(request)
    serializer = RegisterSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    doc = {
        "username": data["username"], "name": data["name"], "email": data["email"],
        "password_hash": make_password(data["password"]), "role": "student",
        "saved_video_ids": [], "created_at": utcnow(),
    }
    try:
        result = get_db().users.insert_one(doc)
    except DuplicateKeyError:
        return Response({"detail": "That username or email is already registered."}, status=409)
    doc["_id"] = result.inserted_id
    return Response({"user": user_data(doc), "detail": "Account created. You can now sign in."}, status=201)


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([LoginThrottle])
def login(request):
    enforce_csrf(request)
    serializer = LoginSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    user = get_db().users.find_one({"$or": [{"username": data["username"].strip().lower()}, {"email": data["username"].strip().lower()}]})
    valid = check_password(data["password"], user["password_hash"] if user else DUMMY_PASSWORD_HASH)
    if not user or not valid:
        return Response({"detail": "Invalid username/email or password."}, status=401)
    revoke_session(request)
    token = issue_session(user["_id"])
    rotate_token(request)
    response = Response({"user": user_data(user)})
    set_session_cookie(response, token)
    return response


@api_view(["GET"])
@permission_classes([AllowAny])
def me(request):
    return Response({"user": user_data(request.user.document) if request.user else None})


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def logout(request):
    enforce_csrf(request)
    revoke_session(request)
    response = Response({"detail": "Signed out."})
    response.delete_cookie(settings.SESSION_COOKIE_NAME, path="/", samesite=settings.SESSION_COOKIE_SAMESITE)
    rotate_token(request)
    return response


@api_view(["GET", "POST"])
@permission_classes([ReadOnlyOrAdmin])
def categories(request):
    db = get_db()
    if request.method == "GET":
        counts = {item["_id"]: item["count"] for item in db.videos.aggregate([{"$group": {"_id": "$category_id", "count": {"$sum": 1}}}])}
        return Response([category_data(doc, counts.get(doc["_id"], 0)) for doc in db.categories.find().sort("name", 1)])
    serializer = CategorySerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    doc = dict(serializer.validated_data)
    doc["slug"] = slugify(doc["name"])
    if not doc["slug"]:
        raise ValidationError({"name": "Enter a category name containing letters or numbers."})
    try:
        db.categories.insert_one(doc)
    except DuplicateKeyError:
        return Response({"detail": "A category with this name already exists."}, status=409)
    return Response(category_data(doc), status=201)


@api_view(["PUT", "DELETE"])
@permission_classes([IsAdmin])
def category_detail(request, pk):
    db = get_db()
    key = object_id(pk)
    doc = db.categories.find_one({"_id": key})
    if not doc:
        raise NotFound("Category not found.")
    count = db.videos.count_documents({"category_id": key})
    if request.method == "DELETE":
        if count:
            return Response({"detail": "Move or delete this category's videos first."}, status=409)
        db.categories.delete_one({"_id": key})
        return Response(status=204)
    serializer = CategorySerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    changes = dict(serializer.validated_data)
    changes["slug"] = slugify(changes["name"])
    if not changes["slug"]:
        raise ValidationError({"name": "Enter a category name containing letters or numbers."})
    try:
        db.categories.update_one({"_id": key}, {"$set": changes})
    except DuplicateKeyError:
        return Response({"detail": "A category with this name already exists."}, status=409)
    return Response(category_data({**doc, **changes}, count))


def video_changes(db, data):
    doc = dict(data)
    doc["category_id"] = require_category(db, doc["category_id"])
    doc["youtube_id"] = youtube_id_from_url(doc["youtube_url"])
    doc["updated_at"] = utcnow()
    return doc


@api_view(["GET", "POST"])
@permission_classes([ReadOnlyOrAdmin])
def videos(request):
    db = get_db()
    if request.method == "GET":
        query = {}
        term = request.query_params.get("q", "").strip()[:100]
        category = request.query_params.get("category", "").strip()
        if term:
            query["$or"] = [{"title": {"$regex": re.escape(term), "$options": "i"}}, {"description": {"$regex": re.escape(term), "$options": "i"}}]
        if category:
            query["category_id"] = object_id(category)
        try:
            page = max(1, min(10000, int(request.query_params.get("page", "1"))))
            size = max(1, min(100, int(request.query_params.get("page_size", "12"))))
        except ValueError:
            raise ValidationError({"detail": "Invalid page or page size."})
        names = category_names(db)
        docs = db.videos.find(query).sort([("created_at", -1), ("_id", -1)]).skip((page - 1) * size).limit(size)
        return Response({"results": [video_data(doc, names) for doc in docs], "count": db.videos.count_documents(query), "page": page, "page_size": size})
    serializer = VideoSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    doc = video_changes(db, serializer.validated_data)
    doc["created_at"] = utcnow()
    try:
        db.videos.insert_one(doc)
    except DuplicateKeyError:
        return Response({"detail": "That YouTube video is already in the library."}, status=409)
    return Response(video_data(doc, category_names(db)), status=201)


@api_view(["GET", "PUT", "DELETE"])
@permission_classes([ReadOnlyOrAdmin])
def video_detail(request, pk):
    db = get_db()
    key = object_id(pk)
    doc = db.videos.find_one({"_id": key})
    if not doc:
        raise NotFound("Video not found.")
    if request.method == "GET":
        return Response(video_data(doc, category_names(db)))
    if request.method == "DELETE":
        db.videos.delete_one({"_id": key})
        db.users.update_many({}, {"$pull": {"saved_video_ids": key}})
        return Response(status=204)
    serializer = VideoSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    changes = video_changes(db, serializer.validated_data)
    try:
        db.videos.update_one({"_id": key}, {"$set": changes})
    except DuplicateKeyError:
        return Response({"detail": "That YouTube video is already in the library."}, status=409)
    return Response(video_data({**doc, **changes}, category_names(db)))


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def watchlist(request):
    db = get_db()
    ids = request.user.document.get("saved_video_ids", [])
    docs = db.videos.find({"_id": {"$in": ids}}).sort("created_at", -1)
    names = category_names(db)
    return Response([video_data(doc, names) for doc in docs])


@api_view(["PUT", "DELETE"])
@permission_classes([IsAuthenticated])
def watchlist_video(request, pk):
    db = get_db()
    key = object_id(pk)
    if request.method == "PUT" and not db.videos.find_one({"_id": key}, {"_id": 1}):
        raise NotFound("Video not found.")
    db.users.update_one({"_id": request.user.document["_id"]}, {
        "$addToSet" if request.method == "PUT" else "$pull": {"saved_video_ids": key},
    })
    return Response({"saved": request.method == "PUT"})


@api_view(["GET"])
@permission_classes([IsAdmin])
def stats(request):
    db = get_db()
    return Response({"videos": db.videos.count_documents({}), "categories": db.categories.count_documents({}), "students": db.users.count_documents({"role": "student"})})


def spa(request):
    if request.method not in ("GET", "HEAD"):
        return HttpResponse(status=405)
    index = settings.FRONTEND_DIST / "index.html"
    if not index.is_file():
        return HttpResponse("React build not found. Run npm run build or start the Vite development server.", status=503)
    response = FileResponse(index.open("rb"), content_type="text/html")
    response["Cache-Control"] = "no-cache"
    return response


def api_not_found(request):
    return JsonResponse({"detail": "API endpoint not found."}, status=404)
