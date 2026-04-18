from django.contrib import admin
from .models import Faculty, Department, Level, Course


@admin.register(Faculty)
class FacultyAdmin(admin.ModelAdmin):
    list_display = ["code", "name"]


@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ["code", "name", "faculty", "allow_interdepartmental_courses"]
    list_filter = ["faculty"]


@admin.register(Level)
class LevelAdmin(admin.ModelAdmin):
    list_display = ["name", "department", "max_credit_load"]


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ["code", "title", "department", "level", "credit_units", "lecturer"]
    list_filter = ["department", "level"]
    search_fields = ["code", "title"]
