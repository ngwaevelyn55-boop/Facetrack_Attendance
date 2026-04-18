from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.exceptions import AuthenticationFailed
from audit.models import AuditLog


class AuditedTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)

        if not self.user.is_approved:
            raise AuthenticationFailed(
                "Your account is pending admin approval. You will be notified once approved."
            )

        AuditLog.objects.create(
            user=self.user,
            action=AuditLog.Action.LOGIN,
            resource="auth",
            detail=f"User {self.user.username} logged in",
        )
        return data


class AuditedTokenObtainPairView(TokenObtainPairView):
    serializer_class = AuditedTokenObtainPairSerializer
