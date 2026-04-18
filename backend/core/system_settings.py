"""
Singleton system settings model.
Only one row ever exists (id=1). Use SystemSettings.get() to access.
"""
from django.db import models


class SystemSettings(models.Model):
    # ── Attendance presence ───────────────────────────────────────────────────
    min_attendance_minutes = models.PositiveIntegerField(
        default=60,
        help_text="Minimum minutes a student must be detected to count as Present."
    )
    late_threshold_minutes = models.PositiveIntegerField(
        default=30,
        help_text="If detected for at least this many minutes but less than min_attendance_minutes, mark as Late."
    )
    session_grace_period_minutes = models.PositiveIntegerField(
        default=10,
        help_text="Minutes after timetable slot end during which attendance can still be marked."
    )

    # ── Eligibility ───────────────────────────────────────────────────────────
    default_attendance_threshold_pct = models.PositiveIntegerField(
        default=75,
        help_text="Default minimum attendance % for exam eligibility (applied to new courses)."
    )

    # ── Face recognition ──────────────────────────────────────────────────────
    face_recognition_tolerance = models.FloatField(
        default=0.5,
        help_text="dlib face comparison tolerance. Lower = stricter (0.4–0.6 recommended)."
    )
    face_recognition_model = models.CharField(
        max_length=20,
        default="hog",
        choices=[("hog", "HOG (faster, CPU)"), ("cnn", "CNN (more accurate, GPU)")],
        help_text="Face detection model. Use HOG for CPU-only servers."
    )

    # ── Course / department defaults ──────────────────────────────────────────
    default_max_credit_load = models.PositiveIntegerField(
        default=24,
        help_text="Default max credit load applied to new levels."
    )
    default_auto_start_attendance = models.BooleanField(
        default=False,
        help_text="Default auto-start attendance setting for new courses."
    )
    default_allow_interdepartmental = models.BooleanField(
        default=False,
        help_text="Default cross-department course selection for new departments."
    )

    # ── Notifications ─────────────────────────────────────────────────────────
    low_attendance_warning_pct = models.PositiveIntegerField(
        default=60,
        help_text="Send low-attendance warning notification when student drops below this %."
    )

    class Meta:
        verbose_name = "System Settings"
        verbose_name_plural = "System Settings"

    def __str__(self):
        return "System Settings"

    @classmethod
    def get(cls):
        """Always returns the singleton settings object."""
        obj, _ = cls.objects.get_or_create(id=1)
        return obj

    def save(self, *args, **kwargs):
        self.id = 1  # enforce singleton
        super().save(*args, **kwargs)
