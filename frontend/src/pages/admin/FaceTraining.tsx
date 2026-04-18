import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { getCourses, getCourseEnrolledStudents } from "@/api/endpoints";
import { unwrap } from "@/api/utils";
import api from "@/api/client";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { BackButton } from "@/components/ui/BackButton";

interface EnrolledStudent { profile_id:number; matric_number:string; name:string; email:string; face_photos:number; ready_for_training:boolean; }
interface EnrolledData { course_code:string; course_title:string; total:number; students:EnrolledStudent[]; }

export default function FaceTraining() {
  const [results,    setResults]    = useState<Record<number,{trained:number;skipped:number;error?:string}>>({});
  const [training,   setTraining]   = useState<number|null>(null);
  const [viewCourse, setViewCourse] = useState<number|null>(null);

  const { data: coursesRaw } = useQuery({ queryKey: ["courses"], queryFn: () => getCourses().then(r => r.data) });
  const courses = unwrap(coursesRaw ?? []) as any[];

  const { data: enrolledData, isLoading: enrolledLoading } = useQuery<EnrolledData>({
    queryKey: ["enrolled-students", viewCourse],
    queryFn: () => getCourseEnrolledStudents(viewCourse!).then(r => r.data),
    enabled: !!viewCourse,
  });

  const trainMut = useMutation({
    mutationFn: (courseId: number) => api.post(`/attendance/train/course/${courseId}/`).then(r => r.data),
    onSuccess: (data, courseId) => { setResults(p => ({ ...p, [courseId]: data })); setTraining(null); },
    onError: (e: any, courseId) => { setResults(p => ({ ...p, [courseId]: { trained:0, skipped:0, error: e.response?.data?.error||"Training failed." } })); setTraining(null); },
  });

  const readyCount    = enrolledData?.students.filter(s => s.ready_for_training).length ?? 0;
  const notReadyCount = (enrolledData?.total ?? 0) - readyCount;

  return (
    <div className="space-y-6 max-w-5xl">
      <BackButton to="/admin" label="Back to Dashboard" />
      <div className="rounded-3xl p-6 text-white" style={{ background: "linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)" }}>
        <h1 className="text-2xl font-extrabold">Face Model Training</h1>
        <p className="text-white/70 text-sm mt-1">Train recognition models per course. Only enrolled students with uploaded photos are included.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {courses.map((course: any) => {
          const result = results[course.id];
          const isTraining = training === course.id;
          return (
            <Card key={course.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-gray-800">{course.code}</p>
                  <p className="text-sm text-gray-500 truncate">{course.title}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{course.credit_units} units</p>
                </div>
                <div className="flex flex-col gap-2 shrink-0">
                  <Button size="sm" onClick={() => { setTraining(course.id); trainMut.mutate(course.id); }} disabled={isTraining}>
                    {isTraining ? "Training…" : "Train Model"}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setViewCourse(viewCourse===course.id ? null : course.id)}>
                    {viewCourse===course.id ? "Hide" : "View Students"}
                  </Button>
                </div>
              </div>

              {result && (
                <div className={`mt-3 p-3 rounded-xl text-xs font-semibold ${result.error ? "bg-red-50 border border-red-200 text-red-600" : "bg-emerald-50 border border-emerald-200 text-emerald-700"}`}>
                  {result.error ? `⚠ ${result.error}` : `✓ ${result.trained} student${result.trained!==1?"s":""} trained${result.skipped>0?`, ${result.skipped} skipped`:""}`}
                </div>
              )}

              {viewCourse===course.id && (
                <div className="mt-3 border-t border-gray-100 pt-3">
                  {enrolledLoading ? <p className="text-xs text-gray-400">Loading…</p> : enrolledData ? (
                    <>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs font-semibold text-gray-600">{enrolledData.total} enrolled</p>
                        <div className="flex gap-1">
                          <Badge label={`${readyCount} ready`} color="green" />
                          {notReadyCount>0 && <Badge label={`${notReadyCount} no photos`} color="amber" />}
                        </div>
                      </div>
                      <div className="space-y-1 max-h-56 overflow-y-auto">
                        {enrolledData.students.map((s, i) => (
                          <div key={s.profile_id} className={`flex items-center justify-between p-2 rounded-lg text-xs ${i%2===0?"bg-gray-50":""}`}>
                            <div>
                              <p className="font-semibold text-gray-700">{s.name}</p>
                              <p className="text-gray-400 font-mono">{s.matric_number}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`font-semibold ${s.face_photos>0?"text-emerald-600":"text-gray-400"}`}>{s.face_photos} photos</span>
                              {s.ready_for_training ? <Badge label="Ready" color="green" /> : <Badge label="No photos" color="amber" />}
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : null}
                </div>
              )}
            </Card>
          );
        })}
        {courses.length===0 && <p className="text-sm text-gray-400 col-span-2 text-center py-8">No courses found.</p>}
      </div>
    </div>
  );
}

