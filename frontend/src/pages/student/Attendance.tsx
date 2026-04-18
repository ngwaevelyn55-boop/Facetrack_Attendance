import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getAttendanceByCourse } from "@/api/endpoints";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer, BarChart, Bar, XAxis, YAxis } from "recharts";

type Period = "all" | "daily" | "weekly" | "monthly";

const PERIOD_LABELS: Record<Period, string> = {
  all: "All Time",
  daily: "Today",
  weekly: "This Week",
  monthly: "This Month",
};

const MARK_COLORS = { present: "#10b981", late: "#f59e0b", absent: "#ef4444" };

export default function StudentAttendance() {
  const [period, setPeriod] = useState<Period>("all");
  const [selectedCourse, setSelectedCourse] = useState<number | null>(null);

  const { data: courses = [], isLoading } = useQuery<any[]>({
    queryKey: ["attendance-by-course", period],
    queryFn: () => getAttendanceByCourse({ period }).then(r => r.data),
  });

  const selected = selectedCourse
    ? courses.find(c => c.course_id === selectedCourse)
    : null;

  // Overall stats across all courses
  const overall = courses.reduce(
    (acc, c) => ({
      total: acc.total + c.total,
      present: acc.present + c.present,
      late: acc.late + c.late,
      absent: acc.absent + c.absent,
    }),
    { total: 0, present: 0, late: 0, absent: 0 }
  );
  const overallPct = overall.total
    ? Math.round(((overall.present + overall.late) / overall.total) * 100)
    : 0;

  const overallChartData = [
    { name: "Present", value: overall.present },
    { name: "Late",    value: overall.late },
    { name: "Absent",  value: overall.absent },
  ].filter(d => d.value > 0);

  const barData = courses.map(c => ({
    name: c.course_code,
    Present: c.present,
    Late: c.late,
    Absent: c.absent,
  }));

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Hero */}
      <div className="rounded-3xl p-6 text-white" style={{ background: "linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)" }}>
        <h1 className="text-2xl font-extrabold">My Attendance</h1>
        <p className="text-white/70 text-sm mt-1">Track your attendance per course</p>
      </div>

      {/* Period filter */}
      <div className="flex gap-2 flex-wrap">
        {(Object.keys(PERIOD_LABELS) as Period[]).map(p => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
              period === p
                ? "bg-royal text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            {PERIOD_LABELS[p]}
          </button>
        ))}
      </div>

      {isLoading && <p className="text-sm text-gray-400">Loading attendance...</p>}

      {/* Overall summary */}
      {!isLoading && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Total Classes",  value: overall.total,    icon: "📊", bg: "bg-indigo-100",  circle: "bg-indigo-500" },
            { label: "Present",        value: overall.present,  icon: "✅", bg: "bg-emerald-100", circle: "bg-emerald-500" },
            { label: "Late",           value: overall.late,     icon: "⏰", bg: "bg-amber-100",   circle: "bg-amber-500" },
            { label: "Overall %",      value: `${overallPct}%`, icon: overallPct >= 75 ? "🎯" : "⚠️", bg: overallPct >= 75 ? "bg-emerald-100" : "bg-red-100", circle: overallPct >= 75 ? "bg-emerald-500" : "bg-red-500" },
          ].map(c => (
            <Card key={c.label} className="relative overflow-hidden">
              <div className={`absolute -top-4 -right-4 w-20 h-20 rounded-full opacity-10 ${c.circle}`} />
              <div className={`w-10 h-10 rounded-xl ${c.bg} flex items-center justify-center text-xl mb-3`}>{c.icon}</div>
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1">{c.label}</p>
              <p className="text-3xl font-bold text-gray-900">{c.value}</p>
            </Card>
          ))}
        </div>
      )}

      {/* Bar chart across courses */}
      {barData.length > 0 && (
        <Card>
          <h2 className="font-bold text-gray-800 mb-4">Attendance by Course</h2>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={barData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
              <Legend />
              <Bar dataKey="Present" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Late"    fill="#f59e0b" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Absent"  fill="#ef4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      )}

      {/* Per-course cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {courses.map(c => (
          <Card
            key={c.course_id}
            className={`cursor-pointer transition-all hover:shadow-md ${
              selectedCourse === c.course_id ? "ring-2 ring-royal" : ""
            }`}
            onClick={() => setSelectedCourse(selectedCourse === c.course_id ? null : c.course_id)}
          >
            <div className="flex items-start justify-between mb-3">
              <div>
                <p className="font-bold text-gray-800">{c.course_code}</p>
                <p className="text-xs text-gray-500 truncate">{c.course_title}</p>
              </div>
              <div className="text-right">
                <p className={`text-2xl font-bold ${c.percentage >= c.threshold ? "text-emerald" : "text-crimson"}`}>
                  {c.percentage}%
                </p>
                <Badge
                  label={c.eligible ? "Eligible" : "Not Eligible"}
                  color={c.eligible ? "green" : "red"}
                />
              </div>
            </div>

            {/* Mini progress bar */}
            <div className="w-full bg-gray-100 rounded-full h-2 mb-2">
              <div
                className="h-2 rounded-full transition-all"
                style={{
                  width: `${Math.min(c.percentage, 100)}%`,
                  backgroundColor: c.percentage >= c.threshold ? "#10b981" : "#ef4444",
                }}
              />
            </div>
            <div className="flex justify-between text-xs text-gray-400">
              <span>{c.present} present · {c.late} late · {c.absent} absent</span>
              <span>Threshold: {c.threshold}%</span>
            </div>

            {/* Expand indicator */}
            <p className="text-xs text-royal mt-2 text-right">
              {selectedCourse === c.course_id ? "▲ Hide records" : "▼ View records"}
            </p>
          </Card>
        ))}
      </div>

      {/* Expanded course records */}
      {selected && (
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-gray-800">
              {selected.course_code} — Attendance Records
            </h2>
            <div className="flex gap-2">
              {overallChartData.length > 0 && (
                <ResponsiveContainer width={120} height={60}>
                  <PieChart>
                    <Pie
                      data={[
                        { name: "Present", value: selected.present },
                        { name: "Late",    value: selected.late },
                        { name: "Absent",  value: selected.absent },
                      ].filter(d => d.value > 0)}
                      dataKey="value"
                      cx="50%" cy="50%"
                      outerRadius={28}
                    >
                      {["present", "late", "absent"].map(k => (
                        <Cell key={k} fill={MARK_COLORS[k as keyof typeof MARK_COLORS]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ fontSize: 10 }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b border-gray-100">
                  {["Session", "Mark", "Date & Time", "Override"].map(h => (
                    <th key={h} className="pb-2 text-xs font-semibold uppercase tracking-wider text-gray-400">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {selected.records.length === 0 ? (
                  <tr><td colSpan={4} className="py-6 text-center text-gray-400">No records for this period.</td></tr>
                ) : (
                  selected.records.map((r: any, i: number) => (
                    <tr key={r.id} className={`border-b border-gray-50 ${i % 2 === 0 ? "" : "bg-gray-50/50"}`}>
                      <td className="py-2 text-gray-600">#{r.session_id}</td>
                      <td className="py-2">
                        <Badge
                          label={r.mark}
                          color={r.mark === "present" ? "green" : r.mark === "late" ? "amber" : "red"}
                        />
                      </td>
                      <td className="py-2 text-xs text-gray-400">
                        {r.marked_at ? new Date(r.marked_at).toLocaleString() : "—"}
                      </td>
                      <td className="py-2">
                        {r.is_override && <Badge label="Override" color="amber" />}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {!isLoading && courses.length === 0 && (
        <p className="text-sm text-gray-400 text-center py-12">
          No attendance records found for this period.
        </p>
      )}
    </div>
  );
}

