import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getUsers, approveUser, toggleTimetableEdit, createLecturer, getFaculties, promoteToLecturer } from "@/api/endpoints";
import { unwrap } from "@/api/utils";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import type { User } from "@/types";

type RoleFilter = "all" | "student" | "lecturer" | "super_admin";
const roleColor = (role: string): "blue" | "green" | "gray" => role === "super_admin" ? "blue" : role === "lecturer" ? "green" : "gray";
const selectCls = "w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all";
const tabCls = (active: boolean) => `px-4 py-1.5 rounded-full text-sm font-semibold transition-all capitalize ${active ? "bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md" : "bg-white text-gray-600 border border-gray-200 hover:border-indigo-300"}`;

export default function AdminUsers() {
  const qc = useQueryClient();
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [showCreate, setShowCreate] = useState(false);
  const [createdCreds, setCreatedCreds] = useState<{ username: string; email: string; name: string } | null>(null);
  const [createError, setCreateError] = useState("");
  const [promoteUserId, setPromoteUserId] = useState<number | null>(null);
  const [promoteForm, setPromoteForm] = useState({ staff_id: "", faculty_id: "" });
  const [promoteError, setPromoteError] = useState("");
  const [form, setForm] = useState({ first_name: "", last_name: "", username: "", email: "", phone: "", password: "", staff_id: "", faculty_id: "" });

  const { data: usersData }    = useQuery({ queryKey: ["users"],     queryFn: () => getUsers().then(r => r.data) });
  const { data: facultiesRaw } = useQuery({ queryKey: ["faculties"], queryFn: () => getFaculties().then(r => r.data) });
  const users: User[] = usersData?.results ?? [];
  const faculties = unwrap(facultiesRaw ?? []);
  const filtered = roleFilter === "all" ? users : users.filter(u => u.role === roleFilter);
  const counts = { all: users.length, student: users.filter(u => u.role === "student").length, lecturer: users.filter(u => u.role === "lecturer").length, super_admin: users.filter(u => u.role === "super_admin").length };
  const pendingCount = users.filter(u => !u.is_approved && u.role === "student").length;

  const approveMut = useMutation({ mutationFn: approveUser, onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }) });
  const toggleMut  = useMutation({ mutationFn: toggleTimetableEdit, onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }) });
  const promoteMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: { staff_id: string; faculty_id: number } }) => promoteToLecturer(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["users"] }); setPromoteUserId(null); setPromoteForm({ staff_id: "", faculty_id: "" }); setPromoteError(""); },
    onError: (e: any) => { const d = e.response?.data; setPromoteError(typeof d === "object" ? Object.values(d).flat().join(" ") : String(d)); },
  });
  const createMut = useMutation({
    mutationFn: createLecturer,
    onSuccess: (res) => { qc.invalidateQueries({ queryKey: ["users"] }); setCreatedCreds({ username: res.data.username, email: res.data.email, name: `${res.data.first_name} ${res.data.last_name}` }); setShowCreate(false); setForm({ first_name: "", last_name: "", username: "", email: "", phone: "", password: "", staff_id: "", faculty_id: "" }); setCreateError(""); },
    onError: (e: any) => { const d = e.response?.data; setCreateError(typeof d === "object" ? Object.values(d).flat().join(" ") : String(d)); },
  });

  const f = (key: keyof typeof form) => ({ value: form[key], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm(p => ({ ...p, [key]: e.target.value })) });

  return (
    <div className="space-y-5 max-w-6xl">
      <div className="flex items-center justify-between">
        <div className="rounded-3xl p-6 text-white flex-1 mr-4" style={{ background: "linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)" }}>
          <h1 className="text-2xl font-extrabold">User Management</h1>
          {pendingCount > 0 && <p className="text-white/70 text-sm mt-1">⚠ {pendingCount} student{pendingCount !== 1 ? "s" : ""} pending approval</p>}
        </div>
        <Button onClick={() => { setShowCreate(p => !p); setCreatedCreds(null); }}>+ Create Lecturer</Button>
      </div>

      {createdCreds && (
        <Card className="border-emerald-200 bg-emerald-50/50">
          <p className="text-sm font-bold text-emerald-700 mb-1">✓ Lecturer account created</p>
          <p className="text-sm text-gray-700">Share these credentials with <strong>{createdCreds.name}</strong>:</p>
          <div className="mt-2 bg-white rounded-xl p-3 font-mono text-sm space-y-1 border border-gray-200">
            <p className="text-gray-700">Username: <span className="font-bold text-gray-900">{createdCreds.username}</span></p>
            <p className="text-gray-700">Email: <span className="font-bold text-gray-900">{createdCreds.email}</span></p>
            <p className="text-gray-400 text-xs">Password: as set during creation</p>
          </div>
          <button onClick={() => setCreatedCreds(null)} className="text-xs text-gray-400 hover:text-gray-600 mt-2 transition-colors">Dismiss</button>
        </Card>
      )}

      {showCreate && (
        <Card>
          <h2 className="font-bold text-gray-800 mb-4">New Lecturer Account</h2>
          <div className="grid grid-cols-2 gap-3">
            <Input label="First Name" {...f("first_name")} />
            <Input label="Last Name"  {...f("last_name")} />
            <Input label="Username"   {...f("username")} />
            <Input label="Email" type="email" {...f("email")} />
            <Input label="Phone (optional)" {...f("phone")} />
            <Input label="Staff ID"   {...f("staff_id")} />
            <Input label="Password" type="password" {...f("password")} />
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Faculty</label>
              <select className={selectCls} value={form.faculty_id} onChange={e => setForm(p => ({ ...p, faculty_id: e.target.value }))}>
                <option value="">Select faculty</option>
                {faculties.map(f => <option key={f.id} value={f.id}>{f.name} — {f.code}</option>)}
              </select>
            </div>
          </div>
          {createError && <div className="mt-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3"><p className="text-xs text-red-600">{createError}</p></div>}
          <div className="flex gap-2 mt-4">
            <Button onClick={() => createMut.mutate({ ...form, faculty_id: Number(form.faculty_id) })} disabled={createMut.isPending}>{createMut.isPending ? "Creating…" : "Create Account"}</Button>
            <Button variant="ghost" onClick={() => setShowCreate(false)}>Cancel</Button>
          </div>
        </Card>
      )}

      <div className="flex gap-2 flex-wrap">
        {(["all", "student", "lecturer", "super_admin"] as RoleFilter[]).map(r => (
          <button key={r} onClick={() => setRoleFilter(r)} className={tabCls(roleFilter === r)}>{r.replace("_", " ")} ({counts[r]})</button>
        ))}
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b border-gray-100">
                {["Name", "Username", "Role", "Status", "Actions"].map(h => (
                  <th key={h} className="pb-3 text-xs font-semibold uppercase tracking-wider text-gray-400">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((user, i) => (
                <tr key={user.id} className={`border-b border-gray-50 tr-hover ${i % 2 === 0 ? "" : "bg-gray-50/50"}`}>
                  <td className="py-3">
                    <p className="font-semibold text-gray-800">{user.first_name} {user.last_name}</p>
                    <p className="text-xs text-gray-400">{user.email}</p>
                  </td>
                  <td className="py-3 font-mono text-xs text-gray-500">{user.username}</td>
                  <td className="py-3"><Badge label={user.role.replace("_", " ")} color={roleColor(user.role)} /></td>
                  <td className="py-3"><Badge label={user.is_approved ? "Approved" : "Pending"} color={user.is_approved ? "green" : "amber"} /></td>
                  <td className="py-3">
                    <div className="flex gap-2 flex-wrap">
                      {!user.is_approved && <Button size="sm" onClick={() => approveMut.mutate(user.id)} disabled={approveMut.isPending}>Approve</Button>}
                      {user.role === "student" && <Button size="sm" variant="secondary" onClick={() => { setPromoteUserId(promoteUserId === user.id ? null : user.id); setPromoteError(""); }}>Make Lecturer</Button>}
                      {user.role === "lecturer" && <Button size="sm" variant="ghost" onClick={() => toggleMut.mutate(user.id)}>Timetable Edit</Button>}
                    </div>
                    {promoteUserId === user.id && (
                      <div className="mt-2 bg-indigo-50 border border-indigo-200 rounded-xl p-3 space-y-2">
                        <p className="text-xs font-bold text-indigo-700">Promote {user.first_name} to Lecturer</p>
                        <div className="grid grid-cols-2 gap-2">
                          <Input label="Staff ID" value={promoteForm.staff_id} onChange={e => setPromoteForm(p => ({ ...p, staff_id: e.target.value }))} />
                          <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Faculty</label>
                            <select className={selectCls} value={promoteForm.faculty_id} onChange={e => setPromoteForm(p => ({ ...p, faculty_id: e.target.value }))}>
                              <option value="">Select faculty</option>
                              {faculties.map(f => <option key={f.id} value={f.id}>{f.name} — {f.code}</option>)}
                            </select>
                          </div>
                        </div>
                        {promoteError && <p className="text-xs text-red-500">{promoteError}</p>}
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => promoteMut.mutate({ id: user.id, data: { staff_id: promoteForm.staff_id, faculty_id: Number(promoteForm.faculty_id) } })} disabled={!promoteForm.staff_id || !promoteForm.faculty_id || promoteMut.isPending}>Confirm Promotion</Button>
                          <Button size="sm" variant="ghost" onClick={() => setPromoteUserId(null)}>Cancel</Button>
                        </div>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-gray-400">No users found.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

