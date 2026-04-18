from django.db import models


class TimetableSlot(models.Model):
    class Day(models.TextChoices):
        MON = "monday", "Monday"
        TUE = "tuesday", "Tuesday"
        WED = "wednesday", "Wednesday"
        THU = "thursday", "Thursday"
        FRI = "friday", "Friday"
        SAT = "saturday", "Saturday"
        SUN = "sunday", "Sunday"

    course = models.ForeignKey(
        "institution.Course", on_delete=models.CASCADE, related_name="timetable_slots"
    )
    lecturer = models.ForeignKey(
        "accounts.User", on_delete=models.SET_NULL, null=True, blank=True,
        related_name="timetable_slots", limit_choices_to={"role": "lecturer"}
    )
    day = models.CharField(max_length=10, choices=Day.choices)
    start_time = models.TimeField()
    end_time = models.TimeField()
    venue = models.CharField(max_length=100, blank=True)

    class Meta:
        ordering = ["day", "start_time"]

    def __str__(self):
        return f"{self.course.code} - {self.day} {self.start_time}"
