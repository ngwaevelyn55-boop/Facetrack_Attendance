from django.db import models


class SystemSettings(models.Model):
    # ── Attendance presence ───────────────────────────────────────────────────
    min_attendance_minutes = models.PositiveIntegerField(
        default=45,
        help_text="Minimum minutes detected to count as Present."
    )
    late_threshold_minutes = models.PositiveIntegerField(
        default=15,
        help_text="Detected for at least this many minutes but less than min → Late."
    )
    session_grace_period_minutes = models.PositiveIntegerField(
        default=10,
        help_text="Minutes after slot end during which attendance can still be marked."
    )

    # ── Eligibility ───────────────────────────────────────────────────────────
    default_attendance_threshold_pct = models.PositiveIntegerField(
        default=75,
        help_text="Default minimum attendance % for exam eligibility on new courses."
    )
    low_attendance_warning_pct = models.PositiveIntegerField(
        default=60,
        help_text="Send warning notification when student drops below this %."
    )

    # ── Face recognition ──────────────────────────────────────────────────────
    face_recognition_tolerance = models.FloatField(
        default=0.5,
        help_text="dlib tolerance. Lower = stricter (0.4–0.6 recommended)."
    )
    face_recognition_model = models.CharField(
        max_length=10, default="hog",
        choices=[("hog", "HOG — faster, CPU"), ("cnn", "CNN — accurate, GPU")],
    )

    # ── Defaults for new records ──────────────────────────────────────────────
    default_max_credit_load = models.PositiveIntegerField(
        default=24,
        help_text="Default max credit load for new levels."
    )
    default_auto_start_attendance = models.BooleanField(
        default=False,
        help_text="Default auto-start attendance for new courses."
    )
    default_allow_interdepartmental = models.BooleanField(
        default=False,
        help_text="Default cross-department selection for new departments."
    )

    class Meta:
        verbose_name = "System Settings"
        verbose_name_plural = "System Settings"

    def __str__(self):
        return "System Settings"

    @classmethod
    def get(cls):
        obj, _ = cls.objects.get_or_create(id=1)
        return obj

    def save(self, *args, **kwargs):
        self.id = 1
        super().save(*args, **kwargs)
