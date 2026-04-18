import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getFaculties, getDepartments, getLevels, getCourses, getTimetable, createTimetableSlot, deleteTimetableSlot, updateTimetableSlot, getTimetableLecturers } from "@/api/endpoints";
import { unwrap, courseId } from "@/api/utils";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

const DAYS = ["monday","tuesday","wednesday","thursday","friday","saturday","sunday"] as const;
type Day = typeof DAYS[number];
const DAY_LABELS: Record<Day,string> = { monday:"MON",tuesday:"TUE",wednesday:"WED",thursday:"THU",friday:"FRI",saturday:"SAT",sunday:"SUN" };
const TIME_SLOTS = Array.from({length:17},(_,i)=>`${String(i+6).padStart(2,"0")}:00`);

type DragKind = "course"|"lecturer"|"slot";
interface DragPayload { kind:DragKind; courseId?:number; courseCode?:string; courseTitle?:string; lecturerId?:number; lecturerName?:string; slotId?:number; }
interface SlotData { id:number; course:number; course_code:string; course_title:string; lecturer:number|null; lecturer_name:string|null; day:Day; start_time:string; end_time:string; venue:string; }

const DAY_BG: Record<Day,string> = { monday:"bg-blue-50",tuesday:"bg-purple-50",wednesday:"bg-emerald-50",thursday:"bg-amber-50",friday:"bg-rose-50",saturday:"bg-teal-50",sunday:"bg-orange-50" };
const SLOT_COLOR: Record<Day,string> = { monday:"bg-blue-100 border-blue-300 text-blue-900",tuesday:"bg-purple-100 border-purple-300 text-purple-900",wednesday:"bg-emerald-100 border-emerald-300 text-emerald-900",thursday:"bg-amber-100 border-amber-300 text-amber-900",friday:"bg-rose-100 border-rose-300 text-rose-900",saturday:"bg-teal-100 border-teal-300 text-teal-900",sunday:"bg-orange-100 border-orange-300 text-orange-900" };

const selectCls="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all disabled:opacity-50";

function SlotModal({ title, initial, onSave, onCancel, saving, extra }: { title:string; initial:{day:Day;start_time:string;end_time:string;venue:string}; onSave:(d:{day:Day;start_time:string;end_time:string;venue:string})=>void; onCancel:()=>void; saving:boolean; extra?:React.ReactNode }) {
  const [day,setDay]=useState<Day>(initial.day);
  const [startTime,setStartTime]=useState(initial.start_time);
  const [endTime,setEndTime]=useState(initial.end_time);
  const [venue,setVenue]=useState(initial.venue);
  const modalSelectCls="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all";
  const modalInputCls="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all";

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-white rounded-3xl shadow-2xl p-6 w-96 space-y-4 border border-gray-100">
        <h2 className="font-bold text-gray-800 text-lg">{title}</h2>
        {extra}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5 col-span-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Day</label>
            <select className={modalSelectCls} value={day} onChange={e=>setDay(e.target.value as Day)}>
              {DAYS.map(d=><option key={d} value={d}>{d.charAt(0).toUpperCase()+d.slice(1)}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Start Time</label>
            <input type="time" className={modalInputCls} value={startTime} onChange={e=>setStartTime(e.target.value)}/>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">End Time</label>
            <input type="time" className={modalInputCls} value={endTime} onChange={e=>setEndTime(e.target.value)}/>
          </div>
          <div className="flex flex-col gap-1.5 col-span-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Venue (optional)</label>
            <input className={modalInputCls} placeholder="e.g. LT1, Room 204" value={venue} onChange={e=>setVenue(e.target.value)} onKeyDown={e=>e.key==="Enter"&&onSave({day,start_time:startTime,end_time:endTime,venue})}/>
          </div>
        </div>
        <div className="flex gap-2">
          <Button className="flex-1" onClick={()=>onSave({day,start_time:startTime,end_time:endTime,venue})} disabled={saving||!startTime||!endTime}>{saving?"Saving…":"Save"}</Button>
          <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        </div>
      </div>
    </div>
  );
}

export default function TimetableBuilder() {
  const qc=useQueryClient();
  const [selFaculty,setSelFaculty]=useState<number|"">("");
  const [selDept,setSelDept]=useState<number|"">("");
  const [selLevel,setSelLevel]=useState<number|"">("");
  const drag=useRef<DragPayload|null>(null);
  const [dropTarget,setDropTarget]=useState<{day:Day;time:string}|null>(null);
  const [createModal,setCreateModal]=useState<{courseId:number;courseCode:string;courseTitle:string;day:Day;time:string}|null>(null);
  const [rescheduleSlot,setRescheduleSlot]=useState<SlotData|null>(null);

  const { data:facultiesRaw }=useQuery({ queryKey:["faculties"], queryFn:()=>getFaculties().then(r=>r.data) });
  const { data:deptsRaw }=useQuery({ queryKey:["departments",selFaculty], queryFn:()=>getDepartments(selFaculty as number).then(r=>r.data), enabled:!!selFaculty });
  const { data:levelsRaw }=useQuery({ queryKey:["levels",selDept], queryFn:()=>getLevels(selDept as number).then(r=>r.data), enabled:!!selDept });
  const { data:coursesRaw }=useQuery({ queryKey:["courses-level",selLevel], queryFn:()=>getCourses().then(r=>r.data), enabled:!!selLevel, select:(data)=>unwrap(data).filter((c:any)=>c.level===selLevel) });
  const { data:slotsRaw }=useQuery({ queryKey:["timetable",selLevel], queryFn:()=>getTimetable({level:selLevel as number}).then(r=>r.data), enabled:!!selLevel });
  const { data:lecturers=[] }=useQuery({ queryKey:["timetable-lecturers"], queryFn:()=>getTimetableLecturers().then(r=>r.data) });

  const faculties=unwrap(facultiesRaw??[]);
  const departments=unwrap(deptsRaw??[]);
  const levels=unwrap(levelsRaw??[]);
  const courses=(coursesRaw as any[])??[];
  const slots=unwrap(slotsRaw??[]) as SlotData[];
  const invalidate=()=>qc.invalidateQueries({queryKey:["timetable",selLevel]});
  const createMut=useMutation({ mutationFn:createTimetableSlot, onSuccess:invalidate });
  const updateMut=useMutation({ mutationFn:({id,data}:{id:number;data:object})=>updateTimetableSlot(id,data), onSuccess:()=>{ invalidate(); setRescheduleSlot(null); } });
  const deleteMut=useMutation({ mutationFn:deleteTimetableSlot, onSuccess:invalidate });

  const getSlot=(day:Day,time:string)=>slots.find(s=>s.day===day&&s.start_time.slice(0,5)===time);
  const defaultEndTime=(start:string)=>`${String(Number(start.split(":")[0])+1).padStart(2,"0")}:00`;

  const onDrop=(day:Day,time:string)=>{
    const payload=drag.current;
    if(!payload||!selLevel){ setDropTarget(null); return; }
    setDropTarget(null);
    const existingSlot=getSlot(day,time);
    if(payload.kind==="course"){ if(existingSlot) updateMut.mutate({id:existingSlot.id,data:{course:payload.courseId}}); else setCreateModal({courseId:payload.courseId!,courseCode:payload.courseCode!,courseTitle:payload.courseTitle!,day,time}); }
    else if(payload.kind==="lecturer"){ if(existingSlot) updateMut.mutate({id:existingSlot.id,data:{lecturer:payload.lecturerId}}); }
    else if(payload.kind==="slot"&&payload.slotId){ updateMut.mutate({id:payload.slotId,data:{day,start_time:time,end_time:defaultEndTime(time)}}); }
  };

  const ready=!!selLevel;

  return (
    <div className="space-y-4">
      <div className="rounded-3xl p-6 text-white" style={{background:"linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)"}}>
        <h1 className="text-2xl font-extrabold">Timetable Builder</h1>
        <p className="text-white/70 text-sm mt-1">Drag courses and lecturers onto the grid to build the timetable</p>
      </div>

      <Card>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label:"Faculty",    value:selFaculty, items:faculties,   disabled:false,       onChange:(v:number)=>{ setSelFaculty(v); setSelDept(""); setSelLevel(""); } },
            { label:"Department", value:selDept,    items:departments, disabled:!selFaculty, onChange:(v:number)=>{ setSelDept(v); setSelLevel(""); } },
            { label:"Level",      value:selLevel,   items:levels.map((l:any)=>({...l,name:`${l.name} Level`})), disabled:!selDept, onChange:(v:number)=>setSelLevel(v) },
          ].map(({ label,value,items,disabled,onChange })=>(
            <div key={label} className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">{label}</label>
              <select className={selectCls} value={value} disabled={disabled} onChange={e=>onChange(Number(e.target.value))}>
                <option value="">{disabled?"—":`Select ${label.toLowerCase()}`}</option>
                {(items as any[]).map((item:any)=><option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </div>
          ))}
          <div className="flex items-end">{ready&&<p className="text-xs text-gray-400">{courses.length} courses · {slots.length} slots</p>}</div>
        </div>
      </Card>

      {!ready&&<p className="text-sm text-gray-400 text-center py-12">Select a faculty, department, and level to start building the timetable.</p>}

      {ready&&(
        <div className="flex gap-4 items-start">
          {/* Sidebar */}
          <div className="w-48 shrink-0 space-y-4">
            <div>
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">📚 Courses</p>
              <p className="text-xs text-gray-400 mb-2">Drag onto empty cell</p>
              <div className="space-y-1.5">
                {courses.map((c:any)=>(
                  <div key={c.id} draggable onDragStart={()=>{ drag.current={kind:"course",courseId:c.id,courseCode:c.code,courseTitle:c.title}; }}
                    className="bg-white border border-gray-200 rounded-xl p-2 cursor-grab hover:border-indigo-400 hover:shadow-card-md transition-all select-none">
                    <p className="text-xs font-bold text-indigo-700">{courseId(c.code, c.id)}</p>
                    <p className="text-xs text-gray-500 truncate">{c.title}</p>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">👤 Lecturers</p>
              <p className="text-xs text-gray-400 mb-2">Drag onto existing slot</p>
              <div className="space-y-1.5">
                {(lecturers as any[]).map((l:any)=>(
                  <div key={l.id} draggable onDragStart={()=>{ drag.current={kind:"lecturer",lecturerId:l.id,lecturerName:l.name}; }}
                    className="bg-white border border-gray-200 rounded-xl p-2 cursor-grab hover:border-emerald-400 hover:shadow-card-md transition-all select-none">
                    <p className="text-xs font-semibold text-gray-700">{l.name}</p>
                    <p className="text-xs text-gray-400 font-mono">{l.username}</p>
                  </div>
                ))}
                {(lecturers as any[]).length===0&&<p className="text-xs text-gray-300 italic">No lecturers yet</p>}
              </div>
            </div>
          </div>

          {/* Grid */}
          <div className="flex-1 overflow-x-auto">
            <div className="flex gap-3 text-xs text-gray-400 mb-2 flex-wrap">
              <span>Drop <strong className="text-indigo-600">course</strong> on empty cell to create</span>
              <span>·</span>
              <span>Drop <strong className="text-emerald-600">lecturer</strong> on slot to assign</span>
              <span>·</span>
              <span>Click ✏️ to reschedule · Drag slot to move</span>
            </div>
            <table className="border-collapse text-xs" style={{minWidth:"700px",width:"100%"}}>
              <thead>
                <tr>
                  <th className="w-12 text-gray-400 font-normal pb-2 text-right pr-2">Time</th>
                  {DAYS.map(day=>(
                    <th key={day} className={`pb-2 font-bold text-center text-xs ${day==="saturday"||day==="sunday"?"text-teal-600":"text-gray-600"}`}>{DAY_LABELS[day]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {TIME_SLOTS.map(time=>(
                  <tr key={time}>
                    <td className="text-right pr-2 text-gray-400 align-top pt-1 w-12 whitespace-nowrap">{time}</td>
                    {DAYS.map(day=>{
                      const slot=getSlot(day,time);
                      const isTarget=dropTarget?.day===day&&dropTarget?.time===time;
                      return (
                        <td key={day} className={`border border-gray-100 h-14 align-top p-0.5 transition-colors ${isTarget?"bg-indigo-100 border-indigo-400 border-2":DAY_BG[day]}`}
                          onDragOver={e=>{ e.preventDefault(); setDropTarget({day,time}); }}
                          onDragLeave={()=>setDropTarget(null)}
                          onDrop={()=>onDrop(day,time)}>
                          {slot?(
                            <div draggable onDragStart={()=>{ drag.current={kind:"slot",slotId:slot.id,courseId:slot.course,courseCode:slot.course_code,courseTitle:slot.course_title,lecturerId:slot.lecturer??undefined,lecturerName:slot.lecturer_name??undefined}; }}
                              className={`rounded-lg p-1 border cursor-grab h-full flex flex-col justify-between ${SLOT_COLOR[day]}`}>
                              <div className="min-w-0">
                                <p className="font-bold leading-tight truncate">{slot.course_code}</p>
                                <p className="truncate opacity-75 text-xs">{slot.course_title}</p>
                                {slot.lecturer_name?<p className="truncate opacity-70 text-xs">👤 {slot.lecturer_name}</p>:<p className="opacity-40 text-xs italic">No lecturer</p>}
                                {slot.venue&&<p className="truncate opacity-60 text-xs">📍 {slot.venue}</p>}
                                <p className="opacity-50 text-xs">{slot.start_time.slice(0,5)}–{slot.end_time.slice(0,5)}</p>
                              </div>
                              <div className="flex justify-end gap-1">
                                <button onClick={e=>{ e.stopPropagation(); setRescheduleSlot(slot); }} className="text-gray-500 hover:text-indigo-600 leading-none" title="Reschedule">✏️</button>
                                <button onClick={e=>{ e.stopPropagation(); deleteMut.mutate(slot.id); }} className="text-red-400 hover:text-red-600 leading-none" title="Remove">✕</button>
                              </div>
                            </div>
                          ):(
                            isTarget&&drag.current?.kind==="course"?<div className="h-full flex items-center justify-center text-indigo-400 opacity-60"><span className="text-lg">+</span></div>:null
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {createModal&&(
        <SlotModal title="New Timetable Slot"
          initial={{day:createModal.day,start_time:createModal.time,end_time:defaultEndTime(createModal.time),venue:""}}
          extra={<div className="text-sm bg-indigo-50 rounded-xl p-3 space-y-0.5 border border-indigo-100"><p><span className="text-gray-500">Course:</span> <strong className="text-indigo-700">{createModal.courseCode}</strong> — {createModal.courseTitle}</p><p className="text-xs text-gray-400">You can drag a lecturer onto this slot after saving.</p></div>}
          saving={createMut.isPending}
          onSave={({day,start_time,end_time,venue})=>{ createMut.mutate({course:createModal.courseId,lecturer:null,day,start_time,end_time,venue}); setCreateModal(null); }}
          onCancel={()=>setCreateModal(null)}/>
      )}

      {rescheduleSlot&&(
        <SlotModal title="Reschedule Slot"
          initial={{day:rescheduleSlot.day,start_time:rescheduleSlot.start_time.slice(0,5),end_time:rescheduleSlot.end_time.slice(0,5),venue:rescheduleSlot.venue??""}}
          extra={<div className="text-sm bg-indigo-50 rounded-xl p-3 space-y-0.5 border border-indigo-100"><p><span className="text-gray-500">Course:</span> <strong className="text-indigo-700">{rescheduleSlot.course_code}</strong> — {rescheduleSlot.course_title}</p>{rescheduleSlot.lecturer_name&&<p><span className="text-gray-500">Lecturer:</span> {rescheduleSlot.lecturer_name}</p>}</div>}
          saving={updateMut.isPending}
          onSave={({day,start_time,end_time,venue})=>updateMut.mutate({id:rescheduleSlot.id,data:{day,start_time,end_time,venue}})}
          onCancel={()=>setRescheduleSlot(null)}/>
      )}
    </div>
  );
}

