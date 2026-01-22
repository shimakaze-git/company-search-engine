"""URL configuration for config project."""

from django.contrib import admin
from django.urls import path
from ninja import NinjaAPI

from contracts.api import router as contracts_router

api = NinjaAPI(
    title="gyosei_nyusatsu API",
    version="1.0.0",
    description="中央省庁の公共調達データAPI",
)

api.add_router("/", contracts_router)

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", api.urls),
]
