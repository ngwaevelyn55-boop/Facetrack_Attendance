import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { useAuth } from "@/store/authContext";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { useState } from "react";

const schema = z.object({
  username: z.string().min(1, "Required"),
  password: z.string().min(1, "Required"),
});
type FormData = z.infer<typeof schema>;

export default function Login() {
  const { login } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();
  const from = (location.state as any)?.from?.pathname || "/";
  const [error, setError] = useState("");

  const { register, handleSubmit, formState: { errors, isSubmitting } } =
    useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    try {
      setError("");
      await login(data.username, data.password);
      navigate(from, { replace: true });
    } catch (e: any) {
      const status = e?.response?.status;
      const detail = e?.response?.data?.detail ?? "";
      if (detail.includes("pending admin approval")) setError(detail);
      else if (status === 401) setError("Invalid username or password.");
      else setError("Something went wrong. Please try again.");
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{ background: "linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)" }}
    >
      <div className="w-full max-w-sm animate-slide-up">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-500 shadow-xl mb-4">
            <span className="text-3xl">👁</span>
          </div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">FaceTrack</h1>
          <p className="text-white/60 text-sm mt-1">Smart Attendance System</p>
        </div>

        {/* Card */}
        <div className="bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl p-8 border border-white/50">
          <h2 className="text-xl font-bold text-gray-900 mb-1">Welcome back</h2>
          <p className="text-sm text-gray-500 mb-6">Sign in as Admin, Lecturer, or Student</p>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Input label="Username" placeholder="Enter your username" {...register("username")} error={errors.username?.message} />
            <Input label="Password" type="password" placeholder="••••••••" {...register("password")} error={errors.password?.message} />

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}

            <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
              {isSubmitting ? "Signing in…" : "Sign In →"}
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-gray-100 space-y-1 text-center">
            <p className="text-sm text-gray-500">
              New student?{" "}
              <Link to="/register" className="text-indigo-600 hover:text-indigo-700 font-semibold transition-colors">
                Register here
              </Link>
            </p>
            <p className="text-xs text-gray-400">Lecturers — use credentials provided by your admin</p>
          </div>
        </div>
      </div>
    </div>
  );
}

