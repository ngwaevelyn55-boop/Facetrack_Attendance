/**
 * Shared chat UI used by both lecturer and student live session pages.
 */
import { useRef, useEffect } from "react";
import { useAuth } from "@/store/authContext";

export interface ChatMessage {
  kind: "message" | "system" | "participants";
  // message fields
  sender?: string;
  sender_id?: number;
  message?: string;
  timestamp?: string;
  // system fields
  text?: string;
  event?: "join" | "leave";
  // from history API
  sender_name?: string;
  sent_at?: string;
  // participants update
  participants?: { user_id: number; name: string; username: string }[];
}

interface Props {
  messages: ChatMessage[];
  chatInput: string;
  onInputChange: (v: string) => void;
  onSend: () => void;
  height?: string;
}

function formatTime(iso?: string) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export function ChatBox({ messages, chatInput, onInputChange, onSend, height = "h-72" }: Props) {
  const { user } = useAuth();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="flex flex-col gap-2">
      <div className={`${height} overflow-y-auto space-y-2 p-3 bg-gray-50 rounded-xl border border-gray-100`}>
        {messages.map((m, i) => {
          // System message (join/leave)
          if (m.kind === "system" || (!m.kind && !m.sender && m.text)) {
            return (
              <div key={i} className="flex items-center justify-center">
                <span className={`text-xs px-3 py-1 rounded-full font-medium ${
                  m.event === "join" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                }`}>
                  {m.text} · {formatTime(m.timestamp)}
                </span>
              </div>
            );
          }

          // Chat message
          const senderName = m.sender || m.sender_name || "Unknown";
          const time = formatTime(m.timestamp || m.sent_at);
          const isOwn = user && m.sender_id === user.id;

          return (
            <div key={i} className={`flex flex-col ${isOwn ? "items-end" : "items-start"}`}>
              <div className="flex items-baseline gap-2 mb-0.5">
                <span className={`text-xs font-semibold ${isOwn ? "text-royal" : "text-charcoal"}`}>
                  {isOwn ? "You" : senderName}
                </span>
                {time && <span className="text-xs text-gray-400">{time}</span>}
              </div>
              <div className={`max-w-xs px-3 py-2 rounded-2xl text-sm ${
                isOwn
                  ? "bg-royal text-white rounded-tr-sm"
                  : "bg-white border border-gray-200 text-gray-800 rounded-tl-sm"
              }`}>
                {m.message}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <div className="flex gap-2">
        <input
          className="flex-1 bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-royal focus:border-royal transition-all"
          placeholder="Type a message…"
          value={chatInput}
          onChange={e => onInputChange(e.target.value)}
          onKeyDown={e => e.key === "Enter" && onSend()}
        />
        <button
          onClick={onSend}
          disabled={!chatInput.trim()}
          className="bg-royal text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          Send
        </button>
      </div>
    </div>
  );
}
