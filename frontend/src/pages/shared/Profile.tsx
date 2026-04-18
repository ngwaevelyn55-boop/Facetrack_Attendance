import { useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/store/authContext";
import api from "@/api/client";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";

const MEDIA_BASE = "http://localhost:8000";

export default function Profile() {
  const { user, login } = useAuth();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    first_name: user?.first_name || "",
    last_name:  user?.last_name  || "",
    phone:      user?.phone      || "",
  });
  const [saveError, setSaveError] = useState("");
  const [saved, setSaved] = useState(false);

  // Fetch role-specific profile data
  const { data: profileData } = useQuery({
    queryKey: ["my-profile-detail"],
    queryFn: async () => {
      if (!user) return null;
      if (user.role === "student") {
        const regs = await api.get("/courses/registrations/available/");
        const profile = await api.get("/auth/users/me/");
        return { regs: regs.data, profile: profile.data };
      }
      if (user.role === "lecturer") {
        const courses = await api.get("/institution/courses/");
        return { courses: courses.data };
      }
      return null;
    },
    enabled: !!user,
  });

  const saveMut = useMutation({
    mutationFn: (data: FormData | object) => {
      if (data instanceof FormData) {
        return api.patch("/auth/users/me/", data, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      }
      return api.patch("/auth/users/me/", data);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["me"] });
      setSaved(true);
      setEditing(false);
      setSaveError("");
      setTimeout(() => setSaved(false), 3000);
    },
    onError: (e: any) => {
      const d = e.response?.data;
      setSaveError(typeof d === "object" ? Object.values(d).flat().join(" ") : String(d));
    },
  });

  const handleSave = () => {
    setSaveError("");
    saveMut.mutate(form);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("profile_photo", file);
    saveMut.mutate(fd);
  };

  const roleColor = user?.role === "super_admin" ? "blue" : user?.role === "lecturer" ? "green" : "gray";
  const roleLabel = user?.role?.replace("_", " ") || "";

  const avatarUrl = user?.profile_photo
    ? `${MEDIA_BASE}${user.profile_photo}`
    : null;

  const initials = `${user?.first_name?.[0] || ""}${user?.last_name?.[0] || ""}`.toUpperCase() || user?.username?.[0]?.toUpperCase() || "?";

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-navy">My Profile</h1>

      {saved && (
        <div className="bg-green-50 border border-emerald text-emerald text-sm p-3 rounded-lg">
          ✓ Profile updated successfully.
        </div>
      )}

      {/* Avatar + basic info */}
      <Card>
        <div className="flex items-start gap-5">
          {/* Avatar */}
          <div className="relative shrink-0">
            <div
              className="w-20 h-20 rounded-2xl flex items-center justify-center text-2xl font-bold text-white overflow-hidden"
              style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)" }}
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt="avatar" className="w-full h-full object-cover" />
              ) : (
                initials
              )}
            </div>
            <button
              onClick={() => fileRef.current?.click()}
              className="absolute -bottom-1 -right-1 bg-white border border-gray-200 rounded-full w-7 h-7 flex items-center justify-center text-sm shadow hover:bg-gray-50 transition-colors"
              title="Change photo"
            >
              📷
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
          </div>

          {/* Name + role */}
          <div className="flex-1">
            {editing ? (
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="First Name"
                  value={form.first_name}
                  onChange={e => setForm(p => ({ ...p, first_name: e.target.value }))}
                />
                <Input
                  label="Last Name"
                  value={form.last_name}
                  onChange={e => setForm(p => ({ ...p, last_name: e.target.value }))}
                />
              </div>
            ) : (
              <h2 className="text-xl font-bold text-navy">
                {user?.first_name} {user?.last_name}
              </h2>
            )}
            <p className="text-sm text-gray-500 mt-0.5">@{user?.username}</p>
            <div className="flex items-center gap-2 mt-2">
              <Badge label={roleLabel} color={roleColor} />
              <Badge label={user?.is_approved ? "Approved" : "Pending"} color={user?.is_approved ? "green" : "amber"} />
            </div>
          </div>

          <Button size="sm" variant="ghost" onClick={() => { setEditing(p => !p); setSaveError(""); }}>
            {editing ? "Cancel" : "✏️ Edit"}
          </Button>
        </div>

        {editing && (
          <div className="mt-4 space-y-3 border-t pt-4">
            <Input
              label="Phone"
              value={form.phone}
              onChange={e => setForm(p => ({ ...p, phone: e.target.value }))}
              placeholder="+1 234 567 8900"
            />
            {saveError && <p className="text-xs text-crimson">{saveError}</p>}
            <Button onClick={handleSave} disabled={saveMut.isPending}>
              {saveMut.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        )}
      </Card>

      {/* Contact info */}
      <Card>
        <h3 className="font-semibold text-navy mb-3">Contact Information</h3>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-500">Email</span>
            <span className="font-medium">{user?.email}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Phone</span>
            <span className="font-medium">{user?.phone || "—"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Username</span>
            <span className="font-mono text-xs">{user?.username}</span>
          </div>
        </div>
      </Card>

      {/* Role-specific info */}
      {user?.role === "student" && profileData && (
        <Card>
          <h3 className="font-semibold text-navy mb-3">Academic Info</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Registered Courses</span>
              <span className="font-medium">
                {(profileData.regs as any[])?.filter((c: any) => c.status === "offered").length ?? 0}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Total Credit Units</span>
              <span className="font-medium">
                {(profileData.regs as any[])
                  ?.filter((c: any) => c.status === "offered")
                  .reduce((s: number, c: any) => s + (c.credit_units || 0), 0) ?? 0}
              </span>
            </div>
          </div>
        </Card>
      )}

      {user?.role === "lecturer" && profileData && (
        <Card>
          <h3 className="font-semibold text-navy mb-3">Teaching Info</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Assigned Courses</span>
              <span className="font-medium">
                {Array.isArray(profileData.courses)
                  ? profileData.courses.length
                  : (profileData.courses as any)?.results?.length ?? 0}
              </span>
            </div>
          </div>
        </Card>
      )}

      {user?.role === "super_admin" && (
        <Card>
          <h3 className="font-semibold text-navy mb-3">Admin Info</h3>
          <p className="text-sm text-gray-500">
            You have full system access. Use the sidebar to manage users, institution setup, timetables, and settings.
          </p>
        </Card>
      )}
    </div>
  );
}

