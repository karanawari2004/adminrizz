

import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";

import {
  Armchair,
  BadgeCheck,
  BarChart3,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  KeyRound,
  LogOut,
  Mic2,
  X,
} from "lucide-react";

import "./AdminSidebar.css";


// Navigation routes
const SALES_PAGES = [
  "/admin/sales-report",
  "/admin/event-end-report",
  "/admin/payslip",
];

const EVENT_PAGES = [
  "/admin/events",
  "/admin/event-phases",
  "/admin/clubs",
  "/admin/club-managers",
  "/admin/categories",
  "/admin/genres",
];


// Simple navigation link
function NavItem({ to, icon: Icon, label, collapsed, onClick }) {
  return (
    <NavLink
      to={to}
      end
      onClick={onClick}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        `mini-nav-link ${isActive ? "active" : ""}`
      }
    >
      <span className="nav-icon">
        <Icon size={19} />
      </span>

      <span className="nav-label">{label}</span>
    </NavLink>
  );
}


// Dropdown navigation link
function SubLink({ to, label, onClick }) {
  return (
    <NavLink
      to={to}
      end
      onClick={onClick}
      className={({ isActive }) =>
        `mini-nav-sub ${isActive ? "active" : ""}`
      }
    >
      {label}
    </NavLink>
  );
}


// Dropdown group
function NavGroup({
  icon: Icon,
  label,
  open,
  collapsed,
  onToggle,
  children,
}) {
  return (
    <div className={`mini-nav-group ${open ? "open" : ""}`}>

      <button
        type="button"
        className="mini-nav-link mini-nav-group-btn"
        onClick={onToggle}
        title={collapsed ? label : undefined}
        aria-expanded={open}
      >
        <span className="nav-icon">
          <Icon size={19} />
        </span>

        <span className="nav-label">{label}</span>

        <ChevronDown size={16} className="nav-chevron" />
      </button>

      <div className="mini-nav-group-body">
        <div className="mini-nav-group-inner">
          {children}
        </div>
      </div>

    </div>
  );
}


// Main Sidebar Component
export default function AdminSidebar({
  isOpen,
  onClose,
  onLogout,
  onCollapseChange,
  theme: themeProp,
}) {

  const { t } = useTranslation();
  const { pathname } = useLocation();

  // Sidebar states
  const [collapsed, setCollapsed] = useState(false);

  const [autoTheme, setAutoTheme] = useState(
    document.documentElement.getAttribute("data-theme") || "light"
  );

  const [open, setOpen] = useState({
    sales: SALES_PAGES.includes(pathname),
    events: EVENT_PAGES.includes(pathname),
  });


  // Theme
  const theme = themeProp || autoTheme;


  // Automatically detect theme changes
  useEffect(() => {

    if (themeProp) return;

    const updateTheme = () => {
      const currentTheme =
        document.documentElement.getAttribute("data-theme") ||
        document.body.getAttribute("data-theme") ||
        "light";

      setAutoTheme(currentTheme);
    };

    updateTheme();

    const observer = new MutationObserver(updateTheme);

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class"],
    });

    return () => observer.disconnect();

  }, [themeProp]);


  // Check active pages
  const salesActive = SALES_PAGES.includes(pathname);
  const eventsActive = EVENT_PAGES.includes(pathname);


  // Open dropdown automatically for current page
  useEffect(() => {

    setOpen((prev) => ({
      sales: prev.sales || salesActive,
      events: prev.events || eventsActive,
    }));

  }, [salesActive, eventsActive]);


  // Close mobile sidebar
  const closeSidebar = () => {
    if (onClose) onClose();
  };


  // Collapse / Expand sidebar
  const handleCollapse = () => {

    const next = !collapsed;

    setCollapsed(next);

    if (onCollapseChange) {
      onCollapseChange(next);
    }
  };


  // Open / Close dropdown
  const toggleGroup = (name) => {

    if (collapsed) {
      setCollapsed(false);

      if (onCollapseChange) {
        onCollapseChange(false);
      }

      setOpen((prev) => ({
        ...prev,
        [name]: true,
      }));

      return;
    }

    setOpen((prev) => ({
      ...prev,
      [name]: !prev[name],
    }));
  };


  const navProps = {
    collapsed,
    onClick: closeSidebar,
  };


  return (
    <>

      {/* Mobile Overlay */}

      <div
        className={`mini-sidebar-overlay ${isOpen ? "visible" : ""}`}
        onClick={closeSidebar}
      />


      {/* Sidebar */}

      <aside
        data-sb-theme={theme}
        className={`mini-sidebar ${collapsed ? "collapsed" : ""} ${
          isOpen ? "mobile-open" : ""
        }`}
      >

        {/* Collapse Button */}

        <button
          type="button"
          className="mini-sidebar-edge-toggle"
          onClick={handleCollapse}
          title={collapsed ? t("expandSidebar") : t("collapseSidebar")}
          aria-label={collapsed ? t("expandSidebar") : t("collapseSidebar")}
        >
          <ChevronLeft size={15} />
        </button>


        <div className="mini-sidebar-inner">

          {/* Header */}

          <div className="mini-sidebar-header">

            <NavLink
              to="/admin"
              className="mini-sidebar-brand"
              onClick={closeSidebar}
              title={collapsed ? "rizztixx" : undefined}
            >
              <span className="mini-sidebar-wordmark">

                <img
                  src={
                    theme.includes("dark")
                      ? "/RIZZTIX_LOGO_WHITE.png"
                      : "/RIZZTIX_LOGO_BLACK.png"
                  }
                  alt="Rizztixx"
                  className="mini-sidebar-logo"
                />

              </span>
            </NavLink>


            {/* Mobile Close Button */}

            <button
              type="button"
              className="mobile-close-btn"
              onClick={closeSidebar}
              title={t("closeSidebar")}
            >
              <X size={18} />
            </button>

          </div>


          {/* Navigation */}

          <div className="mini-sidebar-scroll">

            <div className="mini-sidebar-scroll-content">


              {/* MANAGEMENT */}

              <div className="mini-sidebar-section">

                <div className="mini-sidebar-section-title">
                  <span>{t("management", "Management")}</span>
                </div>


                {/* Sales Analysis */}

                <NavGroup
                  icon={BarChart3}
                  label={t("salesAnalysis", "Sales Analysis")}
                  open={open.sales}
                  collapsed={collapsed}
                  onToggle={() => toggleGroup("sales")}
                >

                  <SubLink
                    to="/admin/sales-report"
                    label={t("salesReport")}
                    onClick={closeSidebar}
                  />

                  <SubLink
                    to="/admin/event-end-report"
                    label={t("eventEndReport")}
                    onClick={closeSidebar}
                  />

                  <SubLink
                    to="/admin/payslip"
                    label={t("payslip", "Payslip")}
                    onClick={closeSidebar}
                  />

                </NavGroup>


                {/* Events */}

                <NavGroup
                  icon={CalendarDays}
                  label={t("events", "Events")}
                  open={open.events}
                  collapsed={collapsed}
                  onToggle={() => toggleGroup("events")}
                >

                  <SubLink
                    to="/admin/events"
                    label={t("eventsList")}
                    onClick={closeSidebar}
                  />

                  <SubLink
                    to="/admin/event-phases"
                    label={t("eventPhases")}
                    onClick={closeSidebar}
                  />

                  <SubLink
                    to="/admin/clubs"
                    label={t("clubs")}
                    onClick={closeSidebar}
                  />

                  <SubLink
                    to="/admin/club-managers"
                    label={t("staff")}
                    onClick={closeSidebar}
                  />

                  <SubLink
                    to="/admin/categories"
                    label={t("categoryManagement")}
                    onClick={closeSidebar}
                  />

                  <SubLink
                    to="/admin/genres"
                    label={t("genresManagement")}
                    onClick={closeSidebar}
                  />

                </NavGroup>
 {/* <NavItem
                  {...navProps}
                  to="admin/ConformPaidBooking"
                  icon={BadgeCheck}
                  label={t("confirmPaidBookings", "Confirm Paid Bookings")}
                /> */}


                {/* Single Links */}

                <NavItem
                  {...navProps}
                  to="/admin/artists"
                  icon={Mic2}
                  label={t("artists")}
                />
               <NavItem
                  {...navProps}
                  to="/admin/addDevice"
                  icon={Mic2}
                  label={t("device")}
                />
                <NavItem
                  {...navProps}
                  to="/admin/venue-booking"
                  icon={Armchair}
                  label={t("venueTableBooking")}
                />

              </div>


  


              {/* APPS */}

              <div className="mini-sidebar-section">

                <div className="mini-sidebar-section-title">
                  <span>{t("apps", "Apps")}</span>
                </div>



                 <NavItem
                  {...navProps}
                  to="/admin/conformPaidBooking"
                  icon={KeyRound}
                  label={t("conform paid booking")}
                />

               
                <NavItem
                  {...navProps}
                  to="/admin/change-password"
                  icon={KeyRound}
                  label={t("changePassword")}
                />

              </div>

            </div>

          </div>


          {/* Footer / Logout */}

          <div className="mini-sidebar-footer">

            <button
              type="button"
              className="mini-sidebar-logout"
              onClick={onLogout}
              title={collapsed ? t("logout") : undefined}
            >

              <span className="nav-icon">
                <LogOut size={19} />
              </span>

              <span className="nav-label">
                {t("logout")}
              </span>

            </button>

          </div>

        </div>

      </aside>

    </>
  );
}
