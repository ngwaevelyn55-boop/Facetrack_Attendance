import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getNotifications, markRead, markAllRead } from "@/api/endpoints";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

type NotifType = "announcement" | "low_attendance" | "approval" | "general";

const TYPE_CONFIG: Record<NotifType, { icon: string; cardCls: string; badgeColor: "green" | "blue" | "red" | "amber" | "gray" }> = {
  low_attendance: { icon: "⚠️", cardCls: "border-amber-300 bg-amber-50/50",  badgeColor: "amber" },
  approval:       { icon: "✅", cardCls: "border-emerald-200 bg-emerald-50/30", badgeColor: "green" },
  announcement:   { icon: "📢", cardCls: "border-indigo-200 bg-indigo-50/30",  badgeColor: "blue"  },
  general:        { icon: "🔔", cardCls: "border-gray-200",                    badgeColor: "gray"  },
};

export default function NotificationsPage() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => getNotifications().then(r => r.data),
  });
  const notifs = data?.results ?? [];
  const unread = notifs.filter(n => !n.is_read).length;

  const readMut    = useMutation({ mutationFn: markRead,    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }) });
  const allReadMut = useMutation({ mutationFn: markAllRead, onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }) });

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold gradient-text">Notifications</h1>
          {unread > 0 && (
            <p className="text-sm text-gray-500 mt-0.5">{unread} unread</p>
          )}
        </div>
        {unread > 0 && (
          <Button size="sm" variant="ghost" onClick={() => allReadMut.mutate()}>
            Mark all read
          </Button>
        )}
      </div>

      <div className="space-y-2">
        {notifs.map(n => {
          const cfg = TYPE_CONFIG[n.type as NotifType] ?? TYPE_CONFIG.general;
          return (
            <Card
              key={n.id}
              className={`transition-opacity ${n.is_read ? "opacity-60" : cfg.cardCls}`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex gap-3 flex-1 min-w-0">
                  {/* Icon */}
                  <span className="text-xl shrink-0 mt-0.5">{cfg.icon}</span>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <p className="font-semibold text-sm text-gray-800">{n.title}</p>
                      <Badge label={n.type.replace("_", " ")} color={cfg.badgeColor} />
                      {!n.is_read && <Badge label="New" color="blue" />}
                    </div>
                    <p className="text-sm text-gray-600 leading-relaxed">{n.message}</p>
                    <p className="text-xs text-gray-400 mt-1.5">
                      {new Date(n.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>

                {!n.is_read && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => readMut.mutate(n.id)}
                    className="shrink-0"
                  >
                    ✓
                  </Button>
                )}
              </div>
            </Card>
          );
        })}

        {notifs.length === 0 && (
          <div className="text-center py-16">
            <p className="text-4xl mb-3">🔔</p>
            <p className="text-gray-500 font-medium">No notifications yet</p>
            <p className="text-sm text-gray-400 mt-1">You'll be notified about attendance, approvals, and announcements here.</p>
          </div>
        )}
      </div>
    </div>
  );
}
