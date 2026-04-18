from django.db import models


class Notification(models.Model):
    class Type(models.TextChoices):
        ANNOUNCEMENT = "announcement", "Announcement"
        LOW_ATTENDANCE = "low_attendance", "Low Attendance"
        APPROVAL = "approval", "Approval"
        GENERAL = "general", "General"

    recipient = models.ForeignKey("accounts.User", on_delete=models.CASCADE, related_name="notifications")
    title = models.CharField(max_length=200)
    message = models.TextField()
    type = models.CharField(max_length=20, choices=Type.choices, default=Type.GENERAL)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.recipient.username}: {self.title}"
