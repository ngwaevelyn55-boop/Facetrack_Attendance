from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView
from .views import StudentRegisterView, LecturerRegisterView, UserViewSet
from .token_serializers import AuditedTokenObtainPairView

router = DefaultRouter()
router.register("users", UserViewSet)

urlpatterns = [
    path("token/", AuditedTokenObtainPairView.as_view(), name="token_obtain"),
    path("token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("register/student/", StudentRegisterView.as_view(), name="student_register"),
    path("register/lecturer/", LecturerRegisterView.as_view(), name="lecturer_register"),
    path("", include(router.urls)),
]
