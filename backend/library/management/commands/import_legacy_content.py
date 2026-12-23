from django.core.management.base import BaseCommand
from django.utils.text import slugify
from rest_framework.exceptions import ValidationError

from library.authentication import utcnow
from library.db import get_client, get_db
from library.serializers import youtube_id_from_url


class Command(BaseCommand):
    help = "Copy legacy Node/Mongo categories and videos, without changing the old database or importing passwords."

    def add_arguments(self, parser):
        parser.add_argument("--source-db", default="video-project")

    def handle(self, *args, **options):
        source = get_client()[options["source_db"]]
        target = get_db()
        ids = {}

        def category(name):
            name = name.strip()[:60] or "Uncategorized"
            slug = slugify(name) or "uncategorized"
            target.categories.update_one({"slug": slug}, {"$setOnInsert": {"name": name, "slug": slug, "description": ""}}, upsert=True)
            return target.categories.find_one({"slug": slug})["_id"]

        for item in source.tblcategories.find():
            ids[str(item.get("category_id"))] = category(str(item.get("category_name") or "Uncategorized"))
        imported = skipped = 0
        for item in source.tblvideos.find():
            try:
                youtube_id = youtube_id_from_url(str(item.get("url") or ""))
                title = str(item.get("title") or "").strip()[:140]
                if not title:
                    raise ValueError("Missing title")
            except (ValidationError, ValueError):
                skipped += 1
                continue
            category_id = ids.get(str(item.get("category_id"))) or category("Uncategorized")
            doc = {
                "title": title, "description": str(item.get("description") or "Imported educational video.")[:2000],
                "category_id": category_id, "youtube_id": youtube_id,
                "youtube_url": f"https://www.youtube.com/watch?v={youtube_id}",
                "creator": "", "level": "Beginner", "created_at": utcnow(), "updated_at": utcnow(),
            }
            result = target.videos.update_one({"youtube_id": youtube_id}, {"$setOnInsert": doc}, upsert=True)
            imported += int(result.upserted_id is not None)
        self.stdout.write(self.style.SUCCESS(f"Imported {imported} new videos, skipped {skipped} invalid records; duplicate videos were kept unchanged."))
        self.stdout.write("Legacy user and admin records were not imported because they contain plaintext passwords. Create new accounts.")
