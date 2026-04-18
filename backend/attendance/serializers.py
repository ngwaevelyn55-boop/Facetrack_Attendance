from rest_framework import serializers
from .models import AttendanceSession, AttendanceRecord, FaceTrainingImage


class AttendanceSessionSerializer(serializers.ModelSerializer):
    course_code = serializers.CharField(source="course.code", read_only=True)
    course_title = serializers.CharField(source="course.title", read_only=True)
    lecturer_name = serializers.SerializerMethodField()

    class Meta:
        model = AttendanceSession
        fields = [
            "id", "course", "course_code", "course_title",
            "lecturer", "lecturer_name",
            "started_at", "ended_at", "status",
            "auto_started", "timetable_slot",
        ]
        read_only_fields = ["lecturer", "started_at", "status", "auto_started"]

    def get_lecturer_name(self, obj):
        if obj.lecturer:
            return obj.lecturer.get_full_name() or obj.lecturer.username
        return None


class AttendanceRecordSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source="student.user.get_full_name", read_only=True)
    matric_number = serializers.CharField(source="student.matric_number", read_only=True)

    class Meta:
        model = AttendanceRecord
        fields = [
            "id", "session", "student", "student_name", "matric_number",
            "mark", "marked_at", "is_override", "override_reason",
        ]
        read_only_fields = ["marked_at"]


class FaceTrainingImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = FaceTrainingImage
        fields = ["id", "student", "image", "uploaded_at"]
        read_only_fields = ["student", "uploaded_at"]
