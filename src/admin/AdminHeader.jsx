import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Bell,
  Check,
  ChevronDown,
  Globe,
  LogOut,
  Menu,
  Moon,
  Sun,
  Search,
  X,
} from "lucide-react";
import { LANGUAGES } from "./i18n";

const flagUrl = (flag) => `https://flagcdn.com/w40/${flag}.png`;

export default function AdminHeader({
  isSidebarOpen,
  onLogout,
  onMenuToggle,
  onThemeChange,
  theme,
  onSearch,
  onSearchChange,
  searchResults = [],
  onSearchSelect,
}) {
  const { t, i18n } = useTranslation();

  const [profileOpen, setProfileOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");

  const profileRef = useRef(null);
  const profileButtonRef = useRef(null);
  const searchRef = useRef(null);
  const searchInputRef = useRef(null);

  const dark = theme === "dark";
  const name = "Karan Awari";
  const email = "karan@rizztixx.com";

  const currentLanguage =
    LANGUAGES.find((lang) => lang.code === String(i18n.language).split("-")[0]) || LANGUAGES[0];

  const initials = name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => {
    if (!profileOpen) return;

    const closeProfile = () => {
      setProfileOpen(false);
      setConfirmLogout(false);
      setLanguageOpen(false);
    };

    const closeOnOutsideClick = (event) => {
      if (!profileRef.current?.contains(event.target)) {
        closeProfile();
      }
    };

    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        closeProfile();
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

  useEffect(() => {
    if (!searchOpen) return;

    searchInputRef.current?.focus();

    const closeSearch = (event) => {
      if (event.key === "Escape") {
        setSearchOpen(false);
        setSearchValue("");
        onSearchChange?.("");
      }
    };

    const outsideClick = (event) => {
      if (!searchRef.current?.contains(event.target)) {
        setSearchOpen(false);
        setSearchValue("");
        onSearchChange?.("");
      }
    };

    document.addEventListener("keydown", closeSearch);
    document.addEventListener("pointerdown", outsideClick);

    return () => {
      document.removeEventListener("keydown", closeSearch);
      document.removeEventListener("pointerdown", outsideClick);
    };
  }, [searchOpen]);

  const handleSearch = (event) => {
    event.preventDefault();

    const value = searchValue.trim();

    if (value) {
      onSearch?.(value);
    }
  };

  const handleLogout = () => {
    setProfileOpen(false);
    setConfirmLogout(false);
    setLanguageOpen(false);
    onLogout();
  };

  return (
    <>
      {/* ALL CSS IN SAME FILE */}
      <style>{`

        .admin-header-search {
          display: flex;
          align-items: center;
          gap: 8px;
          position: relative;
        }

        .admin-header-search-form {
          display: flex;
          align-items: center;
          gap: 9px;
          height: 38px;
          width: 240px;
          padding: 0 11px;
          border: 1px solid var(--border-color, #e5e7eb);
          border-radius: 8px;
          background: var(--card-bg, #ffffff);
          color: var(--text-color, #333333);
          animation: adminSearchOpen 0.2s ease;
        }

        .admin-header-search-form input {
          width: 100%;
          min-width: 0;
          border: none;
          outline: none;
          background: transparent;
          color: inherit;
          font-size: 13px;
        }

        .admin-header-search-form input::placeholder {
          color: #999999;
        }

        .admin-header-search-form:focus-within {
          border-color: #3b82f6;
        }

        .admin-header-search-clear {
          display: flex;
          align-items: center;
          justify-content: center;
          border: none;
          background: transparent;
          cursor: pointer;
          color: inherit;
        }

        @keyframes adminSearchOpen {
          from {
            opacity: 0;
            transform: translateX(8px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        .admin-header-search-results {
          position: absolute;
          right: 0;
          top: 44px;
          z-index: 120;
          width: 300px;
          max-height: 340px;
          overflow-y: auto;
          border: 1px solid var(--border-color, #e5e7eb);
          border-radius: 10px;
          background: var(--card-bg, #ffffff);
          box-shadow: 0 12px 30px rgba(15, 23, 42, 0.16);
          padding: 6px;
        }

        .admin-header-search-result {
          display: flex;
          width: 100%;
          align-items: center;
          gap: 10px;
          border: 0;
          border-radius: 7px;
          background: transparent;
          color: inherit;
          cursor: pointer;
          padding: 9px 10px;
          text-align: left;
        }

        .admin-header-search-result:hover,
        .admin-header-search-result:focus-visible {
          background: var(--admin-primary-soft, #eef6ff);
          outline: none;
        }

        .admin-header-search-result-icon {
          display: grid;
          width: 32px;
          height: 32px;
          flex: none;
          place-items: center;
          border-radius: 8px;
          background: var(--admin-primary-soft, #eef6ff);
          color: var(--admin-primary, #4f46e5);
        }

        .admin-header-search-result-copy {
          display: flex;
          min-width: 0;
          flex-direction: column;
        }

        .admin-header-search-result-copy strong {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-size: 13px;
        }

        .admin-header-search-result-copy small {
          color: var(--admin-muted, #667992);
          font-size: 11px;
        }

        .admin-header-search-empty {
          margin: 0;
          padding: 12px 10px;
          color: var(--admin-muted, #667992);
          font-size: 12px;
          text-align: center;
        }

        /* LANGUAGE SELECTOR */
        .admin-header-lang-toggle,
        .admin-header-lang-option {
          display: flex;
          width: 100%;
          align-items: center;
          gap: 10px;
          border: 0;
          border-radius: 8px;
          background: transparent;
          color: inherit;
          cursor: pointer;
          padding: 9px 10px;
          text-align: start;
          font-size: 13px;
        }

        .admin-header-lang-toggle {
          margin: 6px 0;
        }

        .admin-header-lang-toggle:hover,
        .admin-header-lang-toggle:focus-visible,
        .admin-header-lang-option:hover,
        .admin-header-lang-option:focus-visible,
        .admin-header-lang-option.is-active {
          background: var(--admin-primary-soft, rgba(148, 163, 184, 0.18));
          outline: none;
        }

        .admin-header-lang-current {
          margin-inline-start: auto;
          color: var(--admin-muted, #667992);
          font-size: 12px;
        }

        .admin-header-lang-list {
          max-height: 220px;
          overflow-y: auto;
          margin-bottom: 6px;
        }

        .admin-header-lang-flag {
          width: 22px;
          height: 16px;
          flex: none;
          object-fit: cover;
          border-radius: 3px;
        }

        .admin-header-lang-copy {
          display: flex;
          flex: 1;
          min-width: 0;
          flex-direction: column;
        }

        .admin-header-lang-copy small {
          color: var(--admin-muted, #667992);
          font-size: 11px;
        }

        @media (max-width: 600px) {
          .admin-header-search-form {
            position: absolute;
            right: 0;
            top: 48px;
            width: min(260px, calc(100vw - 90px));
            z-index: 100;
          }

          .admin-header-search-results {
            right: 0;
            top: 92px;
            width: min(300px, calc(100vw - 90px));
          }
        }

      `}</style>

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
        </div>

        <div className="admin-topbar-actions">

          {/* SEARCH */}
          <div className="admin-header-search" ref={searchRef}>

            {searchOpen && (
              <form
                className="admin-header-search-form"
                onSubmit={handleSearch}
              >
                <Search size={17} />

                <input
                  ref={searchInputRef}
                  type="search"
                  placeholder={t("search")}
                  value={searchValue}
                  onChange={(e) => {
                    setSearchValue(e.target.value);
                    onSearchChange?.(e.target.value);
                  }}
                  aria-label="Search dashboard"
                />

                {searchValue && (
                  <button
                    type="button"
                    className="admin-header-search-clear"
                    onClick={() => {
                      setSearchValue("");
                      onSearchChange?.("");
                      onSearch?.("");
                    }}
                    aria-label="Clear search"
                  >
                    <X size={16} />
                  </button>
                )}
              </form>
            )}

            {searchOpen && searchValue.trim() && (
              <div className="admin-header-search-results" role="listbox">
                {searchResults.length > 0 ? (
                  searchResults.map((result) => (
                    <button
                      type="button"
                      className="admin-header-search-result"
                      role="option"
                      key={`${result.path}-${result.title}`}
                      onClick={() => {
                        setSearchValue(result.title);
                        onSearchSelect?.(result);
                        setSearchOpen(false);
                        onSearchChange?.("");
                      }}
                    >
                      <span className="admin-header-search-result-icon">
                        <Search size={15} />
                      </span>
                      <span className="admin-header-search-result-copy">
                        <strong>{result.title}</strong>
                        <small>{result.subtitle}</small>
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="admin-header-search-empty">{t("noResults")}</p>
                )}
              </div>
            )}

            <button
              aria-label={searchOpen ? t("closeSearch") : t("openSearch")}
              className="admin-topbar-icon-btn"
              type="button"
              onClick={() => {
                setSearchOpen((open) => !open);

                if (searchOpen) {
                  setSearchValue("");
                  onSearchChange?.("");
                  onSearch?.("");
                }
              }}
            >
              {searchOpen ? <X size={19} /> : <Search size={19} />}
            </button>

          </div>

          {/* NOTIFICATIONS */}
          <button
            aria-label={t("notifications")}
            className="admin-topbar-icon-btn"
            type="button"
          >
            <Bell size={19} />
          </button>

          {/* THEME */}
          <button
            aria-label={dark ? t("switchToLight") : t("switchToDark")}
            className="admin-topbar-icon-btn"
            onClick={() => onThemeChange(dark ? "light" : "dark")}
            type="button"
          >
            {dark ? <Sun size={19} /> : <Moon size={19} />}
          </button>

          {/* PROFILE */}
          <div className="admin-topbar-profile" ref={profileRef}>

            <button
              aria-expanded={profileOpen}
              aria-haspopup="dialog"
              className={`admin-topbar-profile-btn${profileOpen ? " is-open" : ""}`}
              onClick={() => {
                if (profileOpen) {
                  setConfirmLogout(false);
                  setLanguageOpen(false);
                }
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
                    <span className="admin-topbar-role">{t("admin")}</span>
                  </div>
                </div>

                {/* LANGUAGE */}
                <button
                  aria-expanded={languageOpen}
                  className="admin-header-lang-toggle"
                  onClick={() => setLanguageOpen((open) => !open)}
                  type="button"
                >
                  <Globe size={17} />
                  {t("language")}
                  <span className="admin-header-lang-current">
                    {currentLanguage.name}
                  </span>
                  <ChevronDown aria-hidden="true" size={15} />
                </button>

                {languageOpen && (
                  <div className="admin-header-lang-list">
                    {LANGUAGES.map((lang) => (
                      <button
                        className={`admin-header-lang-option${
                          lang.code === currentLanguage.code ? " is-active" : ""
                        }`}
                        key={lang.code}
                        onClick={() => {
                          i18n.changeLanguage(lang.code);
                          setLanguageOpen(false);
                        }}
                        type="button"
                      >
                        <img
                          alt=""
                          className="admin-header-lang-flag"
                          src={flagUrl(lang.flag)}
                        />
                        <span className="admin-header-lang-copy">
                          <b>{lang.name}</b>
                          <small>{lang.region}</small>
                        </span>
                        {lang.code === currentLanguage.code && <Check size={15} />}
                      </button>
                    ))}
                  </div>
                )}

                {!confirmLogout ? (
                  <button
                    className="admin-topbar-logout"
                    onClick={() => setConfirmLogout(true)}
                    type="button"
                  >
                    <LogOut size={17} />
                    {t("logout")}
                  </button>
                ) : (
                  <div className="admin-topbar-logout-confirm">
                    <p>{t("confirmLogout")}</p>

                    <button
                      onClick={() => setConfirmLogout(false)}
                      type="button"
                    >
                      {t("stay")}
                    </button>

                    <button onClick={handleLogout} type="button">
                      {t("logout")}
                    </button>
                  </div>
                )}
              </div>
            )}

          </div>
        </div>
      </header>
    </>
  );
}
