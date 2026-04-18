from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import CourseRegistrationViewSet

router = DefaultRouter()
router.register("registrations", CourseRegistrationViewSet, basename="course-registration")

urlpatterns = [path("", include(router.urls))]
