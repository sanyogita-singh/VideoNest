import re
from urllib.parse import parse_qs, urlparse

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

YOUTUBE_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")


def youtube_id_from_url(value):
    """Accept only YouTube watch, share, shorts and embed URLs."""
    value = value.strip()
    try:
        parsed = urlparse(value)
        hostname = parsed.hostname
    except ValueError:
        raise serializers.ValidationError("Enter a valid YouTube video URL.")
    if parsed.scheme not in {"http", "https"} or not hostname or parsed.username or parsed.password:
        raise serializers.ValidationError("Enter a valid YouTube video URL.")
    host = hostname.lower()
    parts = parsed.path.strip("/").split("/")
    if host == "youtu.be":
        video_id = parts[0]
    elif host in {"youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"}:
        if parsed.path == "/watch":
            video_id = parse_qs(parsed.query).get("v", [""])[0]
        elif len(parts) == 2 and parts[0] in {"embed", "shorts", "live"}:
            video_id = parts[1]
        else:
            video_id = ""
    else:
        video_id = ""
    if not YOUTUBE_ID.fullmatch(video_id):
        raise serializers.ValidationError("Use a YouTube link to an individual video.")
    return video_id


class RegisterSerializer(serializers.Serializer):
    username = serializers.RegexField(r"^[a-zA-Z0-9_]{3,30}$", max_length=30)
    name = serializers.CharField(max_length=80)
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(write_only=True, min_length=10, max_length=128, trim_whitespace=False)

    def validate_username(self, username):
        return username.lower()

    def validate_email(self, email):
        return email.lower()

    def validate_password(self, password):
        try:
            validate_password(password)
        except DjangoValidationError as error:
            raise serializers.ValidationError(error.messages)
        return password


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=254)
    password = serializers.CharField(max_length=128, trim_whitespace=False)


class CategorySerializer(serializers.Serializer):
    name = serializers.CharField(max_length=60)
    description = serializers.CharField(max_length=220, allow_blank=True, required=False, default="")


class VideoSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=140)
    description = serializers.CharField(max_length=2000)
    category_id = serializers.RegexField(r"^[0-9a-fA-F]{24}$")
    youtube_url = serializers.CharField(max_length=500)
    level = serializers.ChoiceField(choices=["Beginner", "Intermediate", "Advanced"], default="Beginner")
    creator = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")

    def validate_youtube_url(self, value):
        return "https://www.youtube.com/watch?v=" + youtube_id_from_url(value)
