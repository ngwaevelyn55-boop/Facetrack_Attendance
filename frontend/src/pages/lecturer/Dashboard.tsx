import { useQuery } from "@tanstack/react-query";
import { getSessions, getCourses } from "@/api/endpoints";
import { unwrap, courseId } from "@/api/utils";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { useAuth } from "@/store/authContext";

const STAT_CARDS = [
  { key: "courses", label: "Assigned Courses", icon: "📚", iconBg: "bg-indigo-100", iconColor: "text-indigo-600", circle: "bg-indigo-500" },
  { key: "active",  label: "Active Sessions",  icon: "📡", iconBg: "bg-emerald-100",iconColor: "text-emerald-600",circle: "bg-emerald-500" },
  { key: "total",   label: "Total Sessions",   icon: "📊", iconBg: "bg-purple-100", iconColor: "text-purple-600", circle: "bg-purple-500" },
];

export default function LecturerDashboard() {
  const { user } = useAuth();
  const { data: sessionsData } = useQuery({ queryKey: ["sessions"], queryFn: () => getSessions().then(r => r.data) });
  const { data: coursesRaw }   = useQuery({ queryKey: ["courses"],  queryFn: () => getCourses().then(r => r.data) });
  const courses  = unwrap(coursesRaw ?? []);
  const sessions = sessionsData?.results ?? [];
  const active   = sessions.filter(s => s.status === "active");
  const stats    = [courses?.length ?? 0, active.length, sessions.length];

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Hero */}
      <div className="rounded-3xl p-6 text-white" style={{ background: "linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)" }}>
        <h1 className="text-2xl font-extrabold">Welcome back, {user?.first_name} 👋</h1>
        <p className="text-white/70 text-sm mt-1">Here's what's happening with your classes today</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {STAT_CARDS.map((card, i) => (
          <Card key={card.key} className="relative overflow-hidden">
            <div className={`absolute -top-4 -right-4 w-20 h-20 rounded-full opacity-10 ${card.circle}`} />
            <div className={`w-10 h-10 rounded-xl ${card.iconBg} flex items-center justify-center text-xl mb-3`}>
              <span className={card.iconColor}>{card.icon}</span>
            </div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1">{card.label}</p>
            <p className="text-3xl font-bold text-gray-900">{stats[i]}</p>
          </Card>
        ))}
      </div>

      {/* Assigned courses */}
      <Card>
        <h2 className="font-bold text-gray-800 mb-4">My Courses</h2>
        {courses.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-6">
            No courses assigned yet. Ask your admin to assign you to a course via the timetable.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(courses as any[]).map((c: any) => (
              <div key={c.id} className="flex items-start gap-3 p-3 rounded-xl bg-indigo-50/50 border border-indigo-100">
                <div className="w-9 h-9 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold text-xs shrink-0">
                  {courseId(c.code, c.id)}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-800 truncate">{c.title}</p>
                  <p className="text-xs text-gray-500">{courseId(c.code, c.id)} · {c.credit_units} units</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Recent sessions */}
      <Card>
        <h2 className="font-bold text-gray-800 mb-4">Recent Sessions</h2>
        <div className="space-y-2">
          {sessions.length === 0 && <p className="text-sm text-gray-400 text-center py-6">No sessions yet.</p>}
          {sessions.slice(0, 5).map(s => (
            <div key={s.id} className="flex items-center justify-between py-3 px-4 rounded-xl bg-gray-50 hover:bg-indigo-50/50 border border-gray-100 transition-colors">
              <div>
                <p className="text-sm font-semibold text-gray-800">Session #{s.id}</p>
                <p className="text-xs text-gray-400 mt-0.5">{new Date(s.started_at).toLocaleString()}</p>
              </div>
              <Badge label={s.status} color={s.status === "active" ? "green" : "gray"} />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

