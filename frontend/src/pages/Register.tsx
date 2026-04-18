import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { registerStudent, getFaculties, getDepartments, getLevels } from "@/api/endpoints";
import { unwrap } from "@/api/utils";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { CameraCapture } from "@/components/ui/CameraCapture";

const step1Schema = z.object({
  first_name:    z.string().min(1, "Required"),
  last_name:     z.string().min(1, "Required"),
  username:      z.string().min(3, "Min 3 characters"),
  email:         z.string().email("Invalid email"),
  phone:         z.string().optional(),
  password:      z.string().min(6, "Min 6 characters"),
  matric_number: z.string().min(1, "Required"),
  faculty_id:    z.coerce.number().min(1, "Select a faculty"),
  department_id: z.coerce.number().min(1, "Select a department"),
  level_id:      z.coerce.number().min(1, "Select a level"),
});

type Step1Data = z.infer<typeof step1Schema>;

const FACE_GUIDES = [
  { label: "Front",        icon: "😐", instruction: "Look straight at the camera, neutral expression" },
  { label: "Slight Left",  icon: "😶", instruction: "Turn your head slightly to the left" },
  { label: "Slight Right", icon: "😶", instruction: "Turn your head slightly to the right" },
  { label: "Look Up",      icon: "🙂", instruction: "Tilt your chin slightly upward" },
  { label: "Look Down",    icon: "🙂", instruction: "Tilt your chin slightly downward" },
  { label: "With Glasses", icon: "🤓", instruction: "If you wear glasses, take one with them on" },
];
const MIN_PHOTOS = 5;

const selectCls =
  "w-full rounded-xl border border-white/10 bg-base-700/60 px-4 py-2.5 text-sm text-slate-100 outline-none transition-all focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 disabled:opacity-40 disabled:cursor-not-allowed";

export default function Register() {
  const navigate = useNavigate();
  const [step, setStep]                       = useState<1 | 2 | 3>(1);
  const [registeredUserId, setRegisteredUserId] = useState<number | null>(null);
  const [photos, setPhotos]                   = useState<File[]>([]);
  const [previews, setPreviews]               = useState<string[]>([]);
  const [uploadProgress, setUploadProgress]   = useState(0);
  const [uploadDone, setUploadDone]           = useState(false);
  const [serverError, setServerError]         = useState("");
  const [photoTab, setPhotoTab]               = useState<"upload" | "camera">("camera");
  const [selectedFaculty, setSelectedFaculty] = useState<number | "">("");
  const [selectedDept, setSelectedDept]       = useState<number | "">("");

  const { data: facultiesRaw }    = useQuery({ queryKey: ["faculties"],                    queryFn: () => getFaculties().then(r => r.data) });
  const { data: departmentsRaw }  = useQuery({ queryKey: ["departments", selectedFaculty], queryFn: () => getDepartments(selectedFaculty as number).then(r => r.data), enabled: !!selectedFaculty });
  const { data: levelsRaw }       = useQuery({ queryKey: ["levels", selectedDept],         queryFn: () => getLevels(selectedDept as number).then(r => r.data), enabled: !!selectedDept });

  const faculties   = unwrap(facultiesRaw ?? []);
  const departments = unwrap(departmentsRaw ?? []);
  const levels      = unwrap(levelsRaw ?? []);

  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<Step1Data>({ resolver: zodResolver(step1Schema) });

  const onStep1 = async (data: Step1Data) => {
    try {
      setServerError("");
      const res = await registerStudent(data);
      setRegisteredUserId((res.data as any).id);
      setStep(2);
    } catch (e: any) {
      const detail = e.response?.data;
      setServerError(typeof detail === "string" ? detail : JSON.stringify(detail));
    }
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    const newFiles = [...photos, ...files].slice(0, 10);
    setPhotos(newFiles);
    setPreviews(newFiles.map(f => URL.createObjectURL(f)));
  };

  const removePhoto = (idx: number) => {
    const updated = photos.filter((_, i) => i !== idx);
    setPhotos(updated);
    setPreviews(updated.map(f => URL.createObjectURL(f)));
  };

  const uploadPhotos = async () => {
    if (!registeredUserId) return;
    setUploadProgress(0);
    for (let i = 0; i < photos.length; i++) {
      const fd = new FormData();
      fd.append("image", photos[i]);
      fd.append("student_user_id", String(registeredUserId));
      await axios.post("/api/attendance/face-images/register/", fd);
      setUploadProgress(Math.round(((i + 1) / photos.length) * 100));
    }
    setUploadDone(true);
    setStep(3);
  };

  if (step === 3) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-base-950 px-4"
        style={{ backgroundImage: "radial-gradient(at 30% 30%, rgba(124,58,237,0.18) 0px, transparent 55%)" }}
      >
        <div className="glass shadow-card max-w-sm w-full text-center p-10 animate-slide-up">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-success-500 to-accent-500 flex items-center justify-center text-4xl mx-auto mb-5 shadow-glow-cyan">
            🎉
          </div>
          <h2 className="text-2xl font-bold text-slate-100">Registration Complete!</h2>
          <p className="text-sm text-slate-400 mt-3 leading-relaxed">
            Your account and {photos.length} face photo{photos.length !== 1 ? "s" : ""} have been submitted.
            An admin will review and approve your account before you can log in.
          </p>
          <Button className="mt-8 w-full" size="lg" onClick={() => navigate("/login")}>
            Go to Login →
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-base-950 py-10 px-4"
      style={{ backgroundImage: "radial-gradient(at 30% 30%, rgba(124,58,237,0.18) 0px, transparent 55%), radial-gradient(at 75% 75%, rgba(6,182,212,0.12) 0px, transparent 55%)" }}
    >
      <div className="w-full max-w-lg animate-slide-up">
        {/* Logo */}
        <div className="text-center mb-6">
          <span className="text-3xl font-extrabold gradient-text">👁 FaceTrack</span>
          <p className="text-slate-500 text-sm mt-1">Student Registration</p>
        </div>

        {/* Step indicators */}
        <div className="flex items-center gap-2 mb-6">
          {[1, 2].map((s) => (
            <div key={s} className="flex items-center gap-2 flex-1">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
                  step >= s
                    ? "bg-gradient-to-br from-primary-500 to-accent-500 text-white shadow-glow"
                    : "bg-white/10 text-slate-500"
                }`}
              >
                {s}
              </div>
              <span className={`text-sm font-medium ${step >= s ? "text-slate-200" : "text-slate-600"}`}>
                {s === 1 ? "Personal Info" : "Face Photos"}
              </span>
              {s < 2 && <div className="flex-1 h-px bg-white/10 mx-2" />}
            </div>
          ))}
        </div>

        <div className="glass shadow-card p-8">
          {/* ── STEP 1 ── */}
          {step === 1 && (
            <>
              <h1 className="text-xl font-bold text-slate-100 mb-1">Personal Information</h1>
              <p className="text-sm text-slate-500 mb-6">Fill in your details to create an account</p>

              <form onSubmit={handleSubmit(onStep1)} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <Input label="First Name" placeholder="John" {...register("first_name")} error={errors.first_name?.message} />
                  <Input label="Last Name"  placeholder="Doe"  {...register("last_name")}  error={errors.last_name?.message} />
                </div>
                <Input label="Username"      placeholder="johndoe"          {...register("username")}      error={errors.username?.message} />
                <Input label="Email"         type="email" placeholder="john@example.com" {...register("email")} error={errors.email?.message} />
                <Input label="Phone (optional)" placeholder="+234..."       {...register("phone")} />
                <Input label="Matric Number" placeholder="CSC/2021/001"     {...register("matric_number")} error={errors.matric_number?.message} />
                <Input label="Password"      type="password" placeholder="Min 6 characters" autoComplete="new-password" {...register("password")} error={errors.password?.message} />

                {/* Cascading selects */}
                <div className="space-y-3 pt-1">
                  {[
                    {
                      label: "Faculty",
                      disabled: false,
                      value: selectedFaculty,
                      placeholder: "Select faculty",
                      options: faculties,
                      onChange: (val: number) => {
                        setSelectedFaculty(val);
                        setSelectedDept("");
                        setValue("faculty_id", val);
                        setValue("department_id", 0);
                        setValue("level_id", 0);
                      },
                      error: errors.faculty_id?.message,
                    },
                    {
                      label: "Department",
                      disabled: !selectedFaculty,
                      value: selectedDept,
                      placeholder: selectedFaculty ? "Select department" : "Select faculty first",
                      options: departments,
                      onChange: (val: number) => {
                        setSelectedDept(val);
                        setValue("department_id", val);
                        setValue("level_id", 0);
                      },
                      error: errors.department_id?.message,
                    },
                    {
                      label: "Level",
                      disabled: !selectedDept,
                      value: "",
                      placeholder: selectedDept ? "Select level" : "Select department first",
                      options: levels.map(l => ({ ...l, name: `${l.name} Level` })),
                      onChange: (val: number) => setValue("level_id", val),
                      error: errors.level_id?.message,
                    },
                  ].map(({ label, disabled, value, placeholder, options, onChange, error }) => (
                    <div key={label} className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</label>
                      <select
                        className={selectCls}
                        disabled={disabled}
                        value={value}
                        onChange={e => onChange(Number(e.target.value))}
                      >
                        <option value="">{placeholder}</option>
                        {options.map((o: any) => <option key={o.id} value={o.id}>{o.name}</option>)}
                      </select>
                      {error && <p className="text-xs text-danger-400">{error}</p>}
                    </div>
                  ))}
                </div>

                {serverError && (
                  <div className="bg-danger-500/10 border border-danger-500/30 rounded-xl px-4 py-3">
                    <p className="text-sm text-danger-400">{serverError}</p>
                  </div>
                )}

                <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
                  {isSubmitting ? "Submitting…" : "Continue to Face Setup →"}
                </Button>

                <p className="text-center text-sm text-slate-500">
                  Already registered?{" "}
                  <Link to="/login" className="text-primary-300 hover:text-primary-200 font-semibold">Sign in</Link>
                </p>
              </form>
            </>
          )}

          {/* ── STEP 2 ── */}
          {step === 2 && (
            <>
              <h1 className="text-xl font-bold text-slate-100 mb-1">Face Photo Setup</h1>
              <p className="text-sm text-slate-500 mb-5">
                Upload at least{" "}
                <span className="font-semibold text-primary-300">{MIN_PHOTOS} photos</span> for accurate recognition.
              </p>

              {/* Guidelines */}
              <div className="bg-primary-500/10 border border-primary-500/20 rounded-xl p-4 mb-5">
                <p className="text-sm font-semibold text-primary-300 mb-3">📸 Photo Guidelines</p>
                <div className="grid grid-cols-2 gap-2">
                  {FACE_GUIDES.map((g, i) => (
                    <div key={i} className="flex items-start gap-2 bg-white/[0.04] rounded-lg p-2 border border-white/[0.06]">
                      <span className="text-lg">{g.icon}</span>
                      <div>
                        <p className="text-xs font-semibold text-slate-200">{g.label}</p>
                        <p className="text-xs text-slate-500">{g.instruction}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 space-y-1">
                  {["Good lighting — face clearly visible", "Plain background preferred", "No hats or face coverings", "JPEG or PNG, max 5MB each"].map(t => (
                    <p key={t} className="text-xs text-slate-400 flex items-center gap-1">✅ {t}</p>
                  ))}
                </div>
              </div>

              {/* Tab switcher */}
              <div className="flex gap-2 mb-4 p-1 bg-base-800 rounded-xl">
                {(["camera", "upload"] as const).map(t => (
                  <button
                    key={t}
                    onClick={() => setPhotoTab(t)}
                    className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${
                      photoTab === t
                        ? "bg-gradient-to-r from-primary-500 to-accent-500 text-white shadow-glow"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {t === "camera" ? "📷 Live Camera" : "🖼 Upload Photos"}
                  </button>
                ))}
              </div>

              {photoTab === "camera" && (
                <CameraCapture
                  onPhotosChange={files => {
                    setPhotos(files);
                    setPreviews(files.map(f => URL.createObjectURL(f)));
                  }}
                />
              )}

              {photoTab === "upload" && (
                <label className="block border-2 border-dashed border-white/10 rounded-xl p-6 text-center cursor-pointer hover:border-primary-500/50 transition-colors mb-4">
                  <input type="file" accept="image/*" multiple className="hidden" onChange={handlePhotoSelect} />
                  <p className="text-3xl mb-2">🖼</p>
                  <p className="text-sm font-semibold text-slate-300">Click to select photos</p>
                  <p className="text-xs text-slate-500 mt-1">You can select multiple at once</p>
                </label>
              )}

              {/* Progress */}
              <div className="flex items-center justify-between mb-2 mt-3">
                <span className="text-sm text-slate-400">{photos.length} photo{photos.length !== 1 ? "s" : ""} selected</span>
                <span className={`text-sm font-semibold ${photos.length >= MIN_PHOTOS ? "text-success-400" : "text-warning-400"}`}>
                  {photos.length >= MIN_PHOTOS ? "✓ Minimum met" : `${MIN_PHOTOS - photos.length} more needed`}
                </span>
              </div>
              <div className="w-full bg-base-800 rounded-full h-2 mb-4">
                <div
                  className="h-2 rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.min((photos.length / MIN_PHOTOS) * 100, 100)}%`,
                    background: photos.length >= MIN_PHOTOS
                      ? "linear-gradient(to right, #10b981, #34d399)"
                      : "linear-gradient(to right, #f59e0b, #fbbf24)",
                  }}
                />
              </div>

              {/* Previews */}
              {previews.length > 0 && (
                <div className="grid grid-cols-4 gap-2 mb-5">
                  {previews.map((src, i) => (
                    <div key={i} className="relative group">
                      <img src={src} alt={`photo-${i}`} className="rounded-xl object-cover aspect-square w-full border border-white/10" />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-xl flex items-center justify-center">
                        <button onClick={() => removePhoto(i)} className="bg-danger-500 text-white rounded-full w-6 h-6 text-xs flex items-center justify-center">✕</button>
                      </div>
                      <div className="absolute bottom-1 left-1 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded-lg">
                        {FACE_GUIDES[i]?.label ?? `Photo ${i + 1}`}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {uploadProgress > 0 && !uploadDone && (
                <div className="mb-4">
                  <div className="flex justify-between text-xs text-slate-500 mb-1">
                    <span>Uploading…</span><span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full bg-base-800 rounded-full h-2">
                    <div className="h-2 bg-gradient-to-r from-primary-500 to-accent-500 rounded-full transition-all" style={{ width: `${uploadProgress}%` }} />
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                <Button className="flex-1" size="lg" onClick={uploadPhotos} disabled={photos.length < MIN_PHOTOS || uploadProgress > 0}>
                  {uploadProgress > 0 ? `Uploading ${uploadProgress}%…` : `Upload ${photos.length} Photos`}
                </Button>
                <Button variant="ghost" onClick={() => setStep(3)}>Skip</Button>
              </div>
              <p className="text-xs text-slate-600 text-center mt-3">
                You can also upload photos later from your dashboard after approval.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

