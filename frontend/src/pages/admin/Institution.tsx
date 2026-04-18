import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getFaculties, getDepartments, getLevels, createFaculty, updateFaculty, deleteFaculty, createDepartment, updateDepartment, deleteDepartment, createLevel, updateLevel, deleteLevel, createCourse, updateCourse, deleteCourse } from "@/api/endpoints";
import api from "@/api/client";
import { unwrap } from "@/api/utils";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import type { Faculty, Department, Level, Course } from "@/types";

const selectCls="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all";

function Breadcrumb({ items, onNav }: { items: string[]; onNav: (idx: number) => void }) {
  return (
    <nav className="flex items-center gap-1 text-sm mb-4">
      {items.map((item, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <span className="text-gray-300 mx-0.5">/</span>}
          {i < items.length - 1
            ? <button onClick={() => onNav(i)} className="text-indigo-600 hover:underline font-medium">{item}</button>
            : <span className="text-gray-700 font-semibold">{item}</span>}
        </span>
      ))}
    </nav>
  );
}

function ConfirmDelete({ label, onConfirm, onCancel }: { label: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2 text-sm">
      <span className="text-red-600">Delete "{label}"?</span>
      <button onClick={onConfirm} className="text-red-600 font-semibold hover:underline">Yes</button>
      <button onClick={onCancel} className="text-gray-500 hover:underline">Cancel</button>
    </div>
  );
}

function EditCell({ value, onSave, onCancel, type = "text" }: { value: string; onSave: (v: string) => void; onCancel: () => void; type?: string }) {
  const [v, setV] = useState(value);
  return (
    <div className="flex items-center gap-1">
      <input autoFocus type={type} value={v} onChange={e => setV(e.target.value)}
        onKeyDown={e => { if (e.key === "Enter") onSave(v); if (e.key === "Escape") onCancel(); }}
        className="border border-indigo-400 rounded-lg px-2 py-1 text-sm w-full focus:outline-none focus:ring-2 focus:ring-indigo-400/40 bg-white" />
      <button onClick={() => onSave(v)} className="text-emerald-600 font-bold">✓</button>
      <button onClick={onCancel} className="text-red-500 font-bold">✕</button>
    </div>
  );
}

type View = "faculties" | "departments" | "levels";

export default function AdminInstitution() {
  const qc = useQueryClient();
  const [view, setView] = useState<View>("faculties");
  const [selectedFaculty, setSelectedFaculty] = useState<Faculty | null>(null);
  const [selectedDept, setSelectedDept] = useState<Department | null>(null);
  const [editing, setEditing] = useState<{ id: number; field: string } | null>(null);
  const isEditing = (id: number, field: string) => editing?.id === id && editing?.field === field;
  const [confirmDelete, setConfirmDelete] = useState<{ id: number; label: string; type: string } | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState<Record<string, string>>({});
  const [createError, setCreateError] = useState("");

  const { data: facultiesRaw } = useQuery({ queryKey: ["faculties"], queryFn: () => getFaculties().then(r => r.data) });
  const { data: deptsRaw } = useQuery({ queryKey: ["departments", selectedFaculty?.id], queryFn: () => getDepartments(selectedFaculty!.id).then(r => r.data), enabled: !!selectedFaculty });
  const { data: levelsRaw } = useQuery({ queryKey: ["levels", selectedDept?.id], queryFn: () => getLevels(selectedDept!.id).then(r => r.data), enabled: !!selectedDept });
  const { data: coursesRaw } = useQuery({ queryKey: ["courses-dept", selectedDept?.id], queryFn: () => api.get(`/institution/courses/?department=${selectedDept!.id}`).then(r => r.data), enabled: !!selectedDept });

  const faculties = unwrap(facultiesRaw ?? []);
  const departments = unwrap(deptsRaw ?? []);
  const levels = unwrap(levelsRaw ?? []);
  const courses = unwrap(coursesRaw ?? []) as Course[];

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["faculties"] });
    qc.invalidateQueries({ queryKey: ["departments", selectedFaculty?.id] });
    qc.invalidateQueries({ queryKey: ["levels", selectedDept?.id] });
    qc.invalidateQueries({ queryKey: ["courses-dept", selectedDept?.id] });
    qc.invalidateQueries({ queryKey: ["courses"] });
  };

  const patchMut = useMutation({ mutationFn: ({ fn, id, data }: any) => fn(id, data), onSuccess: () => { invalidate(); setEditing(null); } });
  const patch = (fn: any, id: number, field: string, value: any) => patchMut.mutate({ fn, id, data: { [field]: value } });
  const deleteMut = useMutation({ mutationFn: ({ fn, id }: any) => fn(id), onSuccess: () => { invalidate(); setConfirmDelete(null); } });
  const createMut = useMutation({
    mutationFn: ({ fn, data }: any) => fn(data),
    onSuccess: () => { invalidate(); setShowCreate(false); setCreateForm({}); setCreateError(""); },
    onError: (e: any) => { const d = e.response?.data; setCreateError(typeof d === "object" ? Object.values(d).flat().join(" ") : String(d)); },
  });

  const navTo = (idx: number) => {
    if (idx === 0) { setView("faculties"); setSelectedFaculty(null); setSelectedDept(null); }
    if (idx === 1) { setView("departments"); setSelectedDept(null); }
    setShowCreate(false); setCreateForm({});
  };

  const breadcrumb = view === "faculties" ? ["Institution"] : view === "departments" ? ["Institution", selectedFaculty!.name] : ["Institution", selectedFaculty!.name, selectedDept!.name];

  const handleCreate = () => {
    setCreateError("");
    if (view === "faculties") createMut.mutate({ fn: createFaculty, data: createForm });
    else if (view === "departments") createMut.mutate({ fn: createDepartment, data: { ...createForm, faculty: selectedFaculty!.id } });
  };

  const handleCreateCourse = (form: Record<string, string>) => {
    createMut.mutate({ fn: createCourse, data: {
      title: form.title, code: form.code,
      credit_units: Number(form.credit_units || 3),
      is_compulsory: form.is_compulsory === "true",
      department: selectedDept!.id,
      level: Number(form.level),
      lecturer: form.lecturer ? Number(form.lecturer) : null,
    }});
  };

  return (
    <div className="space-y-4 max-w-5xl">
      <div className="rounded-3xl p-6 text-white" style={{ background: "linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)" }}>
        <h1 className="text-2xl font-extrabold">Institution Setup</h1>
        <p className="text-white/70 text-sm mt-1">Manage faculties, departments, levels and courses</p>
      </div>
      <Breadcrumb items={breadcrumb} onNav={navTo} />

      {view === "faculties" && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <p className="text-sm text-gray-500">{faculties.length} facult{faculties.length === 1 ? "y" : "ies"}</p>
            <Button size="sm" onClick={() => setShowCreate(p => !p)}>+ Add Faculty</Button>
          </div>
          {showCreate && (
            <Card>
              <h3 className="font-bold text-gray-800 mb-3">New Faculty</h3>
              <div className="space-y-3">
                {[{ key: "name", label: "Faculty Name" }, { key: "code", label: "Faculty Code" }].map(f => (
                  <Input key={f.key} label={f.label} value={createForm[f.key] || ""} onChange={e => setCreateForm(p => ({ ...p, [f.key]: f.key === "code" ? e.target.value.toUpperCase() : e.target.value }))} />
                ))}
                {createError && <p className="text-xs text-red-500">{createError}</p>}
                <div className="flex gap-2"><Button onClick={handleCreate} disabled={createMut.isPending}>Create</Button><Button variant="ghost" onClick={() => setShowCreate(false)}>Cancel</Button></div>
              </div>
            </Card>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {faculties.map((f: Faculty) => (
              <Card key={f.id} className="cursor-pointer hover:border-indigo-300 hover:shadow-card-md transition-all">
                {confirmDelete?.id === f.id ? (
                  <ConfirmDelete label={f.name} onConfirm={() => deleteMut.mutate({ fn: deleteFaculty, id: f.id })} onCancel={() => setConfirmDelete(null)} />
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex-1 min-w-0" onClick={() => { setSelectedFaculty(f); setView("departments"); setShowCreate(false); }}>
                      {isEditing(f.id, "name") ? <EditCell value={f.name} onSave={v => patch(updateFaculty, f.id, "name", v)} onCancel={() => setEditing(null)} /> : <p className="font-bold text-gray-800 truncate">{f.name}</p>}
                      <p className="text-xs font-mono text-gray-400 mt-0.5">{f.code}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => setEditing({ id: f.id, field: "name" })} className="text-gray-400 hover:text-indigo-600 p-1">✏️</button>
                      <button onClick={() => setConfirmDelete({ id: f.id, label: f.name, type: "faculty" })} className="text-gray-400 hover:text-red-500 p-1">🗑️</button>
                      <button onClick={() => { setSelectedFaculty(f); setView("departments"); }} className="text-gray-400 hover:text-indigo-600 p-1 text-lg">›</button>
                    </div>
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}

      {view === "departments" && selectedFaculty && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <p className="text-sm text-gray-500">{departments.length} department{departments.length !== 1 ? "s" : ""} in {selectedFaculty.name}</p>
            <Button size="sm" onClick={() => setShowCreate(p => !p)}>+ Add Department</Button>
          </div>
          {showCreate && (
            <Card>
              <h3 className="font-bold text-gray-800 mb-3">New Department</h3>
              <div className="space-y-3">
                {[{ key: "name", label: "Department Name" }, { key: "code", label: "Department Code" }].map(f => (
                  <Input key={f.key} label={f.label} value={createForm[f.key] || ""} onChange={e => setCreateForm(p => ({ ...p, [f.key]: f.key === "code" ? e.target.value.toUpperCase() : e.target.value }))} />
                ))}
                {createError && <p className="text-xs text-red-500">{createError}</p>}
                <div className="flex gap-2"><Button onClick={handleCreate} disabled={createMut.isPending}>Create</Button><Button variant="ghost" onClick={() => setShowCreate(false)}>Cancel</Button></div>
              </div>
            </Card>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {departments.map((d: Department) => (
              <Card key={d.id} className="cursor-pointer hover:border-indigo-300 hover:shadow-card-md transition-all">
                {confirmDelete?.id === d.id ? (
                  <ConfirmDelete label={d.name} onConfirm={() => deleteMut.mutate({ fn: deleteDepartment, id: d.id })} onCancel={() => setConfirmDelete(null)} />
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex-1 min-w-0" onClick={() => { setSelectedDept(d); setView("levels"); setShowCreate(false); }}>
                      {isEditing(d.id, "name") ? <EditCell value={d.name} onSave={v => patch(updateDepartment, d.id, "name", v)} onCancel={() => setEditing(null)} /> : <p className="font-bold text-gray-800 truncate">{d.name}</p>}
                      <p className="text-xs font-mono text-gray-400 mt-0.5">{d.code}</p>
                      <Badge label={d.allow_interdepartmental_courses ? "Cross-dept ON" : "Cross-dept OFF"} color={d.allow_interdepartmental_courses ? "green" : "gray"} />
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => setEditing({ id: d.id, field: "name" })} className="text-gray-400 hover:text-indigo-600 p-1">✏️</button>
                      <button onClick={() => api.post(`/institution/departments/${d.id}/toggle_interdepartmental/`).then(invalidate)} className="text-gray-400 hover:text-emerald-600 p-1" title="Toggle cross-dept">🔄</button>
                      <button onClick={() => setConfirmDelete({ id: d.id, label: d.name, type: "dept" })} className="text-gray-400 hover:text-red-500 p-1">🗑️</button>
                      <button onClick={() => { setSelectedDept(d); setView("levels"); }} className="text-gray-400 hover:text-indigo-600 p-1 text-lg">›</button>
                    </div>
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}

      {view === "levels" && selectedDept && (
        <LevelsCoursesView dept={selectedDept} levels={levels} courses={courses} isEditing={isEditing} setEditing={setEditing} patch={patch} confirmDelete={confirmDelete} setConfirmDelete={setConfirmDelete} deleteMut={deleteMut} createMut={createMut} handleCreateCourse={handleCreateCourse} />
      )}
    </div>
  );
}

function LevelsCoursesView({ dept, levels, courses, isEditing, setEditing, patch, confirmDelete, setConfirmDelete, deleteMut, createMut, handleCreateCourse }: any) {
  const [showLevelForm, setShowLevelForm] = useState(false);
  const [levelForm, setLevelForm] = useState({ name: "", max_credit_load: "24" });
  const [showCourseForm, setShowCourseForm] = useState<number | null>(null);
  const [courseForm, setCourseForm] = useState({ title: "", code: "", credit_units: "3", is_compulsory: "true", level: "", lecturer: "" });
  const selectCls2 = "w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all";

  // Fetch lecturers for assignment
  const { data: lecturersData } = useQuery({
    queryKey: ["timetable-lecturers"],
    queryFn: () => api.get("/timetable/slots/lecturers/").then(r => r.data),
  });

  const handleCreateLevel = () => {
    createMut.mutate({ fn: createLevel, data: { name: levelForm.name, max_credit_load: Number(levelForm.max_credit_load), department: dept.id } });
    setShowLevelForm(false); setLevelForm({ name: "", max_credit_load: "24" });
  };

  const levelCourses = (levelId: number) => courses.filter((c: Course) => c.level === levelId);

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-gray-500">{levels.length} level{levels.length !== 1 ? "s" : ""} · {courses.length} course{courses.length !== 1 ? "s" : ""}</p>
        <Button size="sm" onClick={() => setShowLevelForm(p => !p)}>+ Add Level</Button>
      </div>
      {showLevelForm && (
        <Card>
          <h3 className="font-bold text-gray-800 mb-3">New Level</h3>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Level Name (e.g. 100)" value={levelForm.name} onChange={e => setLevelForm(p => ({ ...p, name: e.target.value }))} />
            <Input label="Max Credit Load" type="number" value={levelForm.max_credit_load} onChange={e => setLevelForm(p => ({ ...p, max_credit_load: e.target.value }))} />
          </div>
          <div className="flex gap-2 mt-3"><Button onClick={handleCreateLevel} disabled={!levelForm.name}>Create Level</Button><Button variant="ghost" onClick={() => setShowLevelForm(false)}>Cancel</Button></div>
        </Card>
      )}
      {levels.length === 0 && <p className="text-sm text-gray-400 text-center py-8">No levels yet. Add one above.</p>}
      {levels.map((level: Level) => (
        <Card key={level.id}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              {isEditing(level.id, "name") ? <EditCell value={level.name} onSave={v => patch(updateLevel, level.id, "name", v)} onCancel={() => setEditing(null)} /> : <h3 className="font-bold text-gray-800 text-lg">{level.name} Level</h3>}
              <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">Max {level.max_credit_load} credits</span>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={() => setEditing({ id: level.id, field: "name" })} className="text-gray-400 hover:text-indigo-600 p-1">✏️</button>
              {confirmDelete?.id === level.id ? (
                <ConfirmDelete label={`${level.name} Level`} onConfirm={() => deleteMut.mutate({ fn: deleteLevel, id: level.id })} onCancel={() => setConfirmDelete(null)} />
              ) : (
                <button onClick={() => setConfirmDelete({ id: level.id, label: `${level.name} Level`, type: "level" })} className="text-gray-400 hover:text-red-500 p-1">🗑️</button>
              )}
              <Button size="sm" variant="outline" onClick={() => { setCourseForm({ title: "", code: "", credit_units: "3", is_compulsory: "true", level: String(level.id) }); setShowCourseForm(level.id); }}>+ Course</Button>
            </div>
          </div>
          {showCourseForm === level.id && (
            <div className="bg-indigo-50/50 rounded-2xl p-4 mb-3 space-y-3 border border-indigo-100">
              <h4 className="text-sm font-bold text-gray-700">New Course for {level.name} Level</h4>
              <div className="grid grid-cols-2 gap-3">
                <Input label="Title" value={courseForm.title} onChange={e => setCourseForm(p => ({ ...p, title: e.target.value }))} />
                <Input label="Code" value={courseForm.code} onChange={e => setCourseForm(p => ({ ...p, code: e.target.value.toUpperCase() }))} />
                <Input label="Credit Units" type="number" value={courseForm.credit_units} onChange={e => setCourseForm(p => ({ ...p, credit_units: e.target.value }))} />
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Compulsory?</label>
                  <select className={selectCls2} value={courseForm.is_compulsory} onChange={e => setCourseForm(p => ({ ...p, is_compulsory: e.target.value }))}>
                    <option value="true">Yes — Compulsory</option>
                    <option value="false">No — Elective</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1.5 col-span-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Assign Lecturer (optional)</label>
                  <select className={selectCls2} value={courseForm.lecturer} onChange={e => setCourseForm(p => ({ ...p, lecturer: e.target.value }))}>
                    <option value="">No lecturer assigned</option>
                    {(lecturersData as any[] ?? []).map((l: any) => (
                      <option key={l.id} value={l.id}>{l.name} ({l.username})</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex gap-2"><Button onClick={() => handleCreateCourse(courseForm)} disabled={!courseForm.title || !courseForm.code}>Add Course</Button><Button variant="ghost" onClick={() => setShowCourseForm(null)}>Cancel</Button></div>
            </div>
          )}
          {levelCourses(level.id).length === 0 ? <p className="text-xs text-gray-400 py-2">No courses yet.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left border-b border-gray-100 text-xs">{["Code","Title","Credits","Required",""].map(h=><th key={h} className="pb-2 font-semibold uppercase tracking-wider text-gray-400">{h}</th>)}</tr></thead>
                <tbody>
                  {levelCourses(level.id).map((c: Course, i: number) => (
                    <tr key={c.id} className={`border-b border-gray-50 tr-hover ${i%2===0?"":"bg-gray-50/50"}`}>
                      <td className="py-2 pr-2">{isEditing(c.id,"code")?<EditCell value={c.code} onSave={v=>patch(updateCourse,c.id,"code",v.toUpperCase())} onCancel={()=>setEditing(null)}/>:<span className="font-mono text-xs text-gray-600 cursor-pointer hover:text-indigo-600" onClick={()=>setEditing({id:c.id,field:"code"})}>{c.code}</span>}</td>
                      <td className="py-2 pr-2">{isEditing(c.id,"title")?<EditCell value={c.title} onSave={v=>patch(updateCourse,c.id,"title",v)} onCancel={()=>setEditing(null)}/>:<span className="text-gray-700 cursor-pointer hover:text-indigo-600" onClick={()=>setEditing({id:c.id,field:"title"})}>{c.title}</span>}</td>
                      <td className="py-2 pr-2 text-gray-600">{c.credit_units}</td>
                      <td className="py-2"><Badge label={c.is_compulsory?"Yes":"No"} color={c.is_compulsory?"blue":"gray"}/></td>
                      <td className="py-2">
                        <div className="flex gap-1">
                          <button onClick={()=>setEditing({id:c.id,field:"title"})} className="text-gray-400 hover:text-indigo-600">✏️</button>
                          {confirmDelete?.id===c.id?<ConfirmDelete label={c.code} onConfirm={()=>deleteMut.mutate({fn:deleteCourse,id:c.id})} onCancel={()=>setConfirmDelete(null)}/>:<button onClick={()=>setConfirmDelete({id:c.id,label:c.code,type:"course"})} className="text-gray-400 hover:text-red-500">🗑️</button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

