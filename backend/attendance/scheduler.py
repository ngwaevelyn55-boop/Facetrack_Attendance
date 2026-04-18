"""
APScheduler-based auto attendance manager.
Runs every minute, checks timetable slots, auto-starts/stops sessions.
"""
import logging
from datetime import datetime

logger = logging.getLogger(__name__)


def check_and_manage_sessions():
    """
    Called every minute by APScheduler.
    - Opens sessions for courses whose timetable slot just started (if auto_start_attendance=True)
    - Locks sessions for courses whose timetable slot just ended
    """
    try:
        from django.utils import timezone
        from timetable.models import TimetableSlot
        from attendance.models import AttendanceSession
        from institution.models import Course

        now = timezone.now()
        day_name = now.strftime("%A").lower()
        current_time = now.time()

        # ── Auto-start: slots that are currently active ──────────────────────
        active_slots = TimetableSlot.objects.filter(
            day=day_name,
            start_time__lte=current_time,
            end_time__gt=current_time,
            course__auto_start_attendance=True,
        ).select_related("course", "lecturer")

        for slot in active_slots:
            # Only create if no active session exists for this course today
            existing = AttendanceSession.objects.filter(
                course=slot.course,
                status=AttendanceSession.Status.ACTIVE,
                started_at__date=now.date(),
            ).exists()

            if not existing:
                session = AttendanceSession.objects.create(
                    course=slot.course,
                    lecturer=slot.lecturer,
                    status=AttendanceSession.Status.ACTIVE,
                    auto_started=True,
                    timetable_slot=slot,
                )
                logger.info(f"Auto-started session {session.id} for {slot.course.code}")

                # Notify lecturer
                if slot.lecturer:
                    from notifications.models import Notification
                    Notification.objects.create(
                        recipient=slot.lecturer,
                        title="Attendance Session Started",
                        message=f"Attendance for {slot.course.code} has been automatically started.",
                        type=Notification.Type.ANNOUNCEMENT,
                    )

        # ── Auto-lock: sessions whose slot has ended ─────────────────────────
        sessions_to_lock = AttendanceSession.objects.filter(
            status=AttendanceSession.Status.ACTIVE,
            auto_started=True,
            started_at__date=now.date(),
        ).select_related("timetable_slot", "course")

        for session in sessions_to_lock:
            slot = session.timetable_slot
            if slot and slot.end_time <= current_time:
                session.status = AttendanceSession.Status.LOCKED
                session.ended_at = now
                session.save()
                logger.info(f"Auto-locked session {session.id} for {session.course.code}")

                # Mark absent for registered students not yet recorded
                from courses.models import CourseRegistration
                from attendance.models import AttendanceRecord
                from accounts.models import StudentProfile

                registered = CourseRegistration.objects.filter(
                    course=session.course, status="offered"
                ).values_list("student_id", flat=True)

                already_marked = AttendanceRecord.objects.filter(
                    session=session
                ).values_list("student_id", flat=True)

                absent_ids = set(registered) - set(already_marked)
                AttendanceRecord.objects.bulk_create([
                    AttendanceRecord(
                        session=session,
                        student_id=sid,
                        mark=AttendanceRecord.Mark.ABSENT,
                    )
                    for sid in absent_ids
                ])

                # Trigger low attendance warnings after auto-lock
                from attendance.warnings import check_and_warn_low_attendance
                check_and_warn_low_attendance(session)

    except Exception as e:
        logger.error(f"Scheduler error: {e}")


def start_scheduler():
    from apscheduler.schedulers.background import BackgroundScheduler
    from apscheduler.triggers.interval import IntervalTrigger

    scheduler = BackgroundScheduler()
    scheduler.add_job(
        check_and_manage_sessions,
        trigger=IntervalTrigger(minutes=1),
        id="attendance_manager",
        replace_existing=True,
    )
    scheduler.start()
    logger.info("Attendance scheduler started.")
    return scheduler
