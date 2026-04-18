import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getCourses } from "@/api/endpoints";
import { unwrap } from "@/api/utils";
import { courseId } from "@/api/utils";
import api from "@/api/client";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { BackButton } from "@/components/ui/BackButton";

interface EligibilityResult { threshold:number; students:{matric_number:string;name:string;attended:number;total_sessions:number;percentage:number;eligible:boolean;}[]; }

const selectCls="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all";

export default function Eligibility() {
  const [selectedCourse,setSelectedCourse]=useState<number|"">("");
  const { data:coursesRaw }=useQuery({ queryKey:["courses"], queryFn:()=>getCourses().then(r=>r.data) });
  const courses=unwrap(coursesRaw??[]);
  const { data:result,isLoading }=useQuery<EligibilityResult>({ queryKey:["eligibility",selectedCourse], queryFn:()=>api.get(`/institution/courses/${selectedCourse}/eligibility/`).then(r=>r.data), enabled:!!selectedCourse });
  const ineligible=result?.students.filter(s=>!s.eligible).length??0;

  const statCards=[
    { label:"Threshold",    value:`${result?.threshold??0}%`, iconBg:"bg-indigo-100", icon:"🎯", circle:"bg-indigo-500" },
    { label:"Eligible",     value:(result?.students.length??0)-ineligible, iconBg:"bg-emerald-100", icon:"✅", circle:"bg-emerald-500" },
    { label:"Not Eligible", value:ineligible, iconBg:"bg-red-100", icon:"⚠️", circle:"bg-red-500" },
  ];

  return (
    <div className="space-y-6 max-w-5xl">
      <BackButton to="/lecturer/attendance" label="Back to Attendance"/>
      <div className="rounded-3xl p-6 text-white" style={{background:"linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)"}}>
        <h1 className="text-2xl font-extrabold">Exam Eligibility</h1>
        <p className="text-white/70 text-sm mt-1">Check which students meet the attendance threshold</p>
      </div>
      <Card>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Select Course</label>
          <select className={selectCls} value={selectedCourse} onChange={e=>setSelectedCourse(Number(e.target.value))}>
            <option value="">Choose a course…</option>
            {courses?.map(c=><option key={c.id} value={c.id}>{courseId(c.code, c.id)} — {c.title}</option>)}
          </select>
        </div>
      </Card>
      {selectedCourse&&result&&(
        <>
          <div className="grid grid-cols-3 gap-4">
            {statCards.map(c=>(
              <Card key={c.label} className="relative overflow-hidden">
                <div className={`absolute -top-4 -right-4 w-20 h-20 rounded-full opacity-10 ${c.circle}`}/>
                <div className={`w-10 h-10 rounded-xl ${c.iconBg} flex items-center justify-center text-xl mb-3`}>{c.icon}</div>
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1">{c.label}</p>
                <p className="text-3xl font-bold text-gray-900">{c.value}</p>
              </Card>
            ))}
          </div>
          <Card>
            <h2 className="font-bold text-gray-800 mb-4">Student Eligibility Report</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left border-b border-gray-100">{["Matric No","Name","Attended","Total","%","Status"].map(h=><th key={h} className="pb-3 text-xs font-semibold uppercase tracking-wider text-gray-400">{h}</th>)}</tr></thead>
                <tbody>
                  {result.students.map((s,i)=>(
                    <tr key={s.matric_number} className={`border-b border-gray-50 tr-hover ${i%2===0?"":"bg-gray-50/50"}`}>
                      <td className="py-3 font-mono text-xs text-gray-500">{s.matric_number}</td>
                      <td className="py-3 text-gray-700">{s.name}</td>
                      <td className="py-3 text-gray-700">{s.attended}</td>
                      <td className="py-3 text-gray-700">{s.total_sessions}</td>
                      <td className={`py-3 font-bold ${s.percentage>=result.threshold?"text-emerald-600":"text-red-600"}`}>{s.percentage}%</td>
                      <td className="py-3"><Badge label={s.eligible?"Eligible":"Not Eligible"} color={s.eligible?"green":"red"}/></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
      {isLoading&&<p className="text-sm text-gray-400">Loading eligibility data…</p>}
    </div>
  );
}

