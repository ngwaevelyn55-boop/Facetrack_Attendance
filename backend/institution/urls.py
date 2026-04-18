from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import FacultyViewSet, DepartmentViewSet, LevelViewSet, CourseViewSet

router = DefaultRouter()
router.register("faculties", FacultyViewSet)
router.register("departments", DepartmentViewSet, basename="department")
router.register("levels", LevelViewSet, basename="level")
router.register("courses", CourseViewSet, basename="course")

urlpatterns = [path("", include(router.urls))]
