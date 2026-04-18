from rest_framework import viewsets
from rest_framework.views import APIView
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import Notification
from .serializers import NotificationSerializer


class NotificationViewSet(viewsets.ModelViewSet):
    serializer_class = NotificationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Notification.objects.filter(recipient=self.request.user)

    @action(detail=True, methods=["post"])
    def mark_read(self, request, pk=None):
        notif = self.get_object()
        notif.is_read = True
        notif.save()
        return Response({"status": "read"})

    @action(detail=False, methods=["post"])
    def mark_all_read(self, request):
        self.get_queryset().update(is_read=True)
        return Response({"status": "all read"})


class SendNotificationView(APIView):
    """Lecturers/admins send notifications to course students."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        from courses.models import CourseRegistration

        course_id = request.data.get("course_id")
        title = request.data.get("title")
        message = request.data.get("message")
        notif_type = request.data.get("type", "announcement")

        if not all([course_id, title, message]):
            return Response({"error": "course_id, title, message required."}, status=400)

        student_ids = CourseRegistration.objects.filter(
            course_id=course_id, status="offered"
        ).values_list("student__user_id", flat=True)

        notifications = [
            Notification(recipient_id=uid, title=title, message=message, type=notif_type)
            for uid in student_ids
        ]
        Notification.objects.bulk_create(notifications)
        return Response({"sent": len(notifications)})
