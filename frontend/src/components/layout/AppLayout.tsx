import { Outlet } from "react-router-dom";
import { Sidebar, MobileNav } from "./Sidebar";
import { Header } from "./Header";

export function AppLayout() {
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Desktop sidebar */}
      <Sidebar />

      {/* Main content — offset by sidebar on desktop, padded bottom for mobile tab bar */}
      <div className="lg:pl-64 flex flex-col min-h-screen">
        <Header />
        {/* pt-16 for fixed header, pb-20 on mobile for bottom tab bar */}
        <main className="flex-1 p-4 md:p-6 pt-20 pb-24 lg:pb-6 overflow-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom nav */}
      <MobileNav />
    </div>
  );
}
