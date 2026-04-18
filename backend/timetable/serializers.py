from rest_framework import serializers
from .models import TimetableSlot


class TimetableSlotSerializer(serializers.ModelSerializer):
    course_code  = serializers.CharField(source="course.code",  read_only=True)
    course_title = serializers.CharField(source="course.title", read_only=True)
    department_id   = serializers.IntegerField(source="course.department_id", read_only=True)
    department_name = serializers.CharField(source="course.department.name", read_only=True)
    level_id   = serializers.IntegerField(source="course.level_id", read_only=True)
    level_name = serializers.CharField(source="course.level.name", read_only=True)
    lecturer_name = serializers.SerializerMethodField()

    class Meta:
        model = TimetableSlot
        fields = [
            "id", "course", "course_code", "course_title",
            "department_id", "department_name",
            "level_id", "level_name",
            "lecturer", "lecturer_name",
            "day", "start_time", "end_time", "venue",
        ]

    def get_lecturer_name(self, obj):
        if obj.lecturer:
            return obj.lecturer.get_full_name() or obj.lecturer.username
        return None
