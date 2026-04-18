from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db.models import Sum
from .models import CourseRegistration
from .serializers import CourseRegistrationSerializer
from institution.models import Course
from institution.serializers import CourseSerializer
from accounts.permissions import IsStudent


class CourseRegistrationViewSet(viewsets.ModelViewSet):
    serializer_class = CourseRegistrationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        # Admins and lecturers can see all registrations
        if user.role in ("super_admin", "lecturer"):
            qs = CourseRegistration.objects.select_related(
                "course", "course__department", "course__level", "student__user"
            )
            course_id = self.request.query_params.get("course")
            if course_id:
                qs = qs.filter(course_id=course_id)
            return qs
        # Students only see their own
        if hasattr(user, "student_profile"):
            return CourseRegistration.objects.filter(
                student=user.student_profile
            ).select_related("course", "course__department", "course__level")
        return CourseRegistration.objects.none()

    def check_permissions(self, request):
        super().check_permissions(request)
        # Only students can create/drop/restore registrations
        if self.action in ["create", "drop", "restore"] and request.user.role not in ("student",):
            self.permission_denied(request, message="Only students can register for courses.")

    def perform_create(self, serializer):
        user = self.request.user
        if not hasattr(user, "student_profile"):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Only students can register for courses.")
        student = user.student_profile
        course = serializer.validated_data["course"]
        dept = student.department

        is_cross = course.department != dept
        if is_cross and not dept.allow_interdepartmental_courses:
            raise serializer.ValidationError("Interdepartmental course selection is disabled.")

        current_credits = (
            CourseRegistration.objects.filter(student=student, status="offered")
            .aggregate(total=Sum("course__credit_units"))["total"] or 0
        )
        max_credits = student.level.max_credit_load
        if current_credits + course.credit_units > max_credits:
            raise serializer.ValidationError(
                f"Credit load exceeded. Max: {max_credits}, Current: {current_credits}"
            )

        serializer.save(student=student, is_cross_department=is_cross)

    @action(detail=True, methods=["post"])
    def drop(self, request, pk=None):
        reg = self.get_object()
        reg.status = CourseRegistration.Status.DROPPED
        reg.save()
        return Response({"status": "dropped"})

    @action(detail=True, methods=["post"])
    def restore(self, request, pk=None):
        """Re-offer a previously dropped course."""
        reg = self.get_object()
        student = request.user.student_profile
        current_credits = (
            CourseRegistration.objects.filter(student=student, status="offered")
            .aggregate(total=Sum("course__credit_units"))["total"] or 0
        )
        if current_credits + reg.course.credit_units > student.level.max_credit_load:
            return Response({"error": "Credit load exceeded."}, status=400)
        reg.status = CourseRegistration.Status.OFFERED
        reg.save()
        return Response({"status": "offered"})

    @action(detail=False, methods=["get"])
    def available(self, request):
        user = request.user
        if not hasattr(user, "student_profile"):
            return Response({"error": "Only students can view available courses."}, status=403)
        student = user.student_profile
        dept = student.department

        # Courses in own department (all levels)
        qs = Course.objects.filter(department=dept).select_related("department", "level")

        # Cross-dept courses if enabled
        if dept.allow_interdepartmental_courses:
            from institution.models import Department
            other_depts = Department.objects.exclude(id=dept.id)
            from django.db.models import Q
            qs = Course.objects.filter(
                Q(department=dept) | Q(department__in=other_depts)
            ).select_related("department", "level")

        # Build registration map for this student
        reg_map = {
            r.course_id: r
            for r in CourseRegistration.objects.filter(student=student)
        }

        results = []
        for course in qs.order_by("level__name", "code"):
            reg = reg_map.get(course.id)
            results.append({
                "id": course.id,
                "code": course.code,
                "title": course.title,
                "credit_units": course.credit_units,
                "is_compulsory": course.is_compulsory,
                "department_id": course.department_id,
                "department_name": course.department.name,
                "level_id": course.level_id,
                "level_name": course.level.name,
                "is_own_level": course.level_id == student.level_id,
                "is_cross_dept": course.department_id != dept.id,
                "registration_id": reg.id if reg else None,
                "status": reg.status if reg else None,
            })

        return Response(results)

