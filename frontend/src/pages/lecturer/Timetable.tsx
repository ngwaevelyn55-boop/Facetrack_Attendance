import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getTimetable, getDepartments, getLevels, getCourses } from "@/api/endpoints";
import { unwrap, courseId } from "@/api/utils";
import { Card } from "@/components/ui/Card";

const DAYS = ["monday","tuesday","wednesday","thursday","friday","saturday","sunday"];

const DAY_STYLES = [
  { bg:"bg-blue-50",   border:"border-blue-200",   text:"text-blue-800",   time:"text-blue-600"   },
  { bg:"bg-purple-50", border:"border-purple-200",  text:"text-purple-800", time:"text-purple-600" },
  { bg:"bg-emerald-50",border:"border-emerald-200", text:"text-emerald-800",time:"text-emerald-600"},
  { bg:"bg-amber-50",  border:"border-amber-200",   text:"text-amber-800",  time:"text-amber-600"  },
  { bg:"bg-rose-50",   border:"border-rose-200",    text:"text-rose-800",   time:"text-rose-600"   },
  { bg:"bg-teal-50",   border:"border-teal-200",    text:"text-teal-800",   time:"text-teal-600"   },
  { bg:"bg-orange-50", border:"border-orange-200",  text:"text-orange-800", time:"text-orange-600" },
];

const selectCls = "bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400 transition-all";

export default function LecturerTimetable() {
  const [filterDept, setFilterDept]     = useState<number | "">("");
  const [filterLevel, setFilterLevel]   = useState<number | "">("");
  const [filterCourse, setFilterCourse] = useState<number | "">("");

  // Cascading filter data
  const { data: deptsRaw } = useQuery({
    queryKey: ["departments"],
    queryFn: () => getDepartments().then(r => r.data),
  });
  const { data: levelsRaw } = useQuery({
    queryKey: ["levels", filterDept],
    queryFn: () => getLevels(filterDept as number).then(r => r.data),
    enabled: !!filterDept,
  });
  const { data: coursesRaw } = useQuery({
    queryKey: ["courses"],
    queryFn: () => getCourses().then(r => r.data),
  });

  const departments = unwrap(deptsRaw ?? []);
  const levels      = unwrap(levelsRaw ?? []);
  const allCourses  = unwrap(coursesRaw ?? []) as any[];

  // Filter courses by dept/level for the course dropdown
  const filteredCourses = allCourses.filter(c => {
    if (filterDept && c.department !== Number(filterDept)) return false;
    if (filterLevel && c.level !== Number(filterLevel)) return false;
    return true;
  });

  // Build query params
  const params: Record<string, number> = {};
  if (filterDept)   params.department = Number(filterDept);
  if (filterLevel)  params.level      = Number(filterLevel);
  if (filterCourse) params.course     = Number(filterCourse);

  const { data: slotsRaw, isLoading } = useQuery({
    queryKey: ["timetable", filterDept, filterLevel, filterCourse],
    queryFn: () => getTimetable(Object.keys(params).length ? params : undefined).then(r => r.data),
  });

  const slots = unwrap(slotsRaw ?? []) as any[];

  const hasFilters = !!(filterDept || filterLevel || filterCourse);

  return (
    <div className="space-y-4 max-w-5xl">
      <div className="rounded-3xl p-6 text-white" style={{ background: "linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)" }}>
        <h1 className="text-2xl font-extrabold">Timetable</h1>
        <p className="text-white/70 text-sm mt-1">Filter by department, level or course</p>
      </div>

      {/* Filters */}
      <Card>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Department</label>
            <select
              className={selectCls}
              value={filterDept}
              onChange={e => {
                setFilterDept(e.target.value ? Number(e.target.value) : "");
                setFilterLevel("");
                setFilterCourse("");
              }}
            >
              <option value="">All Departments</option>
              {departments.map((d: any) => (
                <option key={d.id} value={d.id}>{d.name} — {d.code}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className={`text-xs font-semibold uppercase tracking-wider ${filterDept ? "text-gray-500" : "text-gray-300"}`}>Level</label>
            <select
              className={selectCls}
              value={filterLevel}
              disabled={!filterDept}
              onChange={e => {
                setFilterLevel(e.target.value ? Number(e.target.value) : "");
                setFilterCourse("");
              }}
            >
              <option value="">{filterDept ? "All Levels" : "Select dept first"}</option>
              {levels.map((l: any) => (
                <option key={l.id} value={l.id}>{l.name} Level</option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Course</label>
            <select
              className={selectCls}
              value={filterCourse}
              onChange={e => setFilterCourse(e.target.value ? Number(e.target.value) : "")}
            >
              <option value="">All Courses</option>
              {filteredCourses.map((c: any) => (
                <option key={c.id} value={c.id}>{courseId(c.code, c.id)} — {c.title}</option>
              ))}
            </select>
          </div>
        </div>

        {hasFilters && (
          <button
            onClick={() => { setFilterDept(""); setFilterLevel(""); setFilterCourse(""); }}
            className="mt-3 text-xs text-indigo-600 hover:underline"
          >
            ✕ Clear filters
          </button>
        )}
      </Card>

      {isLoading && <p className="text-sm text-gray-400">Loading timetable...</p>}

      {!isLoading && slots.length === 0 && (
        <p className="text-sm text-gray-400 text-center py-12">
          No timetable slots found{hasFilters ? " for the selected filters" : ""}.
        </p>
      )}

      {/* Weekly grid */}
      <div className="grid grid-cols-1 gap-4">
        {DAYS.map((day, di) => {
          const style = DAY_STYLES[di % DAY_STYLES.length];
          const daySlots = slots
            .filter((s: any) => s.day === day)
            .sort((a: any, b: any) => a.start_time.localeCompare(b.start_time));

          if (daySlots.length === 0) return null;

          return (
            <Card key={day}>
              <h2 className="font-bold text-gray-800 capitalize mb-3">{day}</h2>
              <div className="space-y-2">
                {daySlots.map((s: any) => (
                  <div key={s.id} className={`flex items-start gap-4 p-3 rounded-xl border ${style.bg} ${style.border}`}>
                    {/* Time */}
                    <div className="shrink-0 text-center min-w-[72px]">
                      <p className={`text-xs font-mono font-bold ${style.time}`}>{s.start_time?.slice(0,5)}</p>
                      <p className="text-xs text-gray-400">to</p>
                      <p className={`text-xs font-mono font-bold ${style.time}`}>{s.end_time?.slice(0,5)}</p>
                    </div>
                    <div className={`w-px self-stretch border-l ${style.border}`} />
                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-bold ${style.text}`}>
                        {courseId(s.course_code, s.course)} — {s.course_title}
                      </p>
                      <div className="flex items-center gap-3 mt-1 flex-wrap text-xs text-gray-500">
                        {s.department_name && <span>🏛 {s.department_name}</span>}
                        {s.level_name && <span>📊 {s.level_name} Level</span>}
                        {s.lecturer_name && <span>👤 {s.lecturer_name}</span>}
                        {s.venue && <span>📍 {s.venue}</span>}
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
