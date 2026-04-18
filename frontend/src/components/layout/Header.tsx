import { useLocation, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/store/authContext";
import { getNotifications } from "@/api/endpoints";

function useBreadcrumb() {
  const { pathname } = useLocation();
  const segments = pathname.split("/").filter(Boolean);
  return segments.map((seg, i) => ({
    label: seg.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    to: "/" + segments.slice(0, i + 1).join("/"),
    isLast: i === segments.length - 1,
  }));
}

export function Header() {
  const { user } = useAuth();
  const crumbs = useBreadcrumb();

  const { data } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => getNotifications().then((r) => r.data),
    enabled: !!user,
    refetchInterval: 30_000,
  });

  const unread = (data?.results ?? []).filter((n) => !n.is_read).length;

  const notifPath =
    user?.role === "super_admin" ? "/admin/notifications"
    : user?.role === "lecturer"  ? "/lecturer/notifications"
    : "/student/notifications";

  return (
    <header className="fixed top-0 right-0 left-0 lg:left-64 z-30 h-16 bg-white/80 backdrop-blur-lg border-b border-gray-100 flex items-center justify-between px-4 md:px-6">
      {/* Logo on mobile (sidebar hidden) + breadcrumb on desktop */}
      <div className="flex items-center gap-3">
        {/* Mobile brand */}
        <div className="lg:hidden flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-base shadow">👁</div>
          <span className="font-extrabold text-sm gradient-text">FaceTrack</span>
        </div>

        {/* Desktop breadcrumb */}
        <nav className="hidden lg:flex items-center gap-1 text-sm">
          {crumbs.map((crumb, i) => (
            <span key={crumb.to} className="flex items-center gap-1">
              {i > 0 && <span className="text-gray-300 mx-0.5">/</span>}
              {crumb.isLast ? (
                <span className="font-bold gradient-text">{crumb.label}</span>
              ) : (
                <Link to={crumb.to} className="text-gray-400 hover:text-indigo-600 transition-colors">
                  {crumb.label}
                </Link>
              )}
            </span>
          ))}
        </nav>

        {/* Mobile: current page label */}
        <span className="lg:hidden text-sm font-bold text-gray-800">
          {crumbs[crumbs.length - 1]?.label ?? ""}
        </span>
      </div>

      {/* Right */}
      <div className="flex items-center gap-3">
        <Link to={notifPath} className="relative text-gray-400 hover:text-indigo-600 transition-colors">
          <span className="text-xl">🔔</span>
          {unread > 0 && (
            <span className="absolute -top-1 -right-1 bg-gradient-to-r from-pink-500 to-rose-500 text-white text-[10px] rounded-full w-4 h-4 flex items-center justify-center font-bold animate-pulse">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Link>

        <Link
          to={user?.role === "super_admin" ? "/admin/profile" : user?.role === "lecturer" ? "/lecturer/profile" : "/student/profile"}
          className="flex items-center gap-2 hover:opacity-80 transition-opacity"
        >
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-500 text-white flex items-center justify-center text-sm font-bold shadow-md overflow-hidden">
            {user?.profile_photo
              ? <img src={`http://localhost:8000${user.profile_photo}`} alt="avatar" className="w-full h-full object-cover" />
              : (user?.first_name?.[0]?.toUpperCase() ?? user?.username?.[0]?.toUpperCase())}
          </div>
          <div className="hidden sm:block">
            <p className="text-sm font-semibold text-gray-800 leading-none">
              {user?.first_name ? `${user.first_name} ${user.last_name}` : user?.username}
            </p>
            <p className="text-xs text-gray-400 capitalize mt-0.5">{user?.role?.replace("_", " ")}</p>
          </div>
        </Link>
      </div>
    </header>
  );
}
