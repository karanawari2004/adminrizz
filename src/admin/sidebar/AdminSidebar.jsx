import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";

import {
  BarChart3,
  CalendarDays,
  CalendarCheck,
  Building2,
  Users,
  Tags,
  Music,
  Mic2,
  Armchair,
  KeyRound,
  LogOut,
  ChevronDown,
  ChevronLeft,
  X,
} from "lucide-react";

import "./AdminSidebar.css";

/* =====================================================
   LOGO FILES (put these in your /public folder)
===================================================== */

const LOGO_LIGHT = "/rizztixx-logo-light-theme.png";
const LOGO_DARK = "/rizztixx-logo-dark-theme.png";
const LOGO_ICON = "/rizztixx-icon.png";

/* =====================================================
   ROUTE GROUPS
   (a parent opens + highlights when one of its pages
   is the current route)
===================================================== */

const SALES_PATHS = ["/admin/sales-report", "/admin/event-end-report"];

const EVENT_PATHS = [
  "/admin/events",
  "/admin/event-phases",
  "/admin/clubs",
  "/admin/club-managers",
  "/admin/categories",
  "/admin/genres",
];

const matches = (pathname, paths) =>
  paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));

/* =====================================================
   THEME DETECTION
   The sidebar follows whatever theme your page uses, so
   it no longer depends on one exact wrapper class.
   It understands:
     - data-theme="dark" on .admin-shell / <html> / <body>
     - class "dark", "dark-mode" or "dark-theme"
     - localStorage "theme" (fallback)
   You can also force it with the `theme` prop.
===================================================== */

const DARK_CLASS = /(^|\s)(dark|dark-mode|dark-theme)(\s|$)/;

function resolveTheme(el) {
  if (typeof document === "undefined") return "light";

  const holder = el ? el.closest("[data-theme]") : null;

  const attr =
    holder?.getAttribute("data-theme") ??
    document.documentElement.getAttribute("data-theme") ??
    document.body?.getAttribute("data-theme");

  if (attr) return attr.toLowerCase().includes("dark") ? "dark" : "light";

  const nodes = [document.documentElement, document.body, el?.closest(".admin-shell")];
  if (nodes.some((n) => n && DARK_CLASS.test(n.className || ""))) return "dark";

  try {
    const saved =
      localStorage.getItem("theme") ||
      localStorage.getItem("admin-theme") ||
      localStorage.getItem("rizztixx-theme");
    if (saved) return saved.toLowerCase().includes("dark") ? "dark" : "light";
  } catch {
    /* storage unavailable */
  }

  return "light";
}

/* =====================================================
   NAVIGATION ITEM
   - sub   : smaller submenu variant
   - index : position inside a submenu (drives the stagger)
===================================================== */

function NavItem({ to, icon: Icon, label, collapsed, onClick, sub, index = 0 }) {
  return (
    <NavLink
      to={to}
      end
      onClick={onClick}
      title={collapsed ? label : undefined}
      style={{ "--i": index }}
      className={({ isActive }) =>
        `mini-nav-link${sub ? " sub" : ""}${isActive ? " active" : ""}`
      }
    >
      <span className="nav-icon">
        <Icon size={sub ? 15 : 19} strokeWidth={1.9} />
      </span>
      <span className="nav-label">{label}</span>
    </NavLink>
  );
}

/* =====================================================
   SIDEBAR COMPONENT
===================================================== */

export default function AdminSidebar({
  isOpen,
  onClose,
  onLogout,
  onCollapseChange,
  theme: themeProp, // optional: "dark" | "light"
}) {
  const { pathname } = useLocation();
  const asideRef = useRef(null);

  const salesActive = matches(pathname, SALES_PATHS);
  const eventsActive = matches(pathname, EVENT_PATHS);

  const [collapsed, setCollapsed] = useState(false);
  const [salesOpen, setSalesOpen] = useState(salesActive);
  const [eventsOpen, setEventsOpen] = useState(eventsActive);
  const [autoTheme, setAutoTheme] = useState("light");

  const theme = themeProp || autoTheme;

  /* FOLLOW THE PAGE THEME */

  useLayoutEffect(() => {
    if (themeProp) return undefined;

    const update = () => setAutoTheme(resolveTheme(asideRef.current));
    update();

    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      subtree: true,
      attributeFilter: ["data-theme", "class"],
    });

    window.addEventListener("storage", update);

    return () => {
      observer.disconnect();
      window.removeEventListener("storage", update);
    };
  }, [themeProp]);

  /* OPEN THE GROUP THAT OWNS THE CURRENT PAGE */

  useEffect(() => {
    if (salesActive) setSalesOpen(true);
    if (eventsActive) setEventsOpen(true);
  }, [salesActive, eventsActive]);

  /* CLOSE MOBILE SIDEBAR */

  const closeSidebar = () => {
    if (onClose) onClose();
  };

  /* COLLAPSE / EXPAND SIDEBAR */

  const handleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      if (onCollapseChange) onCollapseChange(next);
      return next;
    });
  };

  /* SUBMENU TOGGLES (expand the rail first if it is collapsed) */

  const toggleSales = () => {
    if (collapsed) {
      setCollapsed(false);
      onCollapseChange?.(false);
      setSalesOpen(true);
      return;
    }
    setSalesOpen((prev) => !prev);
  };

  const toggleEvents = () => {
    if (collapsed) {
      setCollapsed(false);
      onCollapseChange?.(false);
      setEventsOpen(true);
      return;
    }
    setEventsOpen((prev) => !prev);
  };

  const navProps = { collapsed, onClick: closeSidebar };

  return (
    <>
      {/* MOBILE OVERLAY */}

      <div
        className={`mini-sidebar-overlay ${isOpen ? "visible" : ""}`}
        onClick={closeSidebar}
      />

      {/* SIDEBAR */}

      <aside
        ref={asideRef}
        data-sb-theme={theme}
        className={`mini-sidebar${collapsed ? " collapsed" : ""}${
          isOpen ? " mobile-open" : ""
        }`}
      >
        {/* DESKTOP COLLAPSE BUTTON (sits on the sidebar edge) */}

        <button
          type="button"
          className="mini-sidebar-edge-toggle"
          onClick={handleCollapse}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <ChevronLeft size={15} strokeWidth={2.5} />
        </button>

        <div className="mini-sidebar-inner">
          {/* HEADER */}

          <div className="mini-sidebar-header">
            <NavLink
              to="/admin"
              className="mini-sidebar-brand"
              onClick={closeSidebar}
              aria-label="rizztixx admin home"
              title={collapsed ? "rizztixx" : undefined}
            >
              <img
                src={LOGO_ICON}
                alt=""
                aria-hidden="true"
                className="mini-sidebar-icon"
              />

              <span className="mini-sidebar-wordmark">
                <img
                  src={LOGO_LIGHT}
                  alt="rizztixx"
                  className="mini-sidebar-wordmark-img wordmark-light"
                />
                <img
                  src={LOGO_DARK}
                  alt=""
                  aria-hidden="true"
                  className="mini-sidebar-wordmark-img wordmark-dark"
                />
              </span>
            </NavLink>

            <button
              type="button"
              className="mobile-close-btn"
              onClick={closeSidebar}
              title="Close sidebar"
              aria-label="Close sidebar"
            >
              <X size={18} />
            </button>
          </div>

          {/* NAVIGATION */}

          <div className="mini-sidebar-scroll">
            {/* MAIN MENU */}

            <div className="mini-sidebar-section">
              <div className="mini-sidebar-section-title">
                <span>Main menu</span>
              </div>

              {/* SALES ANALYSIS */}

              <button
                type="button"
                className={`mini-sidebar-parent${
                  salesActive ? " has-active" : ""
                }`}
                onClick={toggleSales}
                title={collapsed ? "Sales Analysis" : undefined}
                aria-expanded={salesOpen && !collapsed}
              >
                <span className="nav-icon">
                  <BarChart3 size={19} strokeWidth={1.9} />
                </span>
                <span className="nav-label">Sales Analysis</span>
                <ChevronDown
                  className={`chevron ${salesOpen ? "rotated" : ""}`}
                  size={16}
                />
              </button>

              <div
                className={`mini-sidebar-submenu-wrap ${
                  salesOpen && !collapsed ? "open" : ""
                }`}
              >
                <div className="mini-sidebar-submenu">
                  <NavItem
                    {...navProps}
                    sub
                    index={0}
                    to="/admin/sales-report"
                    icon={BarChart3}
                    label="Sales Report"
                  />
                  <NavItem
                    {...navProps}
                    sub
                    index={1}
                    to="/admin/event-end-report"
                    icon={CalendarCheck}
                    label="Event End Report"
                  />
                </div>
              </div>

              {/* EVENTS */}

              <button
                type="button"
                className={`mini-sidebar-parent${
                  eventsActive ? " has-active" : ""
                }`}
                onClick={toggleEvents}
                title={collapsed ? "Events" : undefined}
                aria-expanded={eventsOpen && !collapsed}
              >
                <span className="nav-icon">
                  <CalendarDays size={19} strokeWidth={1.9} />
                </span>
                <span className="nav-label">Events</span>
                <ChevronDown
                  className={`chevron ${eventsOpen ? "rotated" : ""}`}
                  size={16}
                />
              </button>

              <div
                className={`mini-sidebar-submenu-wrap ${
                  eventsOpen && !collapsed ? "open" : ""
                }`}
              >
                <div className="mini-sidebar-submenu">
                  <NavItem
                    {...navProps}
                    sub
                    index={0}
                    to="/admin/events"
                    icon={CalendarDays}
                    label="Events List"
                  />
                  <NavItem
                    {...navProps}
                    sub
                    index={1}
                    to="/admin/event-phases"
                    icon={CalendarCheck}
                    label="Event Phases"
                  />
                  <NavItem
                    {...navProps}
                    sub
                    index={2}
                    to="/admin/clubs"
                    icon={Building2}
                    label="Clubs"
                  />
                  <NavItem
                    {...navProps}
                    sub
                    index={3}
                    to="/admin/club-managers"
                    icon={Users}
                    label="Club Managers"
                  />
                  <NavItem
                    {...navProps}
                    sub
                    index={4}
                    to="/admin/categories"
                    icon={Tags}
                    label="Category Management"
                  />
                  <NavItem
                    {...navProps}
                    sub
                    index={5}
                    to="/admin/genres"
                    icon={Music}
                    label="Genres Management"
                  />
                </div>
              </div>
            </div>

            {/* MANAGEMENT */}

            <div className="mini-sidebar-section">
              <div className="mini-sidebar-section-title">
                <span>Management</span>
              </div>

              <NavItem
                {...navProps}
                to="/admin/artists"
                icon={Mic2}
                label="Artists"
              />

              <NavItem
                {...navProps}
                to="/admin/venue-booking"
                icon={Armchair}
                label="Venue & Table Booking"
              />
            </div>

            {/* SETTINGS */}

            <div className="mini-sidebar-section">
              <div className="mini-sidebar-section-title">
                <span>Settings</span>
              </div>

              <NavItem
                {...navProps}
                to="/admin/change-password"
                icon={KeyRound}
                label="Change Password"
              />
            </div>
          </div>

          {/* FOOTER */}

          <div className="mini-sidebar-footer">
            <button
              type="button"
              className="mini-sidebar-logout"
              onClick={onLogout}
              title={collapsed ? "Logout" : undefined}
            >
              <span className="nav-icon">
                <LogOut size={19} strokeWidth={1.9} />
              </span>
              <span className="nav-label">Logout</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
