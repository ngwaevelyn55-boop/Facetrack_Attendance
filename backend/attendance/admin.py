from django.contrib import admin
from .models import AttendanceSession, AttendanceRecord, FaceTrainingImage


@admin.register(AttendanceSession)
class SessionAdmin(admin.ModelAdmin):
    list_display = ["id", "course", "lecturer", "status", "started_at"]
    list_filter = ["status"]


@admin.register(AttendanceRecord)
class RecordAdmin(admin.ModelAdmin):
    list_display = ["student", "session", "mark", "is_override", "marked_at"]
    list_filter = ["mark", "is_override"]


@admin.register(FaceTrainingImage)
class FaceImageAdmin(admin.ModelAdmin):
    list_display = ["student", "uploaded_at"]
