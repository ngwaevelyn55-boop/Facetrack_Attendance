from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    AttendanceSessionViewSet, AttendanceRecordViewSet,
    FaceTrainingViewSet, TrainCourseView,
    FaceImageRegistrationView, ExternalDeviceFrameView,
)

router = DefaultRouter()
router.register("sessions", AttendanceSessionViewSet, basename="attendance-session")
router.register("records", AttendanceRecordViewSet, basename="attendance-record")
router.register("face-images", FaceTrainingViewSet, basename="face-training")
router.register("train", TrainCourseView, basename="train-course")

urlpatterns = [
    path("", include(router.urls)),
    path("face-images/register/", FaceImageRegistrationView.as_view(), name="face-image-register"),
    path("device/frame/", ExternalDeviceFrameView.as_view(), name="device-frame"),
]
