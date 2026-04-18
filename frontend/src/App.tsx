import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "@/store/authContext";
import { AppLayout } from "@/components/layout/AppLayout";

// Auth
import Login from "@/pages/Login";
import Register from "@/pages/Register";

// Admin
import AdminDashboard from "@/pages/admin/Dashboard";
import AdminUsers from "@/pages/admin/Users";
import AdminInstitution from "@/pages/admin/Institution";
import FaceTraining from "@/pages/admin/FaceTraining";
import AuditLogs from "@/pages/admin/AuditLogs";
import TimetableBuilder from "@/pages/admin/TimetableBuilder";
import AdminSettings from "@/pages/admin/Settings";

// Lecturer
import LecturerDashboard from "@/pages/lecturer/Dashboard";
import LecturerCourses from "@/pages/lecturer/Courses";
import LecturerAttendance from "@/pages/lecturer/Attendance";
import LecturerLiveSessions from "@/pages/lecturer/LiveSessions";
import Eligibility from "@/pages/lecturer/Eligibility";
import LecturerTimetable from "@/pages/lecturer/Timetable";

// Student
import StudentDashboard from "@/pages/student/Dashboard";
import StudentCourses from "@/pages/student/Courses";
import StudentAttendance from "@/pages/student/Attendance";
import StudentLiveSessions from "@/pages/student/LiveSessions";
import FaceSetup from "@/pages/student/FaceSetup";
import StudentTimetable from "@/pages/student/Timetable";

// Admin extras
import AdminDepartments from "@/pages/admin/Departments";

// Shared
import TimetablePage from "@/pages/shared/Timetable";
import NotificationsPage from "@/pages/shared/Notifications";
import AttendanceScanner from "@/pages/shared/AttendanceScanner";
import Profile from "@/pages/shared/Profile";

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center" style={{background:"linear-gradient(135deg,#f8fafc 0%,#eff6ff 50%,#eef2ff 100%)"}}><span className="gradient-text font-bold text-lg animate-pulse">Loading…</span></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === "super_admin") return <Navigate to="/admin" replace />;
  if (user.role === "lecturer") return <Navigate to="/lecturer" replace />;
  return <Navigate to="/student" replace />;
}

function ProtectedLayout() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="min-h-screen flex items-center justify-center" style={{background:"linear-gradient(135deg,#f8fafc 0%,#eff6ff 50%,#eef2ff 100%)"}}><span className="font-bold text-lg animate-pulse text-royal">Loading…</span></div>;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  return <AppLayout />;
}

function RoleGuard({ role }: { role: string }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return null;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (user.role !== role) {
    // Redirect to their own dashboard
    const home = user.role === "super_admin" ? "/admin" : user.role === "lecturer" ? "/lecturer" : "/student";
    return <Navigate to={home} replace />;
  }
  return <AppLayout />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* ── Admin ── */}
          <Route element={<RoleGuard role="super_admin" />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/admin/institution" element={<AdminInstitution />} />
            <Route path="/admin/departments" element={<AdminDepartments />} />
            <Route path="/admin/face-training" element={<FaceTraining />} />
            <Route path="/admin/audit" element={<AuditLogs />} />
            <Route path="/admin/settings" element={<AdminSettings />} />
            <Route path="/admin/timetable" element={<TimetableBuilder />} />
            <Route path="/admin/scanner" element={<AttendanceScanner />} />
            <Route path="/admin/notifications" element={<NotificationsPage />} />
            <Route path="/admin/profile" element={<Profile />} />
          </Route>

          {/* ── Lecturer ── */}
          <Route element={<RoleGuard role="lecturer" />}>
            <Route path="/lecturer" element={<LecturerDashboard />} />
            <Route path="/lecturer/courses" element={<LecturerCourses />} />
            <Route path="/lecturer/attendance" element={<LecturerAttendance />} />
            <Route path="/lecturer/scanner" element={<AttendanceScanner />} />
            <Route path="/lecturer/eligibility" element={<Eligibility />} />
            <Route path="/lecturer/live" element={<LecturerLiveSessions />} />
            <Route path="/lecturer/timetable" element={<LecturerTimetable />} />
            <Route path="/lecturer/notifications" element={<NotificationsPage />} />
            <Route path="/lecturer/profile" element={<Profile />} />
          </Route>

          {/* ── Student ── */}
          <Route element={<RoleGuard role="student" />}>
            <Route path="/student" element={<StudentDashboard />} />
            <Route path="/student/courses" element={<StudentCourses />} />
            <Route path="/student/attendance" element={<StudentAttendance />} />
            <Route path="/student/live" element={<StudentLiveSessions />} />
            <Route path="/student/face-setup" element={<FaceSetup />} />
            <Route path="/student/timetable" element={<StudentTimetable />} />
            <Route path="/student/notifications" element={<NotificationsPage />} />
            <Route path="/student/profile" element={<Profile />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
