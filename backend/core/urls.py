from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from django.http import JsonResponse


def health(request):
    return JsonResponse({"status": "ok"})


urlpatterns = [
    path("health/", health),
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/institution/", include("institution.urls")),
    path("api/timetable/", include("timetable.urls")),
    path("api/courses/", include("courses.urls")),
    path("api/attendance/", include("attendance.urls")),
    path("api/notifications/", include("notifications.urls")),
    path("api/live-sessions/", include("live_sessions.urls")),
    path("api/audit/", include("audit.urls")),
    path("api/settings/", include("system_settings.urls")),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
