from django.urls import path
from . import views

urlpatterns = [
    path("health/", views.health),
    path("auth/csrf/", views.csrf),
    path("auth/register/", views.register),
    path("auth/login/", views.login),
    path("auth/me/", views.me),
    path("auth/logout/", views.logout),
    path("categories/", views.categories),
    path("categories/<str:pk>/", views.category_detail),
    path("videos/", views.videos),
    path("videos/<str:pk>/", views.video_detail),
    path("watchlist/", views.watchlist),
    path("watchlist/<str:pk>/", views.watchlist_video),
    path("admin/stats/", views.stats),
]
