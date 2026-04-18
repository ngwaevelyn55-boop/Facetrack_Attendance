from rest_framework import viewsets, generics, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from django.utils import timezone
from django.conf import settings
from .models import AttendanceSession, AttendanceRecord, FaceTrainingImage
from .serializers import AttendanceSessionSerializer, AttendanceRecordSerializer, FaceTrainingImageSerializer
from .face_service import train_course_model, recognize_faces_for_course
from accounts.permissions import IsSuperAdmin, IsLecturer
from accounts.models import StudentProfile
from courses.models import CourseRegistration


def _is_within_timetable(session):
    """Check if current time falls within the timetable slot (+ grace period)."""
    from timetable.models import TimetableSlot
    import datetime
    now = timezone.now()
    day_name = now.strftime("%A").lower()
    current_time = now.time()

    try:
        from system_settings.models import SystemSettings
        grace = SystemSettings.get().session_grace_period_minutes
    except Exception:
        grace = 10

    from datetime import timedelta
    grace_delta = timedelta(minutes=grace)
    # extend end_time by grace period
    slot = TimetableSlot.objects.filter(
        course=session.course, day=day_name,
        start_time__lte=current_time,
    ).first()
    if slot:
        import datetime as dt
        end_dt = dt.datetime.combine(dt.date.today(), slot.end_time) + grace_delta
        if current_time <= end_dt.time():
            return True
    return False


class AttendanceSessionViewSet(viewsets.ModelViewSet):
    serializer_class = AttendanceSessionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role == "super_admin":
            return AttendanceSession.objects.all()
        if user.role == "lecturer":
            return AttendanceSession.objects.filter(lecturer=user)
        return AttendanceSession.objects.none()

    def perform_create(self, serializer):
        serializer.save(lecturer=self.request.user)

    @action(detail=True, methods=["post"])
    def lock(self, request, pk=None):
        try:
            session = AttendanceSession.objects.get(pk=pk)
        except AttendanceSession.DoesNotExist:
            return Response({"error": "Session not found."}, status=404)
        if request.user.role == "lecturer" and session.lecturer != request.user:
            return Response({"error": "Not your session."}, status=403)
        session.status = AttendanceSession.Status.LOCKED
        session.ended_at = timezone.now()
        session.save()
        # Trigger low attendance warnings after locking
        from .warnings import check_and_warn_low_attendance
        check_and_warn_low_attendance(session)
        return Response({"status": "locked"})

    @action(detail=True, methods=["get"])
    def export_excel(self, request, pk=None):
        from .exports import export_attendance_excel
        try:
            session = AttendanceSession.objects.get(pk=pk)
        except AttendanceSession.DoesNotExist:
            return Response({"error": "Not found."}, status=404)
        return export_attendance_excel(session)

    @action(detail=True, methods=["get"])
    def export_pdf(self, request, pk=None):
        from .exports import export_attendance_pdf
        try:
            session = AttendanceSession.objects.get(pk=pk)
        except AttendanceSession.DoesNotExist:
            return Response({"error": "Not found."}, status=404)
        return export_attendance_pdf(session)

    @action(detail=True, methods=["post"])
    def process_frame(self, request, pk=None):
        try:
            session = AttendanceSession.objects.get(pk=pk)
        except AttendanceSession.DoesNotExist:
            return Response({"error": "Session not found."}, status=404)
        if session.status == AttendanceSession.Status.LOCKED:
            return Response({"error": "Session is locked."}, status=400)

        frame = request.FILES.get("frame")
        if not frame:
            return Response({"error": "No frame provided."}, status=400)

        from system_settings.models import SystemSettings
        from .models import StudentPresenceLog
        cfg = SystemSettings.get()

        within_slot = _is_within_timetable(session)
        frame_bytes = frame.read()
        matched_ids = recognize_faces_for_course(session.course_id, frame_bytes)

        registered = set(
            CourseRegistration.objects.filter(
                course=session.course, status="offered"
            ).values_list("student_id", flat=True)
        )

        import logging
        _log = logging.getLogger(__name__)
        _log.warning(
            f"[SCAN] session={session.id} course={session.course_id} "
            f"within_slot={within_slot} matched_ids={matched_ids} "
            f"registered_ids={list(registered)}"
        )

        results = []
        for profile_id in matched_ids:
            if profile_id not in registered:
                continue
            try:
                profile = StudentProfile.objects.select_related("user").get(id=profile_id)
            except StudentProfile.DoesNotExist:
                continue

            if within_slot:
                # Update presence log
                log, _ = StudentPresenceLog.objects.get_or_create(
                    session=session, student=profile
                )
                StudentPresenceLog.objects.filter(pk=log.pk).update(last_seen=timezone.now())
                log.refresh_from_db()
                minutes = log.minutes_present

                # Determine mark based on duration
                if minutes >= cfg.min_attendance_minutes:
                    mark = AttendanceRecord.Mark.PRESENT
                elif minutes >= cfg.late_threshold_minutes:
                    mark = AttendanceRecord.Mark.LATE
                else:
                    mark = None  # not enough time yet

                marked = False
                if mark:
                    record, created = AttendanceRecord.objects.get_or_create(
                        session=session, student=profile,
                        defaults={"mark": mark}
                    )
                    if not created and record.mark != mark and not record.is_override:
                        record.mark = mark
                        record.save()
                    marked = created

                results.append({
                    "profile_id": profile_id,
                    "matric_number": profile.matric_number,
                    "name": profile.user.get_full_name(),
                    "minutes_present": minutes,
                    "mark": mark,
                    "marked": marked,
                    "already_marked": AttendanceRecord.objects.filter(
                        session=session, student=profile
                    ).exists(),
                })
            else:
                results.append({
                    "profile_id": profile_id,
                    "matric_number": profile.matric_number,
                    "name": profile.user.get_full_name(),
                    "minutes_present": 0,
                    "mark": None,
                    "marked": False,
                    "already_marked": False,
                })

        return Response({
            "within_timetable_slot": within_slot,
            "warning": None if within_slot else "Outside scheduled time — faces recognized but attendance NOT marked.",
            "recognized": results,
            "thresholds": {
                "present_after_minutes": cfg.min_attendance_minutes,
                "late_after_minutes": cfg.late_threshold_minutes,
            },
        })


class AttendanceRecordViewSet(viewsets.ModelViewSet):
    serializer_class = AttendanceRecordSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = AttendanceRecord.objects.select_related("student__user", "session__course")
        if user.role == "lecturer":
            return qs.filter(session__lecturer=user)
        if user.role == "student":
            return qs.filter(student=user.student_profile)
        return qs.all()

    @action(detail=False, methods=["get"])
    def by_course(self, request):
        """
        Returns attendance grouped by course for the current student.
        Supports ?period=daily|weekly|monthly and ?course=<id>
        """
        user = request.user
        if not hasattr(user, "student_profile"):
            return Response({"error": "Students only."}, status=403)

        from datetime import date, timedelta
        from django.db.models import Count, Q

        period = request.query_params.get("period", "all")
        course_id = request.query_params.get("course")

        today = date.today()
        if period == "daily":
            start = today
        elif period == "weekly":
            start = today - timedelta(days=today.weekday())
        elif period == "monthly":
            start = today.replace(day=1)
        else:
            start = None

        qs = AttendanceRecord.objects.filter(
            student=user.student_profile
        ).select_related("session__course", "session__course__department")

        if start:
            qs = qs.filter(marked_at__date__gte=start)
        if course_id:
            qs = qs.filter(session__course_id=course_id)

        # Group by course
        from courses.models import CourseRegistration
        registrations = CourseRegistration.objects.filter(
            student=user.student_profile, status="offered"
        ).select_related("course")

        result = []
        for reg in registrations:
            course = reg.course
            course_qs = qs.filter(session__course=course)
            total = course_qs.count()
            present = course_qs.filter(mark="present").count()
            late = course_qs.filter(mark="late").count()
            absent = course_qs.filter(mark="absent").count()
            pct = round(((present + late) / total * 100), 1) if total else 0

            # Get individual records for this course
            records = [
                {
                    "id": r.id,
                    "session_id": r.session_id,
                    "mark": r.mark,
                    "marked_at": r.marked_at.isoformat() if r.marked_at else None,
                    "is_override": r.is_override,
                }
                for r in course_qs.order_by("-marked_at")[:50]
            ]

            result.append({
                "course_id": course.id,
                "course_code": course.code,
                "course_title": course.title,
                "total": total,
                "present": present,
                "late": late,
                "absent": absent,
                "percentage": pct,
                "eligible": pct >= course.attendance_threshold,
                "threshold": course.attendance_threshold,
                "records": records,
            })

        return Response(result)

    @action(detail=True, methods=["post"])
    def override(self, request, pk=None):
        record = self.get_object()
        record.mark = request.data.get("mark", record.mark)
        record.is_override = True
        record.override_reason = request.data.get("reason", "")
        record.save()
        return Response(AttendanceRecordSerializer(record).data)


class FaceTrainingViewSet(viewsets.ModelViewSet):
    serializer_class = FaceTrainingImageSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role == "student":
            return FaceTrainingImage.objects.filter(student=user.student_profile)
        return FaceTrainingImage.objects.all()

    def perform_create(self, serializer):
        serializer.save(student=self.request.user.student_profile)


class FaceImageRegistrationView(generics.CreateAPIView):
    serializer_class = FaceTrainingImageSerializer
    permission_classes = []

    def create(self, request, *args, **kwargs):
        user_id = request.data.get("student_user_id")
        if not user_id:
            return Response({"error": "student_user_id required."}, status=400)
        try:
            profile = StudentProfile.objects.get(user_id=user_id)
        except StudentProfile.DoesNotExist:
            return Response({"error": "Student profile not found."}, status=404)
        image = request.FILES.get("image")
        if not image:
            return Response({"error": "image required."}, status=400)
        obj = FaceTrainingImage.objects.create(student=profile, image=image)
        return Response(FaceTrainingImageSerializer(obj).data, status=201)


class TrainCourseView(viewsets.ViewSet):
    """Train face model for all students enrolled in a course."""
    permission_classes = [IsAuthenticated]

    @action(detail=False, methods=["post"], url_path="course/(?P<course_id>[^/.]+)")
    def train(self, request, course_id=None):
        try:
            result = train_course_model(int(course_id))
            return Response(result)
        except Exception as e:
            return Response({"error": str(e)}, status=500)


class ExternalDeviceFrameView(generics.CreateAPIView):
    """
    Endpoint for external devices (Raspberry Pi, IP cameras) to POST frames.
    Authenticated via a device key in the header: X-Device-Key
    """
    permission_classes = []

    def create(self, request, *args, **kwargs):
        device_key = request.headers.get("X-Device-Key", "")
        expected_key = getattr(settings, "DEVICE_API_KEY", "")
        if not expected_key or device_key != expected_key:
            return Response({"error": "Invalid device key."}, status=403)

        session_id = request.data.get("session_id")
        if not session_id:
            return Response({"error": "session_id required."}, status=400)

        try:
            session = AttendanceSession.objects.get(id=session_id, status="active")
        except AttendanceSession.DoesNotExist:
            return Response({"error": "Active session not found."}, status=404)

        frame = request.FILES.get("frame")
        if not frame:
            return Response({"error": "frame required."}, status=400)

        within_slot = _is_within_timetable(session)
        matched_ids = recognize_faces_for_course(session.course_id, frame.read())

        registered = set(
            CourseRegistration.objects.filter(
                course=session.course, status="offered"
            ).values_list("student_id", flat=True)
        )

        marked = []
        for profile_id in matched_ids:
            if profile_id not in registered:
                continue
            if within_slot:
                _, created = AttendanceRecord.objects.get_or_create(
                    session=session,
                    student_id=profile_id,
                    defaults={"mark": AttendanceRecord.Mark.PRESENT}
                )
                if created:
                    marked.append(profile_id)

        return Response({
            "within_timetable_slot": within_slot,
            "recognized": len(matched_ids),
            "marked": len(marked),
        })
