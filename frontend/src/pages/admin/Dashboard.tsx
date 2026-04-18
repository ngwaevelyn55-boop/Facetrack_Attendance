import { useQuery } from "@tanstack/react-query";
import { getUsers, getAuditLogs, getSessions } from "@/api/endpoints";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Link } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

const STAT_CARDS = [
  { key: "users",   label: "Total Users",       icon: "👥", iconBg: "bg-blue-100",   iconColor: "text-blue-600",   circle: "bg-blue-500",   val: (u: any[], _: any[], s: any[]) => u.length },
  { key: "pending", label: "Pending Approvals", icon: "⏳", iconBg: "bg-amber-100",  iconColor: "text-amber-600",  circle: "bg-amber-500",  val: (u: any[]) => u.filter(x => !x.is_approved).length },
  { key: "active",  label: "Active Sessions",   icon: "📡", iconBg: "bg-emerald-100",iconColor: "text-emerald-600",circle: "bg-emerald-500",val: (_: any[], __: any[], s: any[]) => s.filter(x => x.status === "active").length },
  { key: "audit",   label: "Audit Events",      icon: "📋", iconBg: "bg-purple-100", iconColor: "text-purple-600", circle: "bg-purple-500", val: (_: any[], l: any[]) => l.length },
];

const BAR_COLORS = ["#6366f1","#8b5cf6","#ec4899","#06b6d4","#10b981","#f59e0b","#ef4444","#3b82f6"];

export default function AdminDashboard() {
  const { data: usersData }    = useQuery({ queryKey: ["users"],    queryFn: () => getUsers().then(r => r.data) });
  const { data: auditData }    = useQuery({ queryKey: ["audit"],    queryFn: () => getAuditLogs().then(r => r.data) });
  const { data: sessionsData } = useQuery({ queryKey: ["sessions"], queryFn: () => getSessions().then(r => r.data) });

  const users    = usersData?.results ?? [];
  const logs     = auditData?.results ?? [];
  const sessions = sessionsData?.results ?? [];

  const actionCounts = logs.reduce<Record<string, number>>((acc, log) => {
    acc[log.action] = (acc[log.action] || 0) + 1; return acc;
  }, {});
  const chartData = Object.entries(actionCounts).map(([action, count]) => ({ action, count }));

  return (
    <div className="space-y-6 max-w-7xl">
      {/* Hero banner */}
      <div className="rounded-3xl p-6 text-white" style={{ background: "linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)" }}>
        <h1 className="text-2xl font-extrabold">Admin Dashboard</h1>
        <p className="text-white/70 text-sm mt-1">System overview and recent activity</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {STAT_CARDS.map((card) => {
          const value = card.val(users, logs, sessions);
          return (
            <Card key={card.key} className="relative overflow-hidden">
              {/* Decorative circle */}
              <div className={`absolute -top-4 -right-4 w-20 h-20 rounded-full opacity-10 ${card.circle}`} />
              <div className={`w-10 h-10 rounded-xl ${card.iconBg} flex items-center justify-center text-xl mb-3`}>
                <span className={card.iconColor}>{card.icon}</span>
              </div>
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1">{card.label}</p>
              <p className="text-3xl font-bold text-gray-900">{value}</p>
              {card.key === "active" && (value as number) > 0 && (
                <Link to="/admin/scanner" className="text-xs text-indigo-600 hover:underline mt-1 block font-medium">
                  Open scanner →
                </Link>
              )}
            </Card>
          );
        })}
      </div>

      {/* Chart */}
      <Card>
        <h2 className="font-bold text-gray-800 mb-4">Audit Activity Breakdown</h2>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={chartData} barCategoryGap="30%">
            <XAxis dataKey="action" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
            <Tooltip
              contentStyle={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, color: "#1e293b", fontSize: 12 }}
              cursor={{ fill: "rgba(99,102,241,0.06)" }}
            />
            <Bar dataKey="count" radius={[6, 6, 0, 0]}>
              {chartData.map((_, i) => <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </Card>

      {/* Recent logs */}
      <Card>
        <h2 className="font-bold text-gray-800 mb-4">Recent Audit Logs</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b border-gray-100">
                {["User", "Action", "Resource", "Time"].map(h => (
                  <th key={h} className="pb-3 text-xs font-semibold uppercase tracking-wider text-gray-400">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {logs.slice(0, 10).map((log, i) => (
                <tr key={log.id} className={`border-b border-gray-50 tr-hover ${i % 2 === 0 ? "" : "bg-gray-50/50"}`}>
                  <td className="py-3 font-mono text-xs text-gray-500">{log.user_name}</td>
                  <td className="py-3"><Badge label={log.action} color="blue" /></td>
                  <td className="py-3 text-gray-600">{log.resource}</td>
                  <td className="py-3 text-gray-400 text-xs">{new Date(log.timestamp).toLocaleString()}</td>
                </tr>
              ))}
              {logs.length === 0 && <tr><td colSpan={4} className="py-8 text-center text-gray-400">No logs yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

