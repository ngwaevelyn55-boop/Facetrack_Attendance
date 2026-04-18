from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import StudentProfile, LecturerProfile

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name", "role", "is_approved", "phone", "profile_photo"]
        read_only_fields = ["is_approved"]


class StudentRegisterSerializer(serializers.ModelSerializer):
    matric_number = serializers.CharField(write_only=True)
    department_id = serializers.IntegerField(write_only=True)
    faculty_id = serializers.IntegerField(write_only=True)
    level_id = serializers.IntegerField(write_only=True)
    password = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ["username", "email", "first_name", "last_name", "phone",
                  "password", "matric_number", "department_id", "faculty_id", "level_id"]

    def validate(self, attrs):
        from institution.models import Department, Level
        dept_id = attrs.get("department_id")
        faculty_id = attrs.get("faculty_id")
        level_id = attrs.get("level_id")

        try:
            dept = Department.objects.get(id=dept_id)
        except Department.DoesNotExist:
            raise serializers.ValidationError({"department_id": "Department not found."})

        if dept.faculty_id != faculty_id:
            raise serializers.ValidationError({"department_id": "Department does not belong to the selected faculty."})

        try:
            level = Level.objects.get(id=level_id)
        except Level.DoesNotExist:
            raise serializers.ValidationError({"level_id": "Level not found."})

        if level.department_id != dept_id:
            raise serializers.ValidationError({"level_id": "Level does not belong to the selected department."})

        return attrs

    def create(self, validated_data):
        matric = validated_data.pop("matric_number")
        dept_id = validated_data.pop("department_id")
        faculty_id = validated_data.pop("faculty_id")
        level_id = validated_data.pop("level_id")
        password = validated_data.pop("password")
        user = User(**validated_data, role=User.Role.STUDENT, is_approved=False)
        user.set_password(password)
        user.save()
        StudentProfile.objects.create(
            user=user, matric_number=matric,
            department_id=dept_id, faculty_id=faculty_id, level_id=level_id
        )
        return user


class LecturerRegisterSerializer(serializers.ModelSerializer):
    staff_id = serializers.CharField(write_only=True)
    faculty_id = serializers.IntegerField(write_only=True)
    password = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ["username", "email", "first_name", "last_name", "phone",
                  "password", "staff_id", "faculty_id"]

    def create(self, validated_data):
        staff_id = validated_data.pop("staff_id")
        faculty_id = validated_data.pop("faculty_id")
        password = validated_data.pop("password")
        user = User(**validated_data, role=User.Role.LECTURER, is_approved=True)
        user.set_password(password)
        user.save()
        LecturerProfile.objects.create(user=user, staff_id=staff_id, faculty_id=faculty_id)
        return user


class StudentProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = StudentProfile
        fields = "__all__"


class LecturerProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = LecturerProfile
        fields = "__all__"
