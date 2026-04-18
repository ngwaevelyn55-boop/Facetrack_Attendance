"""
Low attendance warning system.
Called after a session is locked (manual or auto).
Checks every enrolled student's attendance % for the course
and sends a notification if they've dropped below the configured threshold.
"""
import logging

logger = logging.getLogger(__name__)


def check_and_warn_low_attendance(session):
    """
    After a session is locked, recalculate attendance % for every
    registered student in the course and send a warning notification
    if their % has dropped below the system warning threshold.

    Only sends a warning if:
    - The student hasn't already received a warning for this course
      at the same or lower percentage (avoids spam).
    - Their % is below the configured low_attendance_warning_pct.
    """
    try:
        from system_settings.models import SystemSettings
        from courses.models import CourseRegistration
        from attendance.models import AttendanceSession, AttendanceRecord
        from notifications.models import Notification

        cfg = SystemSettings.get()
        warning_pct = cfg.low_attendance_warning_pct
        course = session.course

        # Total locked sessions for this course
        total_sessions = AttendanceSession.objects.filter(
            course=course, status="locked"
        ).count()

        if total_sessions == 0:
            return

        registrations = CourseRegistration.objects.filter(
            course=course, status="offered"
        ).select_related("student__user")

        for reg in registrations:
            student = reg.student
            user = student.user

            attended = AttendanceRecord.objects.filter(
                session__course=course,
                student=student,
                mark__in=["present", "late"],
            ).count()

            pct = round((attended / total_sessions) * 100, 1)

            if pct < warning_pct:
                # Check if we already sent a warning at this level or lower
                # to avoid spamming the same message repeatedly
                existing = Notification.objects.filter(
                    recipient=user,
                    type=Notification.Type.LOW_ATTENDANCE,
                    message__contains=course.code,
                ).order_by("-created_at").first()

                # Extract previous % from existing notification if any
                already_warned_at_same_or_lower = False
                if existing:
                    try:
                        # Message format: "...currently at X.X%..."
                        import re
                        match = re.search(r"currently at ([\d.]+)%", existing.message)
                        if match:
                            prev_pct = float(match.group(1))
                            # Only re-warn if % has dropped further (at least 5% lower)
                            if pct >= prev_pct - 5:
                                already_warned_at_same_or_lower = True
                    except Exception:
                        pass

                if not already_warned_at_same_or_lower:
                    Notification.objects.create(
                        recipient=user,
                        title=f"⚠️ Low Attendance — {course.code}",
                        message=(
                            f"Your attendance for {course.code} ({course.title}) is "
                            f"currently at {pct}%, which is below the warning threshold "
                            f"of {warning_pct}%. "
                            f"You need at least {course.attendance_threshold}% to be "
                            f"eligible for the exam. "
                            f"Please attend upcoming classes."
                        ),
                        type=Notification.Type.LOW_ATTENDANCE,
                    )
                    logger.info(
                        f"Low attendance warning sent to {user.username} "
                        f"for {course.code} ({pct}%)"
                    )

    except Exception as e:
        logger.error(f"check_and_warn_low_attendance error: {e}")
