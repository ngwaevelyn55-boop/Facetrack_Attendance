from rest_framework import serializers
from .models import LiveSession, LiveSessionParticipant, ChatMessage


class ChatMessageSerializer(serializers.ModelSerializer):
    sender_name = serializers.SerializerMethodField()
    sent_at = serializers.DateTimeField(format="iso-8601")

    class Meta:
        model = ChatMessage
        fields = ["id", "sender", "sender_name", "message", "sent_at"]

    def get_sender_name(self, obj):
        return obj.sender.get_full_name() or obj.sender.username


class LiveSessionParticipantSerializer(serializers.ModelSerializer):
    class Meta:
        model = LiveSessionParticipant
        fields = "__all__"


class LiveSessionSerializer(serializers.ModelSerializer):
    participant_count = serializers.IntegerField(source="participants.count", read_only=True)

    class Meta:
        model = LiveSession
        fields = "__all__"
        read_only_fields = ["lecturer", "started_at", "status"]
