import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getLiveSessions, joinLiveSession } from "@/api/endpoints";
import api from "@/api/client";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ChatBox, type ChatMessage } from "@/components/ui/ChatBox";

interface Participant { user_id: number; name: string; username: string; }

export default function StudentLiveSessions() {
  const qc = useQueryClient();
  const [activeSession, setActiveSession] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [chatInput, setChatInput] = useState("");
  const wsRef = useRef<WebSocket | null>(null);

  const { data } = useQuery({
    queryKey: ["live-sessions"],
    queryFn: () => getLiveSessions().then(r => r.data),
  });

  const joinMut = useMutation({
    mutationFn: joinLiveSession,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["live-sessions"] }),
  });

  const joinChat = async (id: number) => {
    joinMut.mutate(id);
    setActiveSession(id);

    // Local ISO string (no Z) to match server's naive datetime
    const now = new Date();
    const joinedAt = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}T${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}:${String(now.getSeconds()).padStart(2,'0')}`;

    // Messages only from join time onwards
    const { data: history } = await api.get(
      `/live-sessions/${id}/messages/?since=${encodeURIComponent(joinedAt)}`
    );
    setMessages(history.map((m: any) => ({
      kind: "message" as const,
      sender: m.sender_name,
      sender_id: m.sender,
      message: m.message,
      timestamp: m.sent_at,
    })));

    // Load initial participant list
    const { data: parts } = await api.get(`/live-sessions/${id}/participants/`);
    setParticipants(parts);

    wsRef.current?.close();
    const ws = new WebSocket(
      `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}/ws/live-sessions/${id}/?token=${token}`
    );
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.kind === "participants") {
        setParticipants(msg.participants ?? []);
      } else {
        setMessages(prev => [...prev, msg]);
      }
    };
    ws.onclose = (e) => {
      if (e.code === 4003) {
        setActiveSession(null);
        alert("Access denied: you are not registered for this course.");
      }
    };
    wsRef.current = ws;
  };

  useEffect(() => () => wsRef.current?.close(), []);

  const sendMessage = () => {
    if (chatInput.trim() && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ message: chatInput }));
      setChatInput("");
    }
  };

  const sessions = data?.results ?? [];

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="rounded-3xl p-6 text-white"
        style={{ background: "linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)" }}>
        <h1 className="text-2xl font-extrabold">Live Sessions</h1>
        <p className="text-white/70 text-sm mt-1">Join an active class session</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Session list */}
        <Card>
          <h2 className="font-bold text-gray-800 mb-3">Available Sessions</h2>
          {sessions.length === 0 && (
            <p className="text-sm text-gray-400">No active sessions right now.</p>
          )}
          <div className="space-y-2">
            {sessions.map((s: any) => (
              <div key={s.id}
                className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-100 hover:bg-indigo-50/50 transition-colors">
                <div>
                  <p className="text-sm font-semibold text-gray-800">{s.title}</p>
                  <p className="text-xs text-gray-400">{s.participant_count} participants</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge label={s.status} color="green" />
                  <Button size="sm" onClick={() => joinChat(s.id)} disabled={activeSession === s.id}>
                    {activeSession === s.id ? "Joined" : "Join"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Chat + participants */}
        {activeSession && (
          <div className="space-y-4">
            {/* Participant list */}
            <Card>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-bold text-gray-800">Participants</h2>
                <span className="text-xs bg-indigo-100 text-indigo-700 font-semibold px-2 py-0.5 rounded-full">
                  {participants.length} online
                </span>
              </div>
              {participants.length === 0 ? (
                <p className="text-sm text-gray-400">No participants yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {participants.map(p => (
                    <div key={p.user_id}
                      className="flex items-center gap-1.5 bg-gray-50 border border-gray-100 rounded-full px-3 py-1">
                      <div className="w-5 h-5 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-white text-[10px] font-bold">
                        {p.name[0]?.toUpperCase()}
                      </div>
                      <span className="text-xs font-medium text-gray-700">{p.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Chat */}
            <Card>
              <h2 className="font-bold text-gray-800 mb-3">Chat — Session #{activeSession}</h2>
              <ChatBox
                messages={messages}
                chatInput={chatInput}
                onInputChange={setChatInput}
                onSend={sendMessage}
              />
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
