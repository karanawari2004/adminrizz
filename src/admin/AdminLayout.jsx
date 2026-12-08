import { useEffect, useMemo, useState } from "react";
import { useNavigate, useOutlet } from "react-router-dom";
import { useTranslation } from "react-i18next";
import AdminSidebar from "./sidebar/AdminSidebar";
import AdminHeader from "./AdminHeader";
import LocalizedContent from "./LocalizedContent";
import { getCurrencyCode, loadCurrencyRates, useLocaleChange } from "./locale";
import { PageTransition } from "../Components/MotionEffects";
import { artists, categories, clubs, events } from "./data";

import "./AdminLayout.css";
import "./components/AdminShared.css";
import "./AdminTheme.css";

export default function AdminLayout() {
  const { t } = useTranslation();
  const currencyStatus = useLocaleChange();
  const selectedCurrency = getCurrencyCode();
  useEffect(() => {
    loadCurrencyRates();
  }, []);

  const [theme, setTheme] = useState(() => (
    typeof window !== "undefined" &&
    window.localStorage.getItem("rizztix-admin-theme") === "dark"
      ? "dark"
      : "light"
  ));

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const navigate = useNavigate();
  const outlet = useOutlet({ theme, setTheme: changeTheme, onLogout: logout });

  const searchIndex = useMemo(() => [
    { title: "Sales Report", subtitle: "Reports", path: "/admin/sales-report", keywords: "sales report revenue" },
    { title: "Event End Report", subtitle: "Reports", path: "/admin/event-end-report", keywords: "event end report" },
    { title: "Events", subtitle: "Management", path: "/admin/events", keywords: "events schedule" },
    { title: "Artists", subtitle: "Management", path: "/admin/artists", keywords: "artists performers" },
    { title: "Event Phases", subtitle: "Management", path: "/admin/event-phases", keywords: "event phases stages" },
    { title: "Clubs", subtitle: "Management", path: "/admin/clubs", keywords: "clubs venues" },
    { title: "Club Managers", subtitle: "Management", path: "/admin/club-managers", keywords: "club managers staff" },
    { title: "Categories", subtitle: "Management", path: "/admin/categories", keywords: "categories" },
    { title: "Genres", subtitle: "Management", path: "/admin/genres", keywords: "genres music" },
    { title: "Venue Table Booking", subtitle: "Management", path: "/admin/venue-booking", keywords: "venue table booking tables" },
    { title: "Change Password", subtitle: "Apps", path: "/admin/change-password", keywords: "change password account" },
    ...clubs.map((item) => ({ title: item.name, subtitle: "Club", path: "/admin/clubs", keywords: `club ${item.slug}` })),
    ...categories.map((item) => ({ title: item.name, subtitle: "Category", path: "/admin/categories", keywords: `category ${item.events}` })),
    ...artists.map((item) => ({ title: item.name, subtitle: "Artist", path: "/admin/artists", keywords: item.about })),
    ...events.map((item) => ({
      title: item.name,
      subtitle: `Event - ${item.artist}`,
      path: "/admin/events",
      keywords: `${item.artist} ${item.type} ${item.status} ${item.venue} ${item.number}`,
    })),
  ], []);

  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return [];

    return searchIndex
      .map((item) => {
        const haystack = `${item.title} ${item.subtitle} ${item.keywords}`.toLowerCase();
        const exact = item.title.toLowerCase() === query;
        const starts = item.title.toLowerCase().startsWith(query);
        return { item, rank: exact ? 0 : starts ? 1 : haystack.includes(query) ? 2 : 99 };
      })
      .filter(({ rank }) => rank < 99)
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 8)
      .map(({ item }) => item);
  }, [searchIndex, searchQuery]);

  function search(value) {
    const query = value.trim();
    setSearchQuery(query);
    if (!query) return;

    const result = searchIndex.find((item) =>
      `${item.title} ${item.subtitle} ${item.keywords}`
        .toLowerCase()
        .includes(query.toLowerCase())
    );
    if (result) navigate(result.path);
  }

  function selectSearchResult(result) {
    setSearchQuery(result.title);
    navigate(result.path);
  }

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
        <AdminHeader
          isSidebarOpen={sidebarOpen}
          onLogout={logout}
          onMenuToggle={toggleMenu}
          onThemeChange={changeTheme}
          theme={theme}
          onSearch={search}
          onSearchChange={setSearchQuery}
          searchResults={searchResults}
          onSearchSelect={selectSearchResult}
        />

        {selectedCurrency !== "INR" && currencyStatus.status === "loading" && (
          <div className="admin-currency-notice" role="status">
            {t("currencyLoading")}
          </div>
        )}
        {selectedCurrency !== "INR" && currencyStatus.status === "error" && (
          <div className="admin-currency-notice is-error" role="alert">
            {t("currencyUnavailable")}
          </div>
        )}

        {/* PAGE CONTENT */}
        <main className="admin-content">
          <PageTransition>
            <LocalizedContent>{outlet}</LocalizedContent>
          </PageTransition>
        </main>

      </div>
    </div>
  );
}