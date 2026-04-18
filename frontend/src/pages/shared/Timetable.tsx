import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getTimetable, getCourses } from "@/api/endpoints";
import { unwrap, courseId } from "@/api/utils";
import api from "@/api/client";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useAuth } from "@/store/authContext";

const DAYS=["monday","tuesday","wednesday","thursday","friday","saturday","sunday"];
const DAY_COLORS=["bg-blue-50 border-blue-200 text-blue-800","bg-purple-50 border-purple-200 text-purple-800","bg-emerald-50 border-emerald-200 text-emerald-800","bg-amber-50 border-amber-200 text-amber-800","bg-rose-50 border-rose-200 text-rose-800","bg-teal-50 border-teal-200 text-teal-800","bg-orange-50 border-orange-200 text-orange-800"];
const selectCls="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all";

export default function TimetablePage() {
  const { user }=useAuth();
  const qc=useQueryClient();
  const [showForm,setShowForm]=useState(false);
  const [form,setForm]=useState({course:"",day:"monday",start_time:"",end_time:"",venue:""});
  const canEdit=user?.role==="super_admin"||user?.role==="lecturer";
  const { data }=useQuery({ queryKey:["timetable"], queryFn:()=>getTimetable().then(r=>r.data) });
  const { data:coursesRaw }=useQuery({ queryKey:["courses"], queryFn:()=>getCourses().then(r=>r.data), enabled:canEdit });
  const courses=unwrap(coursesRaw??[]);
  const createMut=useMutation({ mutationFn:()=>api.post("/timetable/slots/",{...form,course:Number(form.course)}), onSuccess:()=>{ qc.invalidateQueries({queryKey:["timetable"]}); setShowForm(false); setForm({course:"",day:"monday",start_time:"",end_time:"",venue:""}); } });
  const deleteMut=useMutation({ mutationFn:(id:number)=>api.delete(`/timetable/slots/${id}/`), onSuccess:()=>qc.invalidateQueries({queryKey:["timetable"]}) });
  const allSlots=data?.results??[];

  return (
    <div className="space-y-4 max-w-4xl">
      <div className="flex items-center justify-between">
        <div className="rounded-3xl p-6 text-white flex-1 mr-4" style={{background:"linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)"}}>
          <h1 className="text-2xl font-extrabold">Timetable</h1>
        </div>
        {canEdit&&<Button variant={showForm?"ghost":"primary"} size="sm" onClick={()=>setShowForm(p=>!p)}>{showForm?"Cancel":"+ Add Slot"}</Button>}
      </div>
      {showForm&&canEdit&&(
        <Card>
          <h2 className="font-bold text-gray-800 mb-3">New Timetable Slot</h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Course</label>
              <select className={selectCls} value={form.course} onChange={e=>setForm(p=>({...p,course:e.target.value}))}>
                <option value="">Select course</option>
                {courses?.map(c=><option key={c.id} value={c.id}>{courseId(c.code, c.id)} — {c.title}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Day</label>
              <select className={selectCls} value={form.day} onChange={e=>setForm(p=>({...p,day:e.target.value}))}>
                {DAYS.map(d=><option key={d} value={d} className="capitalize">{d}</option>)}
              </select>
            </div>
            <Input label="Start Time" type="time" value={form.start_time} onChange={e=>setForm(p=>({...p,start_time:e.target.value}))}/>
            <Input label="End Time" type="time" value={form.end_time} onChange={e=>setForm(p=>({...p,end_time:e.target.value}))}/>
            <Input label="Venue" value={form.venue} onChange={e=>setForm(p=>({...p,venue:e.target.value}))} className="col-span-2"/>
          </div>
          <Button className="mt-4" onClick={()=>createMut.mutate()} disabled={!form.course||!form.start_time||!form.end_time||createMut.isPending}>Save Slot</Button>
        </Card>
      )}
      <div className="grid grid-cols-1 gap-4">
        {DAYS.map((day,di)=>{
          const daySlots=allSlots.filter(s=>s.day===day).sort((a,b)=>a.start_time.localeCompare(b.start_time));
          return (
            <Card key={day}>
              <h2 className="font-bold text-gray-800 capitalize mb-3">{day}</h2>
              {daySlots.length===0?<p className="text-sm text-gray-400">No classes</p>:(
                <div className="space-y-2">
                  {daySlots.map(s=>(
                    <div key={s.id} className={`flex items-center justify-between p-3 rounded-xl border ${DAY_COLORS[di%DAY_COLORS.length]}`}>
                      <div className="flex items-center gap-4">
                        <span className="text-xs font-mono font-semibold shrink-0">{s.start_time} – {s.end_time}</span>
                        <span className="text-sm font-semibold">{s.course_code ? courseId(s.course_code, s.course) : `Course #${s.course}`}</span>
                        {s.course_title && <span className="text-xs text-gray-500 truncate">{s.course_title}</span>}
                        {s.lecturer_name && <span className="text-xs opacity-70">👤 {s.lecturer_name}</span>}
                        {s.venue&&<span className="text-xs opacity-70">📍 {s.venue}</span>}
                      </div>
                      {canEdit&&<Button size="sm" variant="danger" onClick={()=>deleteMut.mutate(s.id)}>✕</Button>}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

