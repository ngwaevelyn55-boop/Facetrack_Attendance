import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getAvailableCourses, registerCourse, dropCourse, restoreCourse } from "@/api/endpoints";
import { courseId } from "@/api/utils";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useState } from "react";

type CourseRow = { id:number;code:string;title:string;credit_units:number;is_compulsory:boolean;department_name:string;level_name:string;is_own_level:boolean;is_cross_dept:boolean;registration_id:number|null;status:"offered"|"dropped"|null; };

const tabCls=(active:boolean)=>`px-4 py-1.5 rounded-full text-sm font-semibold transition-all ${active?"bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md":"bg-white text-gray-600 border border-gray-200 hover:border-indigo-300"}`;

export default function StudentCourses() {
  const qc = useQueryClient();
  const [error,setError]=useState("");
  const [filter,setFilter]=useState<"all"|"registered"|"available">("all");
  const { data:courses=[],isLoading } = useQuery<CourseRow[]>({ queryKey:["available-courses"], queryFn:()=>getAvailableCourses().then(r=>r.data) });
  const invalidate=()=>qc.invalidateQueries({queryKey:["available-courses"]});
  const registerMut=useMutation({mutationFn:registerCourse,onSuccess:()=>{invalidate();setError("");},onError:(e:any)=>setError(e.response?.data?.detail||"Could not register.")});
  const dropMut=useMutation({mutationFn:dropCourse,onSuccess:invalidate});
  const restoreMut=useMutation({mutationFn:restoreCourse,onSuccess:()=>{invalidate();setError("");},onError:(e:any)=>setError(e.response?.data?.error||"Could not restore.")});
  const offered=courses.filter(c=>c.status==="offered");
  const dropped=courses.filter(c=>c.status==="dropped");
  const unregistered=courses.filter(c=>c.status===null);
  const totalCredits=offered.reduce((s,c)=>s+c.credit_units,0);
  const filtered=filter==="registered"?[...offered,...dropped]:filter==="available"?unregistered:courses;
  const byLevel=filtered.reduce<Record<string,CourseRow[]>>((acc,c)=>{const k=`${c.level_name} Level${c.is_cross_dept?` (${c.department_name})`:""}`;if(!acc[k])acc[k]=[];acc[k].push(c);return acc;},{});

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="rounded-3xl p-6 text-white" style={{background:"linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)"}}>
        <h1 className="text-2xl font-extrabold">Course Selection</h1>
        <p className="text-white/70 text-sm mt-1">{offered.length} registered · {totalCredits} credit units</p>
      </div>
      {error&&<div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3"><p className="text-sm text-red-600">{error}</p></div>}
      <div className="flex gap-2 flex-wrap">
        {(["all","registered","available"] as const).map(f=>(
          <button key={f} onClick={()=>setFilter(f)} className={tabCls(filter===f)}>
            {f==="all"?`All (${courses.length})`:f==="registered"?`Registered (${offered.length+dropped.length})`:`Available (${unregistered.length})`}
          </button>
        ))}
      </div>
      {isLoading&&<p className="text-sm text-gray-400">Loading courses…</p>}
      {Object.entries(byLevel).map(([levelLabel,levelCourses])=>(
        <div key={levelLabel}>
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">{levelLabel}</h2>
          <div className="space-y-2">
            {levelCourses.map(c=>(
              <Card key={c.id} className={`flex items-center justify-between gap-4 py-3 ${c.status==="dropped"?"opacity-60":""}`}>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-indigo-600">{courseId(c.code, c.id)}</span>
                    <span className="font-semibold text-sm text-gray-800">{c.title}</span>
                    {c.is_compulsory&&<Badge label="Compulsory" color="blue"/>}
                    {c.is_cross_dept&&<Badge label="Cross-dept" color="amber"/>}
                    {c.status==="dropped"&&<Badge label="Dropped" color="red"/>}
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5">{c.credit_units} credit unit{c.credit_units!==1?"s":""}</p>
                </div>
                <div className="shrink-0">
                  {c.status==="offered"&&<Button size="sm" variant="danger" onClick={()=>dropMut.mutate(c.registration_id!)} disabled={dropMut.isPending}>Drop</Button>}
                  {c.status==="dropped"&&<Button size="sm" variant="secondary" onClick={()=>restoreMut.mutate(c.registration_id!)} disabled={restoreMut.isPending}>Restore</Button>}
                  {c.status===null&&<Button size="sm" onClick={()=>registerMut.mutate(c.id)} disabled={registerMut.isPending}>Add</Button>}
                </div>
              </Card>
            ))}
          </div>
        </div>
      ))}
      {!isLoading&&Object.keys(byLevel).length===0&&<p className="text-sm text-gray-400 text-center py-8">No courses found.</p>}
    </div>
  );
}

