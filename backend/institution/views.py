from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from .models import Faculty, Department, Level, Course
from .serializers import FacultySerializer, DepartmentSerializer, LevelSerializer, CourseSerializer
from accounts.permissions import IsSuperAdmin


class FacultyViewSet(viewsets.ModelViewSet):
    queryset = Faculty.objects.all()
    serializer_class = FacultySerializer

    def get_permissions(self):
        if self.action in ["list", "retrieve"]:
            return [AllowAny()]
        return [IsSuperAdmin()]


class DepartmentViewSet(viewsets.ModelViewSet):
    queryset = Department.objects.select_related("faculty").all()
    serializer_class = DepartmentSerializer

    def get_permissions(self):
        if self.action in ["list", "retrieve"]:
            return [AllowAny()]
        return [IsSuperAdmin()]

    def get_queryset(self):
        qs = Department.objects.select_related("faculty").all()
        faculty_id = self.request.query_params.get("faculty")
        if faculty_id:
            qs = qs.filter(faculty_id=faculty_id)
        return qs

    @action(detail=True, methods=["post"], permission_classes=[IsSuperAdmin])
    def toggle_interdepartmental(self, request, pk=None):
        dept = self.get_object()
        dept.allow_interdepartmental_courses = not dept.allow_interdepartmental_courses
        dept.save()
        return Response({"allow_interdepartmental_courses": dept.allow_interdepartmental_courses})


class LevelViewSet(viewsets.ModelViewSet):
    serializer_class = LevelSerializer

    def get_queryset(self):
        qs = Level.objects.select_related("department").all()
        dept_id = self.request.query_params.get("department")
        if dept_id:
            qs = qs.filter(department_id=dept_id)
        return qs

    def get_permissions(self):
        if self.action in ["list", "retrieve"]:
            return [AllowAny()]
        return [IsSuperAdmin()]


class CourseViewSet(viewsets.ModelViewSet):
    serializer_class = CourseSerializer

    def get_queryset(self):
        user = self.request.user if self.request.user.is_authenticated else None
        qs = Course.objects.select_related("department", "level", "lecturer").all()
        dept_id = self.request.query_params.get("department")
        if dept_id:
            qs = qs.filter(department_id=dept_id)
        if user and user.role == "lecturer":
            qs = qs.filter(lecturer=user)
        return qs

    def get_permissions(self):
        if self.action in ["list", "retrieve", "enrolled_students", "eligibility"]:
            return [AllowAny()]
        if self.action in ["partial_update", "update"]:
            return [IsAuthenticated()]
        return [IsSuperAdmin()]

    def partial_update(self, request, *args, **kwargs):
        user = request.user
        course = self.get_object()
        if user.role == "lecturer":
            allowed = {"auto_start_attendance"}
            if not set(request.data.keys()).issubset(allowed):
                from rest_framework.exceptions import PermissionDenied
                raise PermissionDenied("Lecturers can only update auto_start_attendance.")
            if course.lecturer_id != user.id:
                from rest_framework.exceptions import PermissionDenied
                raise PermissionDenied("You can only update your own courses.")
        response = super().partial_update(request, *args, **kwargs)
        # If lecturer was just assigned, send notification
        new_lecturer_id = request.data.get("lecturer")
        if new_lecturer_id and int(new_lecturer_id) != (course.lecturer_id or 0):
            try:
                from notifications.models import Notification
                course.refresh_from_db()
                Notification.objects.create(
                    recipient_id=new_lecturer_id,
                    title="Course Assigned",
                    message=f"You have been assigned to teach {course.code} — {course.title}.",
                    type=Notification.Type.ANNOUNCEMENT,
                )
            except Exception:
                pass
        return response

    @action(detail=True, methods=["get"], permission_classes=[IsAuthenticated])
    def enrolled_students(self, request, pk=None):
        """Returns all students registered for this course with their face photo count."""
        from courses.models import CourseRegistration
        from attendance.models import FaceTrainingImage

        course = self.get_object()
        registrations = CourseRegistration.objects.filter(
            course=course, status="offered"
        ).select_related("student__user")

        students = []
        for reg in registrations:
            profile = reg.student
            photo_count = FaceTrainingImage.objects.filter(student=profile).count()
            students.append({
                "profile_id": profile.id,
                "matric_number": profile.matric_number,
                "name": profile.user.get_full_name() or profile.user.username,
                "email": profile.user.email,
                "face_photos": photo_count,
                "ready_for_training": photo_count > 0,
            })

        return Response({
            "course_code": course.code,
            "course_title": course.title,
            "total": len(students),
            "students": students,
        })

    @action(detail=True, methods=["get"], permission_classes=[IsAuthenticated])
    def eligibility(self, request, pk=None):
        """Returns attendance % and exam eligibility for each student in this course."""
        from courses.models import CourseRegistration
        from attendance.models import AttendanceSession, AttendanceRecord

        course = self.get_object()
        threshold = course.attendance_threshold

        registrations = CourseRegistration.objects.filter(
            course=course, status="offered"
        ).select_related("student__user")

        total_sessions = AttendanceSession.objects.filter(
            course=course, status="locked"
        ).count()

        results = []
        for reg in registrations:
            attended = AttendanceRecord.objects.filter(
                session__course=course,
                student=reg.student,
                mark__in=["present", "late"]
            ).count()
            pct = round((attended / total_sessions * 100), 1) if total_sessions else 0
            results.append({
                "matric_number": reg.student.matric_number,
                "name": reg.student.user.get_full_name(),
                "attended": attended,
                "total_sessions": total_sessions,
                "percentage": pct,
                "eligible": pct >= threshold,
            })

        return Response({"threshold": threshold, "students": results})
