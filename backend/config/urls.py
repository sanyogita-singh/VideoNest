from django.urls import include, path, re_path
from library.views import spa, api_not_found

urlpatterns = [
    path("api/", include("library.urls")),
    re_path(r"^api(?:/.*)?$", api_not_found),
    re_path(r"^(?!assets/|static/).*$", spa),
]
