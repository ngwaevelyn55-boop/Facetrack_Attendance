import json
from datetime import datetime
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from .models import ChatMessage, LiveSessionParticipant


class LiveSessionConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.session_id = self.scope["url_route"]["kwargs"]["session_id"]
        self.group_name = f"live_session_{self.session_id}"
        self.user = await self._get_user()

        # Access check before accepting
        allowed = await self._check_access()
        if not allowed:
            await self.close(code=4003)
            return

        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

        if self.user and self.user.is_authenticated:
            name = self.user.get_full_name() or self.user.username
            now = datetime.now().strftime("%Y-%m-%dT%H:%M:%S")

            # Broadcast join system message
            await self.channel_layer.group_send(self.group_name, {
                "type": "system_message",
                "event": "join",
                "text": f"{name} joined the session",
                "timestamp": now,
            })

            # Broadcast updated participant list to everyone
            participants = await self._get_participants()
            await self.channel_layer.group_send(self.group_name, {
                "type": "participants_update",
                "participants": participants,
            })

    async def disconnect(self, close_code):
        if self.user and self.user.is_authenticated:
            name = self.user.get_full_name() or self.user.username
            now = datetime.now().strftime("%Y-%m-%dT%H:%M:%S")

            await self.channel_layer.group_send(self.group_name, {
                "type": "system_message",
                "event": "leave",
                "text": f"{name} left the session",
                "timestamp": now,
            })

            # Broadcast updated participant list
            participants = await self._get_participants()
            await self.channel_layer.group_send(self.group_name, {
                "type": "participants_update",
                "participants": participants,
            })

        await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def receive(self, text_data):
        data = json.loads(text_data)
        msg_text = data.get("message", "").strip()
        if not msg_text:
            return
        user = self.user
        if not (user and user.is_authenticated):
            return

        sender_name = user.get_full_name() or user.username
        await self.save_message(user, msg_text)

        await self.channel_layer.group_send(self.group_name, {
            "type": "chat_message",
            "message": msg_text,
            "sender": sender_name,
            "sender_id": user.id,
            "timestamp": datetime.now().strftime("%Y-%m-%dT%H:%M:%S"),
        })

    async def chat_message(self, event):
        await self.send(text_data=json.dumps({**event, "kind": "message"}))

    async def system_message(self, event):
        await self.send(text_data=json.dumps({**event, "kind": "system"}))

    async def participants_update(self, event):
        await self.send(text_data=json.dumps({**event, "kind": "participants"}))

    @database_sync_to_async
    def _check_access(self):
        """Returns True if the user is allowed to join this session."""
        from django.contrib.auth.models import AnonymousUser
        user = self.user
        if not user or isinstance(user, AnonymousUser) or not user.is_authenticated:
            return False
        try:
            from live_sessions.models import LiveSession
            session = LiveSession.objects.select_related("course", "lecturer").get(
                id=self.session_id
            )
        except LiveSession.DoesNotExist:
            return False

        # Admin always allowed
        if user.role == "super_admin":
            return True

        # Lecturer — only the session's own lecturer
        if user.role == "lecturer":
            return session.lecturer_id == user.id

        # Student — must be registered for the course
        if user.role == "student":
            from courses.models import CourseRegistration
            return CourseRegistration.objects.filter(
                student=user.student_profile,
                course=session.course,
                status="offered"
            ).exists()

        return False

    @database_sync_to_async
    def save_message(self, user, message):
        ChatMessage.objects.create(
            session_id=self.session_id, sender=user, message=message
        )

    @database_sync_to_async
    def _get_participants(self):
        parts = LiveSessionParticipant.objects.filter(
            session_id=self.session_id
        ).select_related("student").order_by("joined_at")
        return [
            {
                "user_id": p.student.id,
                "name": p.student.get_full_name() or p.student.username,
                "username": p.student.username,
            }
            for p in parts
        ]

    @database_sync_to_async
    def _get_user(self):
        from urllib.parse import parse_qs
        from django.contrib.auth.models import AnonymousUser
        try:
            query_string = self.scope.get("query_string", b"").decode()
            params = parse_qs(query_string)
            token = params.get("token", [None])[0]
            if not token:
                return AnonymousUser()
            from rest_framework_simplejwt.tokens import AccessToken
            from django.contrib.auth import get_user_model
            access = AccessToken(token)
            return get_user_model().objects.get(id=access["user_id"])
        except Exception:
            return AnonymousUser()
