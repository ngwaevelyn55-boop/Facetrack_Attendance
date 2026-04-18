from django.db import models


class CourseRegistration(models.Model):
    """Tracks which courses a student has selected for a semester."""

    class Status(models.TextChoices):
        OFFERED = "offered", "Offered"
        DROPPED = "dropped", "Dropped"

    student = models.ForeignKey(
        "accounts.StudentProfile", on_delete=models.CASCADE, related_name="registrations"
    )
    course = models.ForeignKey(
        "institution.Course", on_delete=models.CASCADE, related_name="registrations"
    )
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.OFFERED)
    is_cross_department = models.BooleanField(default=False)
    registered_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("student", "course")

    def __str__(self):
        return f"{self.student.matric_number} → {self.course.code}"
