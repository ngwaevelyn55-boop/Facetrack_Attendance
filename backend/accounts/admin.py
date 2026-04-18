from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User, StudentProfile, LecturerProfile


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ["username", "email", "role", "is_approved", "is_active"]
    list_filter = ["role", "is_approved"]
    fieldsets = BaseUserAdmin.fieldsets + (
        ("Role & Status", {"fields": ("role", "is_approved", "phone", "profile_photo")}),
    )


@admin.register(StudentProfile)
class StudentProfileAdmin(admin.ModelAdmin):
    list_display = ["matric_number", "user", "department", "level"]
    search_fields = ["matric_number", "user__username"]


@admin.register(LecturerProfile)
class LecturerProfileAdmin(admin.ModelAdmin):
    list_display = ["staff_id", "user", "faculty", "can_edit_timetable"]
