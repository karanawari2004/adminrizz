import { useState } from "react";
import { Menu } from "lucide-react";
import { Outlet, useNavigate } from "react-router-dom";
import AdminSidebar from "./sidebar/AdminSidebar";
import { PageTransition } from "../Components/MotionEffects";

import "./AdminLayout.css";
import "./components/AdminShared.css";
import "./AdminTheme.css";

export default function AdminLayout() {
  const [theme, setTheme] = useState(() => (
    typeof window !== "undefined" &&
    window.localStorage.getItem("rizztix-admin-theme") === "dark"
      ? "dark"
      : "light"
  ));

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const navigate = useNavigate();

  function logout() {
    navigate("/", { replace: true });
  }

  function toggleMenu() {
    setSidebarOpen((open) => !open);
  }

  function changeTheme(nextTheme) {
    window.localStorage.setItem("rizztix-admin-theme", nextTheme);
    setTheme(nextTheme);
  }

  return (
    <div
      className={`admin-shell ${
        sidebarCollapsed ? "sidebar-collapsed" : ""
      }`}
      data-theme={theme}
    >
      <AdminSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onLogout={logout}
        onCollapseChange={setSidebarCollapsed}
        theme={theme}
      />

      <div className="admin-main">

        {/* MOBILE MENU */}
        <button
          aria-expanded={sidebarOpen}
          aria-label="Toggle admin menu"
          className="admin-mobile-menu-toggle"
          onClick={toggleMenu}
          type="button"
        >
          <Menu size={21} />
        </button>

        <div className="admin-mobile-top-space" aria-hidden="true" />

        {/* PAGE CONTENT */}
        <main className="admin-content">
          <PageTransition>
            <Outlet context={{ theme, setTheme: changeTheme, onLogout: logout }} />
          </PageTransition>
        </main>

      </div>
    </div>
  );
}