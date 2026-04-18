from django.db import models


class Faculty(models.Model):
    name = models.CharField(max_length=100, unique=True)
    code = models.CharField(max_length=10, unique=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Department(models.Model):
    faculty = models.ForeignKey(Faculty, on_delete=models.CASCADE, related_name="departments")
    name = models.CharField(max_length=100)
    code = models.CharField(max_length=10)
    allow_interdepartmental_courses = models.BooleanField(default=False)
    face_model_path = models.CharField(max_length=255, blank=True)

    class Meta:
        unique_together = ("faculty", "code")
        ordering = ["name"]

    def __str__(self):
        return f"{self.code} - {self.name}"


class Level(models.Model):
    department = models.ForeignKey(Department, on_delete=models.CASCADE, related_name="levels")
    name = models.CharField(max_length=20)
    max_credit_load = models.PositiveIntegerField(default=24)

    class Meta:
        unique_together = ("department", "name")
        ordering = ["name"]

    def __str__(self):
        return f"{self.department.code} - {self.name}L"


class Course(models.Model):
    department = models.ForeignKey(Department, on_delete=models.CASCADE, related_name="courses")
    level = models.ForeignKey(Level, on_delete=models.CASCADE, related_name="courses")
    title = models.CharField(max_length=200)
    code = models.CharField(max_length=20, unique=True)
    credit_units = models.PositiveIntegerField(default=3)
    is_compulsory = models.BooleanField(default=True)
    lecturer = models.ForeignKey(
        "accounts.User", on_delete=models.SET_NULL, null=True, blank=True,
        related_name="assigned_courses", limit_choices_to={"role": "lecturer"}
    )
    attendance_threshold = models.PositiveIntegerField(
        default=75,
        help_text="Minimum attendance % required for exam eligibility"
    )
    auto_start_attendance = models.BooleanField(
        default=False,
        help_text="Automatically start/stop attendance sessions based on timetable"
    )

    class Meta:
        ordering = ["code"]

    def __str__(self):
        return f"{self.code} - {self.title}"
