import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getCourses, getLiveSessions, createLiveSession, endLiveSession } from "@/api/endpoints";
import { unwrap } from "@/api/utils";
import { courseId } from "@/api/utils";
import api from "@/api/client";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { ChatBox, type ChatMessage } from "@/components/ui/ChatBox";

interface ChatMsg { sender:string; message:string; sender_id:number; }
const selectCls="bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all";

export default function LecturerLiveSessions() {
  const qc=useQueryClient();
  const [activeSession,setActiveSession]=useState<number|null>(null);
  const [form,setForm]=useState({course:"",title:""});
  const [messages,setMessages]=useState<ChatMessage[]>([]);
  const [participants,setParticipants]=useState<{user_id:number;name:string;username:string}[]>([]);
  const [chatInput,setChatInput]=useState("");
  const wsRef=useRef<WebSocket|null>(null);
  const { data:sessionsData }=useQuery({ queryKey:["live-sessions"], queryFn:()=>getLiveSessions().then(r=>r.data) });
  const { data:coursesRaw }=useQuery({ queryKey:["courses"], queryFn:()=>getCourses().then(r=>r.data) });
  const courses=unwrap(coursesRaw??[]);
  const createMut=useMutation({ mutationFn:()=>createLiveSession({course:Number(form.course),title:form.title}), onSuccess:()=>{ qc.invalidateQueries({queryKey:["live-sessions"]}); setForm({course:"",title:""}); } });
  const endMut=useMutation({ mutationFn:endLiveSession, onSuccess:()=>{ qc.invalidateQueries({queryKey:["live-sessions"]}); setActiveSession(null); setParticipants([]); } });

  const joinSession=async(id:number)=>{
    setActiveSession(id);
    const { data }=await api.get(`/live-sessions/${id}/messages/`);
    setMessages(data.map((m:any)=>({...m, kind:"message", sender:m.sender_name, timestamp:m.sent_at})));
    // Load initial participant list
    const { data: parts }=await api.get(`/live-sessions/${id}/participants/`);
    setParticipants(parts);
    wsRef.current?.close();
    const token=localStorage.getItem("access")||"";
    const ws=new WebSocket(`${window.location.protocol==="https:"?"wss":"ws"}://${window.location.host}/ws/live-sessions/${id}/?token=${token}`);
    ws.onmessage=(e)=>{
      const msg=JSON.parse(e.data);
      if(msg.kind==="participants"){
        setParticipants(msg.participants??[]);
      } else {
        setMessages(prev=>[...prev,msg]);
      }
    };
    ws.onclose=(e)=>{
      if(e.code===4003){
        setActiveSession(null);
        alert("Access denied: you are not the lecturer for this session.");
      }
    };
    wsRef.current=ws;
  };

  useEffect(()=>()=>wsRef.current?.close(),[]);

  const sendMessage=()=>{ if(chatInput.trim()&&wsRef.current?.readyState===WebSocket.OPEN){ wsRef.current.send(JSON.stringify({message:chatInput})); setChatInput(""); } };
  const sessions=sessionsData?.results??[];

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="rounded-3xl p-6 text-white" style={{background:"linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)"}}>
        <h1 className="text-2xl font-extrabold">Live Sessions</h1>
        <p className="text-white/70 text-sm mt-1">Create and manage real-time class sessions</p>
      </div>
      <Card>
        <h2 className="font-bold text-gray-800 mb-3">Create Session</h2>
        <div className="flex gap-3 items-end flex-wrap">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Course</label>
            <select className={selectCls} value={form.course} onChange={e=>setForm(p=>({...p,course:e.target.value}))}>
              <option value="">Select course</option>
              {courses?.map(c=><option key={c.id} value={c.id}>{courseId(c.code, c.id)} — {c.title}</option>)}
            </select>
          </div>
          <Input label="Title" placeholder="e.g. Week 3 Lecture" value={form.title} onChange={e=>setForm(p=>({...p,title:e.target.value}))}/>
          <Button onClick={()=>createMut.mutate()} disabled={!form.course||!form.title||createMut.isPending}>Start</Button>
        </div>
      </Card>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <h2 className="font-bold text-gray-800 mb-3">Sessions</h2>
          <div className="space-y-2">
            {sessions.length===0&&<p className="text-sm text-gray-400">No sessions yet.</p>}
            {sessions.map(s=>(
              <div key={s.id} className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-100">
                <div>
                  <p className="text-sm font-semibold text-gray-800">{s.title}</p>
                  <p className="text-xs text-gray-400">{s.participant_count} participants</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge label={s.status} color={s.status==="active"?"green":"gray"}/>
                  {s.status==="active"&&<>
                    <Button size="sm" variant="outline" onClick={()=>joinSession(s.id)}>Chat</Button>
                    <Button size="sm" variant="danger" onClick={()=>endMut.mutate(s.id)}>End</Button>
                  </>}
                </div>
              </div>
            ))}
          </div>
        </Card>
        {activeSession&&(
          <div className="space-y-4">
            {/* Participant list */}
            <Card>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-bold text-gray-800">Participants</h2>
                <span className="text-xs bg-indigo-100 text-indigo-700 font-semibold px-2 py-0.5 rounded-full">
                  {participants.length} online
                </span>
              </div>
              {participants.length===0?(
                <p className="text-sm text-gray-400">No participants yet.</p>
              ):(
                <div className="flex flex-wrap gap-2">
                  {participants.map(p=>(
                    <div key={p.user_id} className="flex items-center gap-1.5 bg-gray-50 border border-gray-100 rounded-full px-3 py-1">
                      <div className="w-5 h-5 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-white text-[10px] font-bold">
                        {p.name[0]?.toUpperCase()}
                      </div>
                      <span className="text-xs font-medium text-gray-700">{p.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Chat */}
            <Card>
              <h2 className="font-bold text-gray-800 mb-3">Chat — Session #{activeSession}</h2>
            <ChatBox
              messages={messages}
              chatInput={chatInput}
              onInputChange={setChatInput}
              onSend={sendMessage}
            />
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}

