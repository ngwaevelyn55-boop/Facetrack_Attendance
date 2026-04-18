from django.db import models


class AttendanceSession(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        LOCKED = "locked", "Locked"

    course = models.ForeignKey("institution.Course", on_delete=models.CASCADE, related_name="sessions")
    lecturer = models.ForeignKey(
        "accounts.User", on_delete=models.SET_NULL, null=True, blank=True, related_name="sessions"
    )
    started_at = models.DateTimeField(auto_now_add=True)
    ended_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.ACTIVE)
    auto_started = models.BooleanField(default=False)  # True if started by scheduler
    timetable_slot = models.ForeignKey(
        "timetable.TimetableSlot", on_delete=models.SET_NULL, null=True, blank=True,
        related_name="sessions"
    )

    class Meta:
        ordering = ["-started_at"]

    def __str__(self):
        return f"{self.course.code} - {self.started_at.date()}"


class AttendanceRecord(models.Model):
    class Mark(models.TextChoices):
        PRESENT = "present", "Present"
        LATE = "late", "Late"
        ABSENT = "absent", "Absent"

    session = models.ForeignKey(AttendanceSession, on_delete=models.CASCADE, related_name="records")
    student = models.ForeignKey("accounts.StudentProfile", on_delete=models.CASCADE, related_name="attendance")
    mark = models.CharField(max_length=10, choices=Mark.choices, default=Mark.ABSENT)
    marked_at = models.DateTimeField(auto_now_add=True)
    is_override = models.BooleanField(default=False)
    override_reason = models.TextField(blank=True)

    class Meta:
        unique_together = ("session", "student")
        ordering = ["-marked_at"]

    def __str__(self):
        return f"{self.student.matric_number} - {self.mark}"


class FaceTrainingImage(models.Model):
    """Stores face images used to train department models."""
    student = models.ForeignKey("accounts.StudentProfile", on_delete=models.CASCADE, related_name="face_images")
    image = models.ImageField(upload_to="face_training/")
    uploaded_at = models.DateTimeField(auto_now_add=True)


class StudentPresenceLog(models.Model):
    """
    Tracks when a student was first and last detected in a session.
    Used to calculate presence duration for Present/Late/Absent determination.
    """
    session = models.ForeignKey(AttendanceSession, on_delete=models.CASCADE, related_name="presence_logs")
    student = models.ForeignKey("accounts.StudentProfile", on_delete=models.CASCADE, related_name="presence_logs")
    first_seen = models.DateTimeField(auto_now_add=True)
    last_seen = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("session", "student")

    @property
    def minutes_present(self):
        delta = self.last_seen - self.first_seen
        return int(delta.total_seconds() / 60)
