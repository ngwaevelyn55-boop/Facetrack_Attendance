import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useEffect } from "react";
import api from "@/api/client";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

const schema = z.object({
  min_attendance_minutes:        z.coerce.number().min(1).max(300),
  late_threshold_minutes:        z.coerce.number().min(1).max(300),
  session_grace_period_minutes:  z.coerce.number().min(0).max(60),
  default_attendance_threshold_pct: z.coerce.number().min(1).max(100),
  low_attendance_warning_pct:    z.coerce.number().min(1).max(100),
  face_recognition_tolerance:    z.coerce.number().min(0.1).max(1.0),
  face_recognition_model:        z.enum(["hog", "cnn"]),
  default_max_credit_load:       z.coerce.number().min(1).max(100),
  default_auto_start_attendance: z.boolean(),
  default_allow_interdepartmental: z.boolean(),
});

type FormData = z.infer<typeof schema>;

interface Section {
  title: string;
  description: string;
  icon: string;
  fields: {
    key: keyof FormData;
    label: string;
    description: string;
    type?: "number" | "toggle" | "select";
    options?: { value: string; label: string }[];
    min?: number; max?: number; step?: number;
  }[];
}

const SECTIONS: Section[] = [
  {
    title: "Attendance Presence Rules",
    description: "Define how long a student must be detected to receive each mark.",
    icon: "✅",
    fields: [
      {
        key: "min_attendance_minutes",
        label: "Minimum Minutes for Present",
        description: "Student must be detected for at least this many minutes to be marked Present.",
        type: "number", min: 1, max: 300,
      },
      {
        key: "late_threshold_minutes",
        label: "Minimum Minutes for Late",
        description: "Detected for at least this many minutes but less than the Present threshold → marked Late.",
        type: "number", min: 1, max: 300,
      },
      {
        key: "session_grace_period_minutes",
        label: "Session Grace Period (minutes)",
        description: "Attendance can still be marked this many minutes after the timetable slot ends.",
        type: "number", min: 0, max: 60,
      },
    ],
  },
  {
    title: "Exam Eligibility",
    description: "Thresholds for determining if a student qualifies for exams.",
    icon: "🎓",
    fields: [
      {
        key: "default_attendance_threshold_pct",
        label: "Default Attendance Threshold (%)",
        description: "Minimum attendance percentage required for exam eligibility. Applied to new courses.",
        type: "number", min: 1, max: 100,
      },
      {
        key: "low_attendance_warning_pct",
        label: "Low Attendance Warning (%)",
        description: "Send a notification to the student when their attendance drops below this percentage.",
        type: "number", min: 1, max: 100,
      },
    ],
  },
  {
    title: "Face Recognition",
    description: "Configure the face recognition engine behaviour.",
    icon: "🤖",
    fields: [
      {
        key: "face_recognition_tolerance",
        label: "Recognition Tolerance",
        description: "Lower = stricter matching (fewer false positives). Recommended: 0.4–0.6.",
        type: "number", min: 0.1, max: 1.0, step: 0.05,
      },
      {
        key: "face_recognition_model",
        label: "Detection Model",
        description: "HOG is faster and works on CPU. CNN is more accurate but requires a GPU.",
        type: "select",
        options: [
          { value: "hog", label: "HOG — Faster (CPU)" },
          { value: "cnn", label: "CNN — More Accurate (GPU)" },
        ],
      },
    ],
  },
  {
    title: "Defaults for New Records",
    description: "These values are applied automatically when creating new courses, levels, or departments.",
    icon: "⚙️",
    fields: [
      {
        key: "default_max_credit_load",
        label: "Default Max Credit Load",
        description: "Applied to new levels when no value is specified.",
        type: "number", min: 1, max: 100,
      },
      {
        key: "default_auto_start_attendance",
        label: "Auto-Start Attendance by Default",
        description: "New courses will have auto-start attendance enabled by default.",
        type: "toggle",
      },
      {
        key: "default_allow_interdepartmental",
        label: "Allow Cross-Department Courses by Default",
        description: "New departments will allow students from other departments to register.",
        type: "toggle",
      },
    ],
  },
];

export default function AdminSettings() {
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["system-settings"],
    queryFn: () => api.get("/settings/").then(r => r.data),
  });

  const { register, handleSubmit, reset, watch, setValue, formState: { errors, isDirty, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (data) reset(data);
  }, [data, reset]);

  const saveMut = useMutation({
    mutationFn: (values: FormData) => api.patch("/settings/", values),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["system-settings"] });
    },
  });

  if (isLoading) return <p className="text-sm text-gray-400 p-6">Loading settings...</p>;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-navy">System Settings</h1>
        <p className="text-sm text-gray-500 mt-1">
          Configure global rules for attendance, eligibility, and face recognition.
        </p>
      </div>

      {saveMut.isSuccess && (
        <div className="bg-green-50 border border-emerald text-emerald text-sm p-3 rounded-lg">
          ✓ Settings saved successfully.
        </div>
      )}

      <form onSubmit={handleSubmit(d => saveMut.mutate(d))} className="space-y-6">
        {SECTIONS.map(section => (
          <Card key={section.title}>
            <div className="flex items-center gap-2 mb-4">
              <span className="text-xl">{section.icon}</span>
              <div>
                <h2 className="font-semibold text-navy">{section.title}</h2>
                <p className="text-xs text-gray-500">{section.description}</p>
              </div>
            </div>

            <div className="space-y-4">
              {section.fields.map(field => (
                <div key={field.key} className="flex items-start justify-between gap-6">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-800">{field.label}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{field.description}</p>
                    {errors[field.key] && (
                      <p className="text-xs text-crimson mt-1">{errors[field.key]?.message as string}</p>
                    )}
                  </div>

                  <div className="shrink-0 w-48">
                    {field.type === "toggle" ? (
                      <button
                        type="button"
                        onClick={() => setValue(field.key as any, !watch(field.key as any), { shouldDirty: true })}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                          watch(field.key as any) ? "bg-emerald" : "bg-gray-200"
                        }`}
                      >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                          watch(field.key as any) ? "translate-x-6" : "translate-x-1"
                        }`} />
                      </button>
                    ) : field.type === "select" ? (
                      <select
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        {...register(field.key as any)}
                      >
                        {field.options?.map(o => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        type="number"
                        {...register(field.key as any)}
                        // @ts-ignore
                        min={field.min}
                        max={field.max}
                        step={field.step ?? 1}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        ))}

        <div className="flex gap-3 pb-6">
          <Button type="submit" disabled={!isDirty || isSubmitting}>
            {isSubmitting ? "Saving..." : "Save Settings"}
          </Button>
          <Button type="button" variant="ghost" onClick={() => reset(data)} disabled={!isDirty}>
            Reset Changes
          </Button>
        </div>
      </form>
    </div>
  );
}

