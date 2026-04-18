from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.contrib.auth import get_user_model
from .models import TimetableSlot
from .serializers import TimetableSlotSerializer
from accounts.permissions import IsSuperAdmin

User = get_user_model()


class TimetableSlotViewSet(viewsets.ModelViewSet):
    serializer_class = TimetableSlotSerializer

    def get_queryset(self):
        qs = TimetableSlot.objects.select_related("course", "course__level", "course__department", "lecturer").all()
        level_id = self.request.query_params.get("level")
        dept_id = self.request.query_params.get("department")
        course_id = self.request.query_params.get("course")
        if level_id:
            qs = qs.filter(course__level_id=level_id)
        if dept_id:
            qs = qs.filter(course__department_id=dept_id)
        if course_id:
            qs = qs.filter(course_id=course_id)
        return qs

    def get_permissions(self):
        if self.action in ["list", "retrieve", "lecturers"]:
            return [IsAuthenticated()]
        return [IsSuperAdmin()]

    def check_permissions(self, request):
        super().check_permissions(request)
        if self.action not in ["list", "retrieve", "lecturers"]:
            user = request.user
            is_admin = user.role == "super_admin"
            is_permitted_lecturer = (
                user.role == "lecturer"
                and hasattr(user, "lecturer_profile")
                and user.lecturer_profile.can_edit_timetable
            )
            if not (is_admin or is_permitted_lecturer):
                self.permission_denied(request, message="Timetable edit not permitted.")

    def _sync_course_lecturer(self, slot):
        """
        When a lecturer is assigned to a timetable slot, automatically assign
        them as the course lecturer and send a notification.
        """
        if not slot.lecturer_id:
            return
        from institution.models import Course
        course = Course.objects.select_related("lecturer").get(id=slot.course_id)
        if course.lecturer_id == slot.lecturer_id:
            return  # already assigned, nothing to do
        Course.objects.filter(id=slot.course_id).update(lecturer_id=slot.lecturer_id)
        try:
            from notifications.models import Notification
            Notification.objects.create(
                recipient_id=slot.lecturer_id,
                title="Course Assigned",
                message=(
                    f"You have been assigned to teach "
                    f"{course.code} — {course.title}."
                ),
                type=Notification.Type.ANNOUNCEMENT,
            )
        except Exception:
            pass

    def perform_create(self, serializer):
        slot = serializer.save()
        self._sync_course_lecturer(slot)

    def perform_update(self, serializer):
        slot = serializer.save()
        self._sync_course_lecturer(slot)

    @action(detail=False, methods=["get"])
    def lecturers(self, request):
        """Return all approved lecturers for the timetable builder."""
        lecturers = User.objects.filter(
            role="lecturer", is_approved=True
        ).select_related("lecturer_profile")
        return Response([
            {
                "id": u.id,
                "name": u.get_full_name() or u.username,
                "username": u.username,
                "faculty_id": (
                    u.lecturer_profile.faculty_id
                    if hasattr(u, "lecturer_profile") else None
                ),
            }
            for u in lecturers
        ])
