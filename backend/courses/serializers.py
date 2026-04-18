from rest_framework import serializers
from .models import CourseRegistration
from institution.serializers import CourseSerializer


class CourseRegistrationSerializer(serializers.ModelSerializer):
    course_detail = CourseSerializer(source="course", read_only=True)

    class Meta:
        model = CourseRegistration
        fields = ["id", "student", "course", "course_detail", "status", "is_cross_department", "registered_at"]
        read_only_fields = ["student", "is_cross_department", "registered_at"]
