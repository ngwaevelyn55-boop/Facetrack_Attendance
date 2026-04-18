import { useState, useRef, useEffect, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getSessions, createSession, lockSession, getCourses } from "@/api/endpoints";
import { unwrap } from "@/api/utils";
import { courseId } from "@/api/utils";
import api from "@/api/client";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useAuth } from "@/store/authContext";

interface RecognizedStudent { profile_id:number; matric_number:string; name:string; marked:boolean; already_marked:boolean; minutes_present?:number; mark?:string|null; }
interface FrameResult { within_timetable_slot:boolean; warning:string|null; recognized:RecognizedStudent[]; }

const selectCls="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all disabled:opacity-50";

export default function AttendanceScanner() {
  const { user }=useAuth();
  const qc=useQueryClient();
  const videoRef=useRef<HTMLVideoElement>(null);
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const streamRef=useRef<MediaStream|null>(null);
  const intervalRef=useRef<ReturnType<typeof setInterval>|null>(null);
  const [activeSession,setActiveSession]=useState<number|null>(null);
  const [selectedCourse,setSelectedCourse]=useState<number|"">("");
  const [cameraOn,setCameraOn]=useState(false);
  const [scanning,setScanning]=useState(false);
  const [lastResult,setLastResult]=useState<FrameResult|null>(null);
  const [allMarked,setAllMarked]=useState<RecognizedStudent[]>([]);
  const [error,setError]=useState("");

  const { data:sessionsData }=useQuery({ queryKey:["sessions"], queryFn:()=>getSessions().then(r=>r.data) });
  const { data:coursesRaw }=useQuery({ queryKey:["courses"], queryFn:()=>getCourses().then(r=>r.data) });
  const sessions=sessionsData?.results??[];
  const courses=unwrap(coursesRaw??[]);
  const activeSessions=sessions.filter((s:any)=>s.status==="active");

  const createMut=useMutation({ mutationFn:(courseId:number)=>createSession({course:courseId}), onSuccess:(data)=>{ qc.invalidateQueries({queryKey:["sessions"]}); setActiveSession((data.data as any).id); }, onError:(e:any)=>setError(e.response?.data?.detail||"Could not create session.") });
  const lockMut=useMutation({ mutationFn:lockSession, onSuccess:()=>{ qc.invalidateQueries({queryKey:["sessions"]}); stopScanning(); setActiveSession(null); } });

  useEffect(()=>{ if(cameraOn&&videoRef.current&&streamRef.current){ videoRef.current.srcObject=streamRef.current; videoRef.current.play().catch(()=>{}); } },[cameraOn]);
  useEffect(()=>()=>{ stopScanning(); streamRef.current?.getTracks().forEach(t=>t.stop()); },[]);

  const startCamera=async()=>{ setError(""); try{ const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user",width:{ideal:640},height:{ideal:480}},audio:false}); streamRef.current=stream; setCameraOn(true); }catch{ setError("Camera access denied."); } };
  const stopCamera=()=>{ streamRef.current?.getTracks().forEach(t=>t.stop()); streamRef.current=null; setCameraOn(false); stopScanning(); };

  const captureAndSend=useCallback(async()=>{
    if(!activeSession||!videoRef.current||!canvasRef.current)return;
    const video=videoRef.current; const canvas=canvasRef.current;
    if(video.readyState<2)return;
    canvas.width=video.videoWidth||640; canvas.height=video.videoHeight||480;
    canvas.getContext("2d")!.drawImage(video,0,0);
    canvas.toBlob(async(blob)=>{
      if(!blob)return;
      const fd=new FormData(); fd.append("frame",blob,"frame.jpg");
      try{
        const { data }=await api.post(`/attendance/sessions/${activeSession}/process_frame/`,fd,{headers:{"Content-Type":"multipart/form-data"}});
        setLastResult(data);
        const newlyMarked=(data.recognized as RecognizedStudent[]).filter(r=>r.marked);
        if(newlyMarked.length>0) setAllMarked(prev=>{ const ids=new Set(prev.map(s=>s.profile_id)); return [...prev,...newlyMarked.filter(s=>!ids.has(s.profile_id))]; });
      }catch{}
    },"image/jpeg",0.85);
  },[activeSession]);

  const startScanning=()=>{ setScanning(true); intervalRef.current=setInterval(captureAndSend,2000); };
  const stopScanning=()=>{ setScanning(false); if(intervalRef.current){ clearInterval(intervalRef.current); intervalRef.current=null; } };
  useEffect(()=>{ if(scanning){ if(intervalRef.current)clearInterval(intervalRef.current); intervalRef.current=setInterval(captureAndSend,2000); } },[captureAndSend,scanning]);

  const canManage=user?.role==="super_admin"||user?.role==="lecturer";

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="rounded-3xl p-6 text-white" style={{background:"linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)"}}>
        <h1 className="text-2xl font-extrabold">Attendance Scanner</h1>
        <p className="text-white/70 text-sm mt-1">Real-time face recognition attendance</p>
      </div>

      {error&&<div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3"><p className="text-sm text-red-600">{error}</p></div>}

      {canManage&&(
        <Card>
          <h2 className="font-bold text-gray-800 mb-3">Session Control</h2>
          <div className="flex gap-3 items-end flex-wrap">
            <div className="flex flex-col gap-1.5 flex-1 min-w-40">
              <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Course</label>
              <select className={selectCls} value={selectedCourse} onChange={e=>setSelectedCourse(Number(e.target.value))} disabled={!!activeSession}>
                <option value="">Select course</option>
                {courses.map((c:any)=><option key={c.id} value={c.id}>{courseId(c.code, c.id)} — {c.title}</option>)}
              </select>
            </div>
            {!activeSession?<Button onClick={()=>selectedCourse&&createMut.mutate(selectedCourse as number)} disabled={!selectedCourse||createMut.isPending}>Start Session</Button>:<Button variant="danger" onClick={()=>lockMut.mutate(activeSession)}>End Session</Button>}
            {!activeSession&&activeSessions.length>0&&(
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Or join active</label>
                <select className={selectCls} onChange={e=>setActiveSession(Number(e.target.value))} defaultValue="">
                  <option value="">Pick session</option>
                  {activeSessions.map((s:any)=><option key={s.id} value={s.id}>#{s.id} — Course {s.course}</option>)}
                </select>
              </div>
            )}
          </div>
          {activeSession&&<p className="text-xs text-emerald-600 mt-2 font-semibold">✓ Active session #{activeSession}</p>}
        </Card>
      )}

      {activeSession&&(
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <h2 className="font-bold text-gray-800 mb-3">Camera Feed</h2>
            {!cameraOn?<Button onClick={startCamera}>Start Camera</Button>:(
              <div className="space-y-3">
                <div className="relative rounded-2xl overflow-hidden bg-gray-900" style={{aspectRatio:"4/3"}}>
                  <video ref={videoRef} autoPlay muted playsInline style={{width:"100%",height:"100%",objectFit:"cover",display:"block"}}/>
                  {scanning&&<div className="absolute top-2 right-2 flex items-center gap-1.5 bg-black/60 text-white text-xs px-3 py-1.5 rounded-full"><span className="w-2 h-2 bg-red-400 rounded-full animate-pulse"/>Scanning</div>}
                  {lastResult?.warning&&<div className="absolute bottom-0 left-0 right-0 bg-amber-500/90 text-white text-xs p-2 text-center font-semibold">⚠ {lastResult.warning}</div>}
                </div>
                <canvas ref={canvasRef} className="hidden"/>
                <div className="flex gap-2">
                  {!scanning?<Button className="flex-1" onClick={startScanning}>▶ Start Scanning</Button>:<Button className="flex-1" variant="secondary" onClick={stopScanning}>⏸ Pause</Button>}
                  <Button variant="danger" onClick={stopCamera}>Stop Camera</Button>
                </div>
              </div>
            )}
          </Card>
          <Card>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-gray-800">Marked Present</h2>
              <Badge label={`${allMarked.length} students`} color="green"/>
            </div>
            {lastResult&&!lastResult.within_timetable_slot&&<div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-3 text-xs text-amber-700">⚠ Outside scheduled time — recognition active but attendance not being marked</div>}
            {lastResult&&lastResult.recognized.length>0&&(
              <div className="mb-3 p-3 bg-gray-50 rounded-xl border border-gray-100">
                <p className="text-xs text-gray-500 mb-2 font-semibold">
                  👁 Detected this scan:
                  {(lastResult as any).thresholds && (
                    <span className="ml-2 text-gray-400 font-normal">
                      Present ≥{(lastResult as any).thresholds.present_after_minutes}min · Late ≥{(lastResult as any).thresholds.late_after_minutes}min
                    </span>
                  )}
                </p>
                {lastResult.recognized.map(s=>(
                  <div key={s.profile_id} className="flex items-center justify-between text-sm py-1.5 border-b last:border-0">
                    <div>
                      <span className="font-medium text-gray-700">{s.name}</span>
                      <span className="text-xs text-gray-400 ml-1">({s.matric_number})</span>
                      {s.minutes_present !== undefined && (
                        <span className="text-xs text-blue-500 ml-2">⏱ {s.minutes_present}min</span>
                      )}
                    </div>
                    <div className="flex gap-1">
                      {s.marked && <Badge label="✓ Marked" color="green"/>}
                      {s.already_marked && !s.marked && <Badge label="Already marked" color="gray"/>}
                      {!s.marked && !s.already_marked && s.mark === null && (
                        <Badge label="Accumulating..." color="blue"/>
                      )}
                      {s.mark === "late" && !s.marked && <Badge label="Late" color="amber"/>}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="space-y-1 max-h-64 overflow-y-auto">
              {allMarked.length===0?<p className="text-sm text-gray-400">No students marked yet.</p>:allMarked.map((s,i)=>(
                <div key={s.profile_id} className={`flex items-center justify-between p-2 rounded-xl text-sm ${i%2===0?"bg-gray-50":""}`}>
                  <span className="font-semibold text-gray-700">{s.name}</span>
                  <span className="text-xs text-gray-400 font-mono">{s.matric_number}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
      {!activeSession&&!canManage&&<p className="text-sm text-gray-400 text-center py-8">No active attendance session for your courses right now.</p>}
    </div>
  );
}

