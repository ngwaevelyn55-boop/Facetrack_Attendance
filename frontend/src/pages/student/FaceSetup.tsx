import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import api from "@/api/client";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { BackButton } from "@/components/ui/BackButton";
import { CameraCapture } from "@/components/ui/CameraCapture";

const MIN_PHOTOS=5;
const tabCls=(active:boolean)=>`flex-1 py-2 rounded-xl text-sm font-semibold transition-all ${active?"bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md":"text-gray-600 hover:text-gray-800"}`;

export default function FaceSetup() {
  const inputRef=useRef<HTMLInputElement>(null);
  const [tab,setTab]=useState<"camera"|"upload">("camera");
  const [queue,setQueue]=useState<File[]>([]);
  const [previews,setPreviews]=useState<string[]>([]);
  const [uploaded,setUploaded]=useState(0);
  const [uploading,setUploading]=useState(false);
  const [error,setError]=useState("");

  const uploadMut=useMutation({ mutationFn:(file:File)=>{ const fd=new FormData(); fd.append("image",file); return api.post("/attendance/face-images/",fd,{headers:{"Content-Type":"multipart/form-data"}}); } });

  const addFiles=(files:File[])=>{ const u=[...queue,...files].slice(0,10); setQueue(u); setPreviews(u.map(f=>URL.createObjectURL(f))); };
  const handleFileInput=(e:React.ChangeEvent<HTMLInputElement>)=>{ const f=Array.from(e.target.files??[]); if(f.length)addFiles(f); };
  const removePhoto=(idx:number)=>{ const u=queue.filter((_,i)=>i!==idx); setQueue(u); setPreviews(u.map(f=>URL.createObjectURL(f))); };

  const uploadAll=async()=>{
    if(!queue.length)return; setUploading(true); setError(""); let count=0;
    for(const file of queue){ try{ await uploadMut.mutateAsync(file); count++; setUploaded(count); }catch{ setError("Some uploads failed."); } }
    setQueue([]); setPreviews([]); setUploading(false);
  };

  const total=queue.length+uploaded;

  return (
    <div className="space-y-6 max-w-lg">
      <BackButton to="/student" label="Back to Dashboard"/>
      <div className="rounded-3xl p-6 text-white" style={{background:"linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)"}}>
        <h1 className="text-2xl font-extrabold">Face Setup</h1>
        <p className="text-white/70 text-sm mt-1">Add at least <strong>{MIN_PHOTOS} photos</strong> from different angles for accurate recognition.</p>
      </div>
      <div className="flex gap-1 p-1 bg-gray-100 rounded-2xl">
        {(["camera","upload"] as const).map(t=><button key={t} onClick={()=>setTab(t)} className={tabCls(tab===t)}>{t==="camera"?"📷 Live Camera":"🖼 Upload Photos"}</button>)}
      </div>
      <Card>
        {tab==="camera"&&<CameraCapture onPhotosChange={files=>{ setQueue(files); setPreviews(files.map(f=>URL.createObjectURL(f))); }}/>}
        {tab==="upload"&&(
          <>
            <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={handleFileInput}/>
            <label onClick={()=>inputRef.current?.click()} className="block border-2 border-dashed border-indigo-200 rounded-2xl p-6 text-center cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 transition-all">
              <p className="text-3xl mb-2">🖼</p>
              <p className="text-sm font-semibold text-gray-700">Click to select photos</p>
              <p className="text-xs text-gray-400 mt-1">Multiple files supported · JPEG or PNG</p>
            </label>
          </>
        )}
        {(queue.length>0||uploaded>0)&&(
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
              <span>{queue.length} ready · {uploaded} uploaded</span>
              <span className={`font-semibold ${total>=MIN_PHOTOS?"text-emerald-600":"text-amber-600"}`}>{total>=MIN_PHOTOS?"✓ Minimum met":`${MIN_PHOTOS-total} more needed`}</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-2">
              <div className="h-2 rounded-full transition-all duration-500" style={{width:`${Math.min((total/MIN_PHOTOS)*100,100)}%`,background:total>=MIN_PHOTOS?"linear-gradient(to right,#10b981,#34d399)":"linear-gradient(to right,#f59e0b,#fbbf24)"}}/>
            </div>
          </div>
        )}
        {previews.length>0&&(
          <div className="mt-4 grid grid-cols-4 gap-2">
            {previews.map((src,i)=>(
              <div key={i} className="relative group">
                <img src={src} alt={`face-${i}`} className="rounded-xl object-cover aspect-square w-full border border-gray-200"/>
                <button onClick={()=>removePhoto(i)} className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-5 h-5 text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">✕</button>
              </div>
            ))}
          </div>
        )}
        {uploaded>0&&queue.length===0&&<p className="mt-3 text-sm text-emerald-600 font-semibold">✓ {uploaded} photo(s) saved successfully.</p>}
        {error&&<div className="mt-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3"><p className="text-sm text-red-600">{error}</p></div>}
        {queue.length>0&&<Button className="w-full mt-4" size="lg" onClick={uploadAll} disabled={uploading}>{uploading?"Uploading…":`Upload ${queue.length} Photo${queue.length!==1?"s":""}`}</Button>}
      </Card>
    </div>
  );
}

