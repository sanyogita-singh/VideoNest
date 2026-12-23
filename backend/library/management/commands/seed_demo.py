from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils.text import slugify

from library.authentication import utcnow
from library.db import get_db

CATEGORIES = {
    "Python": "Build a foundation in programming with Python.",
    "Web Development": "Learn HTML, CSS, JavaScript and modern React.",
    "Django": "Build web applications with the Python web framework.",
    "Databases": "Understand SQL and relational database fundamentals.",
    "Developer Tools": "Learn Git and the tools developers use daily.",
}

# Public YouTube lessons; videos are embedded, not downloaded or re-hosted.
VIDEOS = [
    ("Python fundamentals", "Build your programming foundation with variables, collections, functions and hands-on Python exercises.", "Python", "eWRfhZUzrAc"),
    ("HTML & CSS for beginners", "Create your first websites with semantic HTML, CSS layouts and practical projects.", "Web Development", "a_iQb1lnAEQ"),
    ("JavaScript programming", "Practice JavaScript fundamentals, DOM interactions and small coding projects.", "Web Development", "jS4aFq5-91M"),
    ("React: hands-on beginner course", "Learn components, state, hooks and React projects from the ground up.", "Web Development", "x4rFhThSX04"),
    ("Django web development", "Explore web development fundamentals with Django, from requests to database-backed applications.", "Django", "o0XbHvKxw7Y"),
    ("SQL and database essentials", "Learn SQL queries, joins, aggregation and database design using MySQL.", "Databases", "HXV3zeQKqGY"),
    ("Git & GitHub crash course", "Learn version control, branches, commits, merging and collaborating on GitHub.", "Developer Tools", "mAFoROnOfHs"),
]


class Command(BaseCommand):
    help = "Add a small curated library of public educational videos; never overwrites existing records."

    def handle(self, *args, **options):
        db = get_db()
        category_ids = {}
        for name, description in CATEGORIES.items():
            slug = slugify(name)
            db.categories.update_one({"slug": slug}, {"$setOnInsert": {"name": name, "slug": slug, "description": description}}, upsert=True)
            category_ids[name] = db.categories.find_one({"slug": slug})["_id"]
        now = utcnow()
        added = 0
        for i, (title, description, category, youtube_id) in enumerate(VIDEOS):
            doc = {
                "title": title, "description": description, "category_id": category_ids[category],
                "youtube_id": youtube_id, "youtube_url": f"https://www.youtube.com/watch?v={youtube_id}",
                "level": "Beginner", "creator": "freeCodeCamp.org",
                "created_at": now - timedelta(minutes=i), "updated_at": now,
            }
            result = db.videos.update_one({"youtube_id": youtube_id}, {"$setOnInsert": doc}, upsert=True)
            added += int(result.upserted_id is not None)
        self.stdout.write(self.style.SUCCESS(f"Demo library ready. Added {added} new videos."))
