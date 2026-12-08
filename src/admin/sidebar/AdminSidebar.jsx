import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";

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
   The sidebar follows whatever theme your page uses.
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
   PROGRESS SCROLL
   Custom scrollbar for the sidebar menu:
   - a rail that FILLS as you scroll (reading progress)
   - 10% tick marks
   - a ring knob you can drag
   - click the rail to jump
   The native scrollbar is hidden (see the CSS).
===================================================== */

function ProgressScroll({ children }) {
  const scrollRef = useRef(null);
  const contentRef = useRef(null);
  const railRef = useRef(null);
  const fillRef = useRef(null);
  const thumbRef = useRef(null);

  useEffect(() => {
    const sc = scrollRef.current;
    const content = contentRef.current;
    const rail = railRef.current;
    const fill = fillRef.current;
    const thumb = thumbRef.current;
    if (!sc || !content || !rail || !fill || !thumb) return undefined;

    const calm =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let C = 0; // where the knob currently is (eased)
    let raf = 0;
    let hideTimer = 0;
    let drag = null;

    const frame = () => {
      raf = 0;

      const railH = rail.clientHeight;
      const max = sc.scrollHeight - sc.clientHeight;

      /* nothing to scroll -> hide the rail */
      if (max <= 1 || railH <= 0) {
        rail.dataset.off = "true";
        return;
      }
      rail.dataset.off = "false";

      const progress = sc.scrollTop / max;
      const thumbH = Math.max(40, (railH * sc.clientHeight) / sc.scrollHeight);
      const target = (railH - thumbH) * progress;

      C = calm ? target : C + (target - C) * 0.28;
      if (Math.abs(target - C) < 0.2) C = target;

      thumb.style.height = `${thumbH}px`;
      thumb.style.transform = `translateY(${C}px)`;
      fill.style.height = `${C + thumbH / 2}px`;

      if (C !== target) raf = requestAnimationFrame(frame);
    };

    const request = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    /* keep the rail visible for a moment after scrolling */
    const onScroll = () => {
      rail.classList.add("show");
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => rail.classList.remove("show"), 1000);
      request();
    };

    /* drag the knob */
    const onDown = (e) => {
      drag = { y: e.clientY, top: sc.scrollTop };
      rail.classList.add("drag");
      thumb.setPointerCapture(e.pointerId);
    };

    const onMove = (e) => {
      if (!drag) return;
      const railH = rail.clientHeight;
      const thumbH = thumb.offsetHeight;
      const max = sc.scrollHeight - sc.clientHeight;
      sc.scrollTop = drag.top + (e.clientY - drag.y) * (max / (railH - thumbH));
    };

    const onUp = () => {
      drag = null;
      rail.classList.remove("drag");
    };

    /* click the rail to jump there */
    const onRailDown = (e) => {
      if (e.target === thumb) return;
      const rect = rail.getBoundingClientRect();
      const max = sc.scrollHeight - sc.clientHeight;
      sc.scrollTo({
        top: ((e.clientY - rect.top) / rect.height) * max,
        behavior: calm ? "auto" : "smooth",
      });
    };

    sc.addEventListener("scroll", onScroll, { passive: true });
    thumb.addEventListener("pointerdown", onDown);
    thumb.addEventListener("pointermove", onMove);
    thumb.addEventListener("pointerup", onUp);
    thumb.addEventListener("pointercancel", onUp);
    rail.addEventListener("pointerdown", onRailDown);

    /* recalculate when the menu grows or shrinks (submenus, collapse, resize) */
    let ro;
    if (window.ResizeObserver) {
      ro = new ResizeObserver(request);
      ro.observe(sc);
      ro.observe(content);
    } else {
      window.addEventListener("resize", request);
    }

    request();

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(hideTimer);
      sc.removeEventListener("scroll", onScroll);
      thumb.removeEventListener("pointerdown", onDown);
      thumb.removeEventListener("pointermove", onMove);
      thumb.removeEventListener("pointerup", onUp);
      thumb.removeEventListener("pointercancel", onUp);
      rail.removeEventListener("pointerdown", onRailDown);
      if (ro) ro.disconnect();
      else window.removeEventListener("resize", request);
    };
  }, []);

  return (
    <div className="mini-sidebar-scroll-wrap">
      <div className="mini-sidebar-scroll" ref={scrollRef}>
        <div className="mini-sidebar-scroll-content" ref={contentRef}>
          {children}
        </div>
      </div>

      <div className="sb-rail" ref={railRef} data-off="true" aria-hidden="true">
        <div className="sb-rail-fill" ref={fillRef} />
        <div className="sb-rail-thumb" ref={thumbRef} />
      </div>
    </div>
  );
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
  const { t } = useTranslation();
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
          title={collapsed ? t("expandSidebar") : t("collapseSidebar")}
          aria-label={collapsed ? t("expandSidebar") : t("collapseSidebar")}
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
              {/* ONE logo. Collapsing clips the wordmark away from the
                  right and leaves the ticket stub (see the CSS). */}
              <span className="mini-sidebar-wordmark">
                <img
                  src={
                    theme === "dark"
                      ? "/RIZZTIX_LOGO_WHITE.png"
                      : "/RIZZTIX_LOGO_BLACK.png"
                  }
                  alt=""
                  className="mini-sidebar-logo"
                />
              </span>
            </NavLink>

            <button
              type="button"
              className="mobile-close-btn"
              onClick={closeSidebar}
              title={t("closeSidebar")}
              aria-label={t("closeSidebar")}
            >
              <X size={18} />
            </button>
          </div>

          {/* NAVIGATION (progress scrollbar) */}

          <ProgressScroll>
            {/* MAIN MENU */}

            <div className="mini-sidebar-section">
              <div className="mini-sidebar-section-title">
                <span>{t("mainMenu")}</span>
              </div>

              {/* SALES ANALYSIS */}

              <button
                type="button"
                className={`mini-sidebar-parent${
                  salesActive ? " has-active" : ""
                }`}
                onClick={toggleSales}
                title={collapsed ? t("salesAnalysis") : undefined}
                aria-expanded={salesOpen && !collapsed}
              >
                <span className="nav-icon">
                  <BarChart3 size={19} strokeWidth={1.9} />
                </span>
                <span className="nav-label">{t("salesAnalysis")}</span>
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
                    label={t("salesReport")}
                  />
                  <NavItem
                    {...navProps}
                    sub
                    index={1}
                    to="/admin/event-end-report"
                    icon={CalendarCheck}
                    label={t("eventEndReport")}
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
                title={collapsed ? t("events") : undefined}
                aria-expanded={eventsOpen && !collapsed}
              >
                <span className="nav-icon">
                  <CalendarDays size={19} strokeWidth={1.9} />
                </span>
                <span className="nav-label">{t("events")}</span>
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
                    label={t("eventsList")}
                  />
                  <NavItem
                    {...navProps}
                    sub
                    index={1}
                    to="/admin/event-phases"
                    icon={CalendarCheck}
                    label={t("eventPhases")}
                  />
                  <NavItem
                    {...navProps}
                    sub
                    index={2}
                    to="/admin/clubs"
                    icon={Building2}
                    label={t("clubs")}
                  />
                  <NavItem
                    {...navProps}
                    sub
                    index={3}
                    to="/admin/club-managers"
                    icon={Users}
                    label={t("clubManagers")}
                  />
                  <NavItem
                    {...navProps}
                    sub
                    index={4}
                    to="/admin/categories"
                    icon={Tags}
                    label={t("categoryManagement")}
                  />
                  <NavItem
                    {...navProps}
                    sub
                    index={5}
                    to="/admin/genres"
                    icon={Music}
                    label={t("genresManagement")}
                  />
                </div>
              </div>
            </div>

            {/* MANAGEMENT */}

            <div className="mini-sidebar-section">
              <div className="mini-sidebar-section-title">
                <span>{t("management")}</span>
              </div>

              <NavItem
                {...navProps}
                to="/admin/artists"
                icon={Mic2}
                label={t("artists")}
              />

              <NavItem
                {...navProps}
                to="/admin/venue-booking"
                icon={Armchair}
                label={t("venueTableBooking")}
              />
            </div>

            {/* SETTINGS */}

            <div className="mini-sidebar-section">
              <div className="mini-sidebar-section-title">
                <span>{t("settings")}</span>
              </div>

              <NavItem
                {...navProps}
                to="/admin/change-password"
                icon={KeyRound}
                label={t("changePassword")}
              />
            </div>
          </ProgressScroll>

          {/* FOOTER */}

          <div className="mini-sidebar-footer">
            <button
              type="button"
              className="mini-sidebar-logout"
              onClick={onLogout}
              title={collapsed ? t("logout") : undefined}
            >
              <span className="nav-icon">
                <LogOut size={19} strokeWidth={1.9} />
              </span>
              <span className="nav-label">{t("logout")}</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
