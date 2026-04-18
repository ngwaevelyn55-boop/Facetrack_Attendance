from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    class Role(models.TextChoices):
        SUPER_ADMIN = "super_admin", "Super Admin"
        LECTURER = "lecturer", "Lecturer"
        STUDENT = "student", "Student"

    role = models.CharField(max_length=20, choices=Role.choices)
    is_approved = models.BooleanField(default=False)
    phone = models.CharField(max_length=20, blank=True)
    profile_photo = models.ImageField(upload_to="profiles/", blank=True, null=True)

    class Meta:
        ordering = ["username"]

    def __str__(self):
        return f"{self.username} ({self.role})"


class StudentProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="student_profile")
    department = models.ForeignKey(
        "institution.Department", on_delete=models.SET_NULL, null=True
    )
    faculty = models.ForeignKey(
        "institution.Faculty", on_delete=models.SET_NULL, null=True
    )
    level = models.ForeignKey(
        "institution.Level", on_delete=models.SET_NULL, null=True
    )
    matric_number = models.CharField(max_length=20, unique=True)
    face_encodings = models.JSONField(default=list, blank=True)  # stored face vectors

    def __str__(self):
        return self.matric_number


class LecturerProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="lecturer_profile")
    faculty = models.ForeignKey(
        "institution.Faculty", on_delete=models.SET_NULL, null=True
    )
    staff_id = models.CharField(max_length=20, unique=True)
    can_edit_timetable = models.BooleanField(default=False)

    def __str__(self):
        return self.staff_id
