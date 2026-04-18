import { useQuery } from "@tanstack/react-query";
import { getMyRegistrations, getNotifications, getAttendanceByCourse } from "@/api/endpoints";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Link } from "react-router-dom";
import { useAuth } from "@/store/authContext";

const STAT_CARDS = [
  { key: "courses", label: "Registered Courses",  icon: "📚", iconBg: "bg-violet-100",  iconColor: "text-violet-600",  circle: "bg-violet-500"  },
  { key: "credits", label: "Credit Load",          icon: "⭐", iconBg: "bg-cyan-100",    iconColor: "text-cyan-600",    circle: "bg-cyan-500"    },
  { key: "notifs",  label: "Unread Notifications", icon: "🔔", iconBg: "bg-pink-100",    iconColor: "text-pink-600",    circle: "bg-pink-500"    },
];

export default function StudentDashboard() {
  const { user } = useAuth();
  const { data: regsData }        = useQuery({ queryKey: ["my-regs"],       queryFn: () => getMyRegistrations().then(r => r.data) });
  const { data: notifsData }      = useQuery({ queryKey: ["notifications"], queryFn: () => getNotifications().then(r => r.data) });
  const { data: attendanceCourses } = useQuery<any[]>({ queryKey: ["attendance-by-course", "all"], queryFn: () => getAttendanceByCourse({}).then(r => r.data) });

  const regs    = regsData?.results ?? [];
  const notifs  = notifsData?.results ?? [];
  const offered = regs.filter(r => r.status === "offered");

  // Courses below warning threshold
  const atRisk = (attendanceCourses ?? []).filter(c => !c.eligible && c.total > 0);
  const unread  = notifs.filter(n => !n.is_read).length;
  const totalCredits = offered.reduce((sum, r) => sum + (r.course_detail?.credit_units ?? 0), 0);
  const stats = [offered.length, totalCredits, unread];

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Low attendance alert banner */}
      {atRisk.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex items-start gap-3">
          <span className="text-2xl shrink-0">⚠️</span>
          <div className="flex-1">
            <p className="font-bold text-amber-800 text-sm">Low Attendance Warning</p>
            <p className="text-amber-700 text-xs mt-0.5">
              You are below the exam eligibility threshold in {atRisk.length} course{atRisk.length !== 1 ? "s" : ""}:
            </p>
            <div className="flex flex-wrap gap-2 mt-2">
              {atRisk.map((c: any) => (
                <span key={c.course_id} className="bg-amber-100 text-amber-800 text-xs font-semibold px-2 py-1 rounded-lg border border-amber-200">
                  {c.course_code} — {c.percentage}%
                </span>
              ))}
            </div>
            <Link to="/student/attendance" className="text-xs text-amber-700 underline mt-2 inline-block">
              View attendance details →
            </Link>
          </div>
        </div>
      )}

      {/* Hero */}
      <div className="rounded-3xl p-6 text-white" style={{ background: "linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)" }}>
        <h1 className="text-2xl font-extrabold">Hello, {user?.first_name} 👋</h1>
        <p className="text-white/70 text-sm mt-1">Here's your academic overview for today</p>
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

      {/* Courses */}
      <Card>
        <h2 className="font-bold text-gray-800 mb-4">My Courses</h2>
        <div className="space-y-2">
          {offered.length === 0 && <p className="text-sm text-gray-400 text-center py-6">No registered courses yet.</p>}
          {offered.map(r => (
            <div key={r.id} className="flex items-center justify-between py-3 px-4 rounded-xl bg-gray-50 hover:bg-indigo-50/50 border border-gray-100 transition-colors">
              <div>
                <p className="text-sm font-semibold text-gray-800">
                  {r.course_detail?.code} — {r.course_detail?.title}
                </p>
                <p className="text-xs text-gray-400 mt-0.5">{r.course_detail?.credit_units} credit units</p>
              </div>
              {r.is_cross_department && <Badge label="Cross-dept" color="amber" />}
            </div>
          ))}
        </div>
      </Card>

      {/* Notifications */}
      <Card>
        <h2 className="font-bold text-gray-800 mb-4">Recent Notifications</h2>
        <div className="space-y-2">
          {notifs.length === 0 && <p className="text-sm text-gray-400 text-center py-6">No notifications.</p>}
          {notifs.slice(0, 5).map(n => (
            <div key={n.id} className={`p-4 rounded-xl border transition-colors ${n.is_read ? "bg-gray-50 border-gray-100" : "bg-indigo-50 border-indigo-200"}`}>
              <p className="text-sm font-semibold text-gray-800">{n.title}</p>
              <p className="text-xs text-gray-500 mt-1">{n.message}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

