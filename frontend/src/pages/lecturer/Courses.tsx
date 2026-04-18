import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getCourses, setCourseAutoStart } from "@/api/endpoints";
import { unwrap } from "@/api/utils";
import api from "@/api/client";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Link } from "react-router-dom";
import { useState } from "react";

const inputCls="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all";

export default function LecturerCourses() {
  const qc=useQueryClient();
  const [notifCourse,setNotifCourse]=useState<number|null>(null);
  const [notifForm,setNotifForm]=useState({title:"",message:""});
  const [sent,setSent]=useState(false);
  const { data:coursesRaw }=useQuery({ queryKey:["courses"], queryFn:()=>getCourses().then(r=>r.data) });
  const courses=unwrap(coursesRaw??[]) as any[];
  const sendMut=useMutation({ mutationFn:(data:object)=>api.post("/notifications/send/",data), onSuccess:()=>{ setSent(true); setNotifCourse(null); setNotifForm({title:"",message:""}); } });
  const autoStartMut=useMutation({ mutationFn:({id,value}:{id:number;value:boolean})=>setCourseAutoStart(id,value), onSuccess:()=>qc.invalidateQueries({queryKey:["courses"]}) });

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <div className="rounded-3xl p-6 text-white flex-1 mr-4" style={{background:"linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)"}}>
          <h1 className="text-2xl font-extrabold">My Courses</h1>
          <p className="text-white/70 text-sm mt-1">Manage your assigned courses</p>
        </div>
        <Link to="/lecturer/scanner"><Button>📷 Scanner</Button></Link>
      </div>
      {sent&&<div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3"><p className="text-sm text-emerald-700 font-semibold">✓ Notification sent.</p></div>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {courses.map(course=>(
          <Card key={course.id}>
            <div className="flex items-start justify-between">
              <div>
                <p className="font-bold text-gray-800">{course.code}</p>
                <p className="text-sm text-gray-500">{course.title}</p>
                <p className="text-xs text-gray-400 mt-1">{course.credit_units} units</p>
              </div>
              <Badge label={course.is_compulsory?"Compulsory":"Elective"} color={course.is_compulsory?"blue":"gray"}/>
            </div>
            <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-700">Auto-start attendance</p>
                <p className="text-xs text-gray-400">Starts/stops with timetable slot</p>
              </div>
              <button onClick={()=>autoStartMut.mutate({id:course.id,value:!course.auto_start_attendance})} disabled={autoStartMut.isPending} className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${course.auto_start_attendance?"bg-emerald-500":"bg-gray-200"}`}>
                <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${course.auto_start_attendance?"translate-x-6":"translate-x-1"}`}/>
              </button>
            </div>
            <div className="mt-3">
              {notifCourse===course.id?(
                <div className="space-y-2">
                  <input className={inputCls} placeholder="Notification title" value={notifForm.title} onChange={e=>setNotifForm(p=>({...p,title:e.target.value}))}/>
                  <textarea className={inputCls} placeholder="Message" rows={2} value={notifForm.message} onChange={e=>setNotifForm(p=>({...p,message:e.target.value}))}/>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={()=>sendMut.mutate({course_id:course.id,...notifForm})} disabled={sendMut.isPending}>Send</Button>
                    <Button size="sm" variant="ghost" onClick={()=>setNotifCourse(null)}>Cancel</Button>
                  </div>
                </div>
              ):(
                <Button size="sm" variant="outline" onClick={()=>{ setNotifCourse(course.id); setSent(false); }}>🔔 Notify Students</Button>
              )}
            </div>
          </Card>
        ))}
        {courses.length===0&&<p className="text-sm text-gray-400 col-span-2 text-center py-8">No courses assigned yet.</p>}
      </div>
    </div>
  );
}

