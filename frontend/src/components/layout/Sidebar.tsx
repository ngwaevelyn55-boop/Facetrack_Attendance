import { useState } from "react";
import { NavLink } from "react-router-dom";
import { clsx } from "clsx";
import { useAuth } from "@/store/authContext";
import type { Role } from "@/types";

export interface NavItem { label: string; to: string; icon: string; }

// ── All nav items per role ────────────────────────────────────────────────────
export const navByRole: Record<Role, NavItem[]> = {
  super_admin: [
    { label: "Dashboard",     to: "/admin",               icon: "⬡" },
    { label: "Users",         to: "/admin/users",         icon: "👥" },
    { label: "Institution",   to: "/admin/institution",   icon: "🏛" },
    { label: "Departments",   to: "/admin/departments",   icon: "⚙" },
    { label: "Timetable",     to: "/admin/timetable",     icon: "📅" },
    { label: "Attendance",    to: "/admin/scanner",       icon: "📷" },
    { label: "Face Training", to: "/admin/face-training", icon: "🤖" },
    { label: "Audit Logs",    to: "/admin/audit",         icon: "📋" },
    { label: "Settings",      to: "/admin/settings",      icon: "🔧" },
    { label: "Notifications", to: "/admin/notifications", icon: "🔔" },
    { label: "Profile",       to: "/admin/profile",       icon: "👤" },
  ],
  lecturer: [
    { label: "Dashboard",     to: "/lecturer",               icon: "⬡" },
    { label: "My Courses",    to: "/lecturer/courses",       icon: "📚" },
    { label: "Attendance",    to: "/lecturer/attendance",    icon: "✅" },
    { label: "Scanner",       to: "/lecturer/scanner",       icon: "📷" },
    { label: "Eligibility",   to: "/lecturer/eligibility",   icon: "🎓" },
    { label: "Timetable",     to: "/lecturer/timetable",     icon: "📅" },
    { label: "Live Sessions", to: "/lecturer/live",          icon: "🎥" },
    { label: "Notifications", to: "/lecturer/notifications", icon: "🔔" },
    { label: "Profile",       to: "/lecturer/profile",       icon: "👤" },
  ],
  student: [
    { label: "Dashboard",     to: "/student",               icon: "⬡" },
    { label: "My Courses",    to: "/student/courses",       icon: "📚" },
    { label: "Timetable",     to: "/student/timetable",     icon: "📅" },
    { label: "Attendance",    to: "/student/attendance",    icon: "✅" },
    { label: "Live Sessions", to: "/student/live",          icon: "🎥" },
    { label: "Face Setup",    to: "/student/face-setup",    icon: "🤳" },
    { label: "Notifications", to: "/student/notifications", icon: "🔔" },
    { label: "Profile",       to: "/student/profile",       icon: "👤" },
  ],
};

// First 4 items appear in the mobile bottom bar; rest go in "More" drawer
const BOTTOM_COUNT = 4;

const sidebarBg: Record<Role, string> = {
  super_admin: "linear-gradient(160deg,#1e1b4b 0%,#312e81 40%,#4c1d95 100%)",
  lecturer:    "linear-gradient(160deg,#1e1b4b 0%,#3730a3 40%,#4c1d95 100%)",
  student:     "linear-gradient(160deg,#1e1b4b 0%,#6b21a8 50%,#9d174d 100%)",
};

const activeNavClass: Record<Role, string> = {
  super_admin: "nav-active-admin",
  lecturer:    "nav-active-student",
  student:     "nav-active-student",
};

const roleBadge: Record<Role, { label: string; cls: string }> = {
  super_admin: { label: "Admin",    cls: "bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40" },
  lecturer:    { label: "Lecturer", cls: "bg-cyan-400/20  text-cyan-300  ring-1 ring-cyan-400/40"  },
  student:     { label: "Student",  cls: "bg-pink-400/20  text-pink-300  ring-1 ring-pink-400/40"  },
};

// ── Desktop sidebar ───────────────────────────────────────────────────────────
export function Sidebar() {
  const { user, logout } = useAuth();
  if (!user) return null;

  const items  = navByRole[user.role];
  const bg     = sidebarBg[user.role];
  const active = activeNavClass[user.role];
  const badge  = roleBadge[user.role];

  return (
    <aside
      className="hidden lg:flex fixed left-0 top-0 h-full w-64 flex-col z-40 overflow-hidden"
      style={{ background: bg }}
    >
      {/* Brand */}
      <div className="px-5 py-5 border-b border-white/10">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-lg shadow-lg">👁</div>
          <div>
            <p className="font-extrabold text-base tracking-tight gradient-text-light">FaceTrack</p>
            <p className="text-[10px] text-white/40 uppercase tracking-widest">Attendance System</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-500 flex items-center justify-center text-sm font-bold text-white shadow-lg shrink-0">
            {user.first_name?.[0]?.toUpperCase() ?? user.username?.[0]?.toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">
              {user.first_name ? `${user.first_name} ${user.last_name}` : user.username}
            </p>
            <span className={clsx("text-[10px] px-2 py-0.5 rounded-full font-semibold", badge.cls)}>{badge.label}</span>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {items.map(item => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to.split("/").length === 2}
            className={({ isActive }) =>
              clsx("flex items-center gap-3 px-3 py-2.5 text-sm font-medium transition-all duration-150",
                isActive ? active : "nav-idle")
            }
          >
            <span className="text-base w-5 text-center">{item.icon}</span>
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="px-3 pb-5 pt-2 border-t border-white/10">
        <button
          onClick={logout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-white/60 hover:bg-gradient-to-r hover:from-red-500/20 hover:to-pink-500/20 hover:text-red-300 transition-all"
        >
          <span className="text-base w-5 text-center">🚪</span>Logout
        </button>
      </div>
    </aside>
  );
}

// ── Mobile bottom tab bar + "More" drawer ─────────────────────────────────────
export function MobileNav() {
  const { user, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  if (!user) return null;

  const items      = navByRole[user.role];
  const primary    = items.slice(0, BOTTOM_COUNT);
  const secondary  = items.slice(BOTTOM_COUNT);
  const bg         = sidebarBg[user.role];
  const active     = activeNavClass[user.role];

  return (
    <>
      {/* Bottom tab bar */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-50 flex items-stretch border-t border-white/10 safe-area-pb"
        style={{ background: bg }}
      >
        {primary.map(item => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to.split("/").length === 2}
            className={({ isActive }) =>
              clsx(
                "flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold transition-all",
                isActive ? "text-white" : "text-white/50"
              )
            }
          >
            {({ isActive }) => (
              <>
                <span className={clsx("text-xl leading-none transition-transform", isActive && "scale-110")}>{item.icon}</span>
                <span className="leading-none">{item.label}</span>
                {isActive && <span className="w-1 h-1 rounded-full bg-white mt-0.5" />}
              </>
            )}
          </NavLink>
        ))}

        {/* More button */}
        {secondary.length > 0 && (
          <button
            onClick={() => setDrawerOpen(true)}
            className="flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold text-white/50 hover:text-white transition-all"
          >
            <span className="text-xl leading-none">☰</span>
            <span className="leading-none">More</span>
          </button>
        )}
      </nav>

      {/* Drawer overlay */}
      {drawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end"
          onClick={() => setDrawerOpen(false)}
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />

          {/* Sheet */}
          <div
            className="relative rounded-t-3xl overflow-hidden pb-safe"
            style={{ background: bg }}
            onClick={e => e.stopPropagation()}
          >
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full bg-white/30" />
            </div>

            {/* User info */}
            <div className="px-5 py-3 border-b border-white/10 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center text-sm font-bold text-white">
                {user.first_name?.[0]?.toUpperCase() ?? user.username?.[0]?.toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-semibold text-white">
                  {user.first_name ? `${user.first_name} ${user.last_name}` : user.username}
                </p>
                <p className="text-xs text-white/50 capitalize">{user.role.replace("_", " ")}</p>
              </div>
            </div>

            {/* Secondary nav items */}
            <div className="px-3 py-3 grid grid-cols-4 gap-2">
              {secondary.map(item => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setDrawerOpen(false)}
                  className={({ isActive }) =>
                    clsx(
                      "flex flex-col items-center gap-1 p-3 rounded-2xl text-[11px] font-semibold transition-all",
                      isActive ? "bg-white/20 text-white" : "text-white/70 hover:bg-white/10"
                    )
                  }
                >
                  <span className="text-2xl">{item.icon}</span>
                  <span className="text-center leading-tight">{item.label}</span>
                </NavLink>
              ))}
            </div>

            {/* Logout */}
            <div className="px-5 pb-6 pt-2 border-t border-white/10">
              <button
                onClick={() => { logout(); setDrawerOpen(false); }}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-semibold text-red-300 bg-red-500/10 hover:bg-red-500/20 transition-all"
              >
                🚪 Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
