import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getSessions, createSession, lockSession, getRecords, attendanceExcelUrl, attendancePdfUrl, getCourses } from "@/api/endpoints";
import { unwrap } from "@/api/utils";
import { courseId } from "@/api/utils";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Link } from "react-router-dom";

const selectCls="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all";

export default function LecturerAttendance() {
  const qc=useQueryClient();
  const [selectedSession,setSelectedSession]=useState<number|null>(null);
  const [selectedCourse,setSelectedCourse]=useState<number|"">("");
  const { data:sessionsData }=useQuery({ queryKey:["sessions"], queryFn:()=>getSessions().then(r=>r.data) });
  const { data:coursesRaw }=useQuery({ queryKey:["courses"], queryFn:()=>getCourses().then(r=>r.data) });
  const courses=unwrap(coursesRaw??[]);
  const { data:recordsData }=useQuery({ queryKey:["records",selectedSession], queryFn:()=>getRecords(selectedSession!).then(r=>r.data), enabled:!!selectedSession });
  const createMut=useMutation({ mutationFn:()=>createSession({course:selectedCourse as number}), onSuccess:()=>qc.invalidateQueries({queryKey:["sessions"]}) });
  const lockMut=useMutation({ mutationFn:lockSession, onSuccess:()=>qc.invalidateQueries({queryKey:["sessions"]}) });
  const sessions=sessionsData?.results??[];
  const records=recordsData?.results??[];

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <div className="rounded-3xl p-6 text-white flex-1 mr-4" style={{background:"linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)"}}>
          <h1 className="text-2xl font-extrabold">Attendance Management</h1>
          <p className="text-white/70 text-sm mt-1">Start sessions and review records</p>
        </div>
        <Link to="/lecturer/scanner"><Button>📷 Scanner</Button></Link>
      </div>
      <Card>
        <h2 className="font-bold text-gray-800 mb-3">Start New Session</h2>
        <div className="flex gap-3 items-end">
          <div className="flex flex-col gap-1.5 flex-1">
            <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Course</label>
            <select className={selectCls} value={selectedCourse} onChange={e=>setSelectedCourse(Number(e.target.value))}>
              <option value="">Select course</option>
              {courses?.map(c=><option key={c.id} value={c.id}>{courseId(c.code, c.id)} — {c.title}</option>)}
            </select>
          </div>
          <Button onClick={()=>createMut.mutate()} disabled={!selectedCourse||createMut.isPending}>Start Session</Button>
        </div>
      </Card>
      <Card>
        <h2 className="font-bold text-gray-800 mb-3">Sessions</h2>
        <div className="space-y-2">
          {sessions.length===0&&<p className="text-sm text-gray-400 text-center py-4">No sessions yet.</p>}
          {sessions.map(s=>(
            <div key={s.id} className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-100 cursor-pointer hover:bg-indigo-50/50 transition-colors" onClick={()=>setSelectedSession(s.id)}>
              <div>
                <p className="text-sm font-semibold text-gray-800">Session #{s.id} — Course {s.course}</p>
                <p className="text-xs text-gray-400">{new Date(s.started_at).toLocaleString()}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge label={s.status} color={s.status==="active"?"green":"gray"}/>
                {s.status==="active"&&<Button size="sm" variant="danger" onClick={e=>{e.stopPropagation();lockMut.mutate(s.id);}}>Lock</Button>}
              </div>
            </div>
          ))}
        </div>
      </Card>
      {selectedSession&&(
        <Card>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-gray-800">Records — Session #{selectedSession}</h2>
            <div className="flex gap-2">
              <a href={attendanceExcelUrl(selectedSession)} target="_blank" rel="noreferrer"><Button size="sm" variant="outline">⬇ Excel</Button></a>
              <a href={attendancePdfUrl(selectedSession)} target="_blank" rel="noreferrer"><Button size="sm" variant="outline">⬇ PDF</Button></a>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left border-b border-gray-100">{["Student","Mark","Override"].map(h=><th key={h} className="pb-3 text-xs font-semibold uppercase tracking-wider text-gray-400">{h}</th>)}</tr></thead>
              <tbody>
                {records.map((r,i)=>(
                  <tr key={r.id} className={`border-b border-gray-50 tr-hover ${i%2===0?"":"bg-gray-50/50"}`}>
                    <td className="py-3 text-gray-700">{r.student}</td>
                    <td className="py-3"><Badge label={r.mark} color={r.mark==="present"?"green":r.mark==="late"?"amber":"red"}/></td>
                    <td className="py-3">{r.is_override&&<Badge label="Override" color="amber"/>}</td>
                  </tr>
                ))}
                {records.length===0&&<tr><td colSpan={3} className="py-6 text-center text-gray-400">No records.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

