from rest_framework import generics, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from django.contrib.auth import get_user_model
from .models import StudentProfile, LecturerProfile
from .serializers import (
    UserSerializer, StudentRegisterSerializer,
    LecturerRegisterSerializer, StudentProfileSerializer, LecturerProfileSerializer
)
from .permissions import IsSuperAdmin

User = get_user_model()


class StudentRegisterView(generics.CreateAPIView):
    serializer_class = StudentRegisterSerializer
    permission_classes = [AllowAny]


class LecturerRegisterView(generics.CreateAPIView):
    serializer_class = LecturerRegisterSerializer
    permission_classes = [IsSuperAdmin]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        # Return credentials so admin can share them
        return Response({
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "role": user.role,
            "message": f"Lecturer account created. Share these credentials: username='{user.username}', password as set.",
        }, status=status.HTTP_201_CREATED)


class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [IsSuperAdmin]

    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        user = self.get_object()
        user.is_approved = True
        user.save()
        # Send approval notification
        from notifications.models import Notification
        Notification.objects.create(
            recipient=user,
            title="Account Approved",
            message="Your account has been approved. You can now log in and access the system.",
            type=Notification.Type.APPROVAL,
        )
        return Response({"status": "approved"})

    @action(detail=True, methods=["post"])
    def promote_to_lecturer(self, request, pk=None):
        user = self.get_object()
        if user.role == "lecturer":
            return Response({"error": "Already a lecturer."}, status=400)
        if user.role == "super_admin":
            return Response({"error": "Cannot change super admin role."}, status=400)

        staff_id = request.data.get("staff_id")
        faculty_id = request.data.get("faculty_id")

        if not staff_id or not faculty_id:
            return Response({"error": "staff_id and faculty_id are required."}, status=400)

        if hasattr(user, "student_profile"):
            user.student_profile.delete()

        LecturerProfile.objects.update_or_create(
            user=user,
            defaults={"staff_id": staff_id, "faculty_id": faculty_id},
        )

        user.role = "lecturer"
        user.is_approved = True
        user.save()

        from notifications.models import Notification
        Notification.objects.create(
            recipient=user,
            title="Role Updated",
            message="Your account has been upgraded to Lecturer. You can now log in with full lecturer access.",
            type=Notification.Type.APPROVAL,
        )
        return Response({"status": "promoted", "username": user.username})

    @action(detail=True, methods=["post"])
    def toggle_timetable_edit(self, request, pk=None):
        user = self.get_object()
        if hasattr(user, "lecturer_profile"):
            lp = user.lecturer_profile
            lp.can_edit_timetable = not lp.can_edit_timetable
            lp.save()
            return Response({"can_edit_timetable": lp.can_edit_timetable})
        return Response({"error": "Not a lecturer"}, status=400)

    @action(detail=False, methods=["get", "patch"], permission_classes=[IsAuthenticated])
    def me(self, request):
        if request.method == "GET":
            return Response(UserSerializer(request.user).data)
        # PATCH — update own profile
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        # Only allow safe fields to be self-updated
        allowed = {"first_name", "last_name", "phone", "profile_photo"}
        for field in list(serializer.validated_data.keys()):
            if field not in allowed:
                serializer.validated_data.pop(field)
        serializer.save()
        return Response(serializer.data)
