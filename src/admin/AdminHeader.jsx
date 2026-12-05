import { useEffect, useRef, useState } from "react";
import { Bell, ChevronDown, LogOut, Menu, Moon, Sun } from "lucide-react";

export default function AdminHeader({
  isSidebarOpen,
  onLogout,
  onMenuToggle,
  onThemeChange,
  theme,
}) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const profileRef = useRef(null);
  const profileButtonRef = useRef(null);
  const dark = theme === "dark";
  const name = "Karan Awari";
  const email = "karan@rizztixx.com";
  const initials = name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => {
    if (!profileOpen) return undefined;

    const closeOnOutsideClick = (event) => {
      if (!profileRef.current?.contains(event.target)) {
        setProfileOpen(false);
        setConfirmLogout(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setProfileOpen(false);
        setConfirmLogout(false);
        profileButtonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [profileOpen]);

  const handleLogout = () => {
    setProfileOpen(false);
    setConfirmLogout(false);
    onLogout();
  };

  return (
    <header className="admin-topbar">
      <div className="admin-topbar-brand">
        <button
          aria-expanded={isSidebarOpen}
          aria-label="Toggle admin menu"
          className="admin-mobile-menu-toggle"
          onClick={onMenuToggle}
          type="button"
        >
          <Menu size={21} />
        </button>
        <span>Rizztixx Admin</span>
      </div>

      <div className="admin-topbar-actions">
        <button
          aria-label="Notifications"
          className="admin-topbar-icon-btn"
          type="button"
        >
          <Bell size={19} />
        </button>
        <button
          aria-label={`Switch to ${dark ? "light" : "dark"} mode`}
          className="admin-topbar-icon-btn"
          onClick={() => onThemeChange(dark ? "light" : "dark")}
          type="button"
        >
          {dark ? <Sun size={19} /> : <Moon size={19} />}
        </button>

        <div className="admin-topbar-profile" ref={profileRef}>
          <button
            aria-expanded={profileOpen}
            aria-haspopup="dialog"
            className={`admin-topbar-profile-btn${profileOpen ? " is-open" : ""}`}
            onClick={() => {
              if (profileOpen) setConfirmLogout(false);
              setProfileOpen((open) => !open);
            }}
            ref={profileButtonRef}
            type="button"
          >
            <span className="admin-topbar-avatar">{initials}</span>
            <span className="admin-topbar-user">
              <b>{name}</b>
              <small>{email}</small>
            </span>
            <ChevronDown aria-hidden="true" size={16} />
          </button>

          {profileOpen && (
            <div
              aria-label="Profile menu"
              className="admin-topbar-profile-menu"
              role="dialog"
            >
              <div className="admin-topbar-profile-details">
                <span className="admin-topbar-avatar">{initials}</span>
                <div>
                  <b>{name}</b>
                  <small>{email}</small>
                  <span className="admin-topbar-role">Admin</span>
                </div>
              </div>
              {!confirmLogout ? (
                <button
                  className="admin-topbar-logout"
                  onClick={() => setConfirmLogout(true)}
                  type="button"
                >
                  <LogOut size={17} />
                  Logout
                </button>
              ) : (
                <div className="admin-topbar-logout-confirm">
                  <p>Sign out of the admin panel?</p>
                  <button
                    onClick={() => setConfirmLogout(false)}
                    type="button"
                  >
                    Stay
                  </button>
                  <button onClick={handleLogout} type="button">
                    Logout
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
