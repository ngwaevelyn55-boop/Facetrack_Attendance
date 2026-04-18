from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.utils import timezone
from .models import LiveSession, LiveSessionParticipant, ChatMessage
from .serializers import LiveSessionSerializer, LiveSessionParticipantSerializer, ChatMessageSerializer
from accounts.permissions import IsLecturer


class LiveSessionViewSet(viewsets.ModelViewSet):
    serializer_class = LiveSessionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role == "super_admin":
            return LiveSession.objects.all()
        if user.role == "lecturer":
            return LiveSession.objects.filter(lecturer=user)
        # students see active sessions for their registered courses
        from courses.models import CourseRegistration
        course_ids = CourseRegistration.objects.filter(
            student=user.student_profile, status="offered"
        ).values_list("course_id", flat=True)
        return LiveSession.objects.filter(course_id__in=course_ids, status="active")

    def perform_create(self, serializer):
        serializer.save(lecturer=self.request.user)

    @action(detail=True, methods=["post"])
    def end(self, request, pk=None):
        session = self.get_object()
        # Allow admin or the session's lecturer to end it
        if request.user.role not in ("super_admin",) and session.lecturer != request.user:
            return Response({"error": "Not permitted."}, status=403)
        session.status = LiveSession.Status.ENDED
        session.ended_at = timezone.now()
        session.save()
        return Response({"status": "ended"})

    @action(detail=True, methods=["post"])
    def join(self, request, pk=None):
        session = self.get_object()
        user = request.user

        # Only the session's lecturer or registered students can join
        if user.role == "lecturer":
            if session.lecturer != user:
                return Response({"error": "You are not the lecturer for this session."}, status=403)
        elif user.role == "student":
            from courses.models import CourseRegistration
            is_registered = CourseRegistration.objects.filter(
                student=user.student_profile,
                course=session.course,
                status="offered"
            ).exists()
            if not is_registered:
                return Response({"error": "You are not registered for this course."}, status=403)
        # admin can always join

        LiveSessionParticipant.objects.get_or_create(session=session, student=request.user)
        return Response({"status": "joined"})

    @action(detail=True, methods=["get"])
    def participants(self, request, pk=None):
        session = self.get_object()
        parts = LiveSessionParticipant.objects.filter(
            session=session
        ).select_related("student")
        return Response([
            {
                "user_id": p.student.id,
                "name": p.student.get_full_name() or p.student.username,
                "username": p.student.username,
                "joined_at": p.joined_at.isoformat() if p.joined_at else None,
            }
            for p in parts.order_by("joined_at")
        ])
        session = self.get_object()
        msgs = session.messages.select_related("sender").all()
        # Only return messages since the participant joined (passed as ?since=ISO)
        since = request.query_params.get("since")
        if since:
            from django.utils.dateparse import parse_datetime
            from django.utils.timezone import make_naive
            import datetime
            since_dt = parse_datetime(since)
            if since_dt:
                # Strip timezone info if USE_TZ is False
                if since_dt.tzinfo is not None:
                    since_dt = since_dt.replace(tzinfo=None)
                msgs = msgs.filter(sent_at__gte=since_dt)
        return Response(ChatMessageSerializer(msgs, many=True).data)
