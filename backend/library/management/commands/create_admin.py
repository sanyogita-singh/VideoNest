from getpass import getpass

from django.contrib.auth.hashers import make_password
from django.core.management.base import BaseCommand, CommandError
from pymongo.errors import DuplicateKeyError

from library.authentication import utcnow
from library.db import get_db
from library.serializers import RegisterSerializer


class Command(BaseCommand):
    help = "Create an administrator securely (password prompted locally; never passed on the command line)."

    def add_arguments(self, parser):
        parser.add_argument("--username", required=True)
        parser.add_argument("--email", required=True)
        parser.add_argument("--name", default="Administrator")

    def handle(self, *args, **options):
        password = getpass("Admin password (at least 10 characters): ")
        if password != getpass("Confirm password: "):
            raise CommandError("Passwords do not match.")
        serializer = RegisterSerializer(data={
            "username": options["username"], "name": options["name"],
            "email": options["email"], "password": password,
        })
        if not serializer.is_valid():
            raise CommandError(str(serializer.errors))
        data = serializer.validated_data
        try:
            get_db().users.insert_one({
                "username": data["username"], "name": data["name"], "email": data["email"],
                "password_hash": make_password(data["password"]), "role": "admin",
                "saved_video_ids": [], "created_at": utcnow(),
            })
        except DuplicateKeyError:
            raise CommandError("That username or email already exists. Use a new admin account.")
        self.stdout.write(self.style.SUCCESS("Administrator created. Sign in using the normal login page."))
