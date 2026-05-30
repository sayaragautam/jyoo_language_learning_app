from django.contrib import admin
from django.urls import include, path
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response


admin.site.site_header = "Jyoo Admin"
admin.site.site_title = "Jyoo Admin"
admin.site.index_title = "Backend control center"


@api_view(["GET"])
@permission_classes([AllowAny])
def health(_request):
    return Response({"status": "ok", "app": "Jyoo", "team": "dalbhatpower"})


urlpatterns = [
    path("manage/", include("apps.console.urls")),
    path("admin/", admin.site.urls),
    path("api/health/", health),
    path("api/auth/", include("apps.auths.urls")),
    path("api/lessons/", include("apps.lessons.urls")),
    path("api/progress/", include("apps.progress.urls")),
    path("api/social/", include("apps.social.urls")),
    path("api/ai/", include("apps.ai.urls")),
]
