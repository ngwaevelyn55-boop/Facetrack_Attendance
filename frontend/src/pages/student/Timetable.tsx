import { useQuery } from "@tanstack/react-query";
import { getTimetable, getMyRegistrations } from "@/api/endpoints";
import { Card } from "@/components/ui/Card";

const DAYS = ["monday","tuesday","wednesday","thursday","friday","saturday","sunday"];

const DAY_STYLES = [
  { bg: "bg-blue-50",   border: "border-blue-200",   text: "text-blue-800",   time: "text-blue-600"   },
  { bg: "bg-purple-50", border: "border-purple-200",  text: "text-purple-800", time: "text-purple-600" },
  { bg: "bg-emerald-50",border: "border-emerald-200", text: "text-emerald-800",time: "text-emerald-600"},
  { bg: "bg-amber-50",  border: "border-amber-200",   text: "text-amber-800",  time: "text-amber-600"  },
  { bg: "bg-rose-50",   border: "border-rose-200",    text: "text-rose-800",   time: "text-rose-600"   },
  { bg: "bg-teal-50",   border: "border-teal-200",    text: "text-teal-800",   time: "text-teal-600"   },
  { bg: "bg-orange-50", border: "border-orange-200",  text: "text-orange-800", time: "text-orange-600" },
];

export default function StudentTimetable() {
  const { data: timetableData } = useQuery({
    queryKey: ["timetable"],
    queryFn: () => getTimetable().then(r => r.data),
  });
  const { data: regsData } = useQuery({
    queryKey: ["my-regs"],
    queryFn: () => getMyRegistrations().then(r => r.data),
  });

  const regs = regsData?.results ?? [];
  const registeredCourseIds = new Set(
    regs.filter(r => r.status === "offered").map(r => r.course)
  );

  // Only show slots for registered courses
  const mySlots = (timetableData?.results ?? []).filter(
    (s: any) => registeredCourseIds.has(s.course)
  );

  const getCourseLabel = (courseId: number) => {
    const reg = regs.find(r => r.course === courseId);
    return reg
      ? `${reg.course_detail?.code} — ${reg.course_detail?.title}`
      : `Course #${courseId}`;
  };

  const hasAnyClass = mySlots.length > 0;

  return (
    <div className="space-y-4 max-w-4xl">
      <div
        className="rounded-3xl p-6 text-white"
        style={{ background: "linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)" }}
      >
        <h1 className="text-2xl font-extrabold">My Timetable</h1>
        <p className="text-white/70 text-sm mt-1">Your personalised weekly schedule</p>
      </div>

      {!hasAnyClass && (
        <p className="text-sm text-gray-400 text-center py-12">
          No timetable slots for your registered courses yet.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4">
        {DAYS.map((day, di) => {
          const style = DAY_STYLES[di % DAY_STYLES.length];
          const daySlots = mySlots
            .filter((s: any) => s.day === day)
            .sort((a: any, b: any) => a.start_time.localeCompare(b.start_time));

          if (daySlots.length === 0) return null;

          return (
            <Card key={day}>
              <h2 className="font-bold text-gray-800 capitalize mb-3 flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${style.bg.replace("bg-", "bg-").replace("-50", "-400")}`} />
                {day}
              </h2>
              <div className="space-y-2">
                {daySlots.map((s: any) => (
                  <div
                    key={s.id}
                    className={`flex items-start gap-4 p-3 rounded-xl border ${style.bg} ${style.border}`}
                  >
                    {/* Time */}
                    <div className="shrink-0 text-center min-w-[80px]">
                      <p className={`text-xs font-mono font-bold ${style.time}`}>
                        {s.start_time?.slice(0, 5)}
                      </p>
                      <p className="text-xs text-gray-400">to</p>
                      <p className={`text-xs font-mono font-bold ${style.time}`}>
                        {s.end_time?.slice(0, 5)}
                      </p>
                    </div>

                    {/* Divider */}
                    <div className={`w-px self-stretch ${style.border} border-l`} />

                    {/* Course info */}
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-bold ${style.text} truncate`}>
                        {getCourseLabel(s.course)}
                      </p>

                      <div className="flex items-center gap-3 mt-1 flex-wrap">
                        {/* Lecturer */}
                        {s.lecturer_name && (
                          <span className="flex items-center gap-1 text-xs text-gray-600">
                            <span>👤</span>
                            <span>{s.lecturer_name}</span>
                          </span>
                        )}
                        {/* Venue */}
                        {s.venue && (
                          <span className="flex items-center gap-1 text-xs text-gray-500">
                            <span>📍</span>
                            <span>{s.venue}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

