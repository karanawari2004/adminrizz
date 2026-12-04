import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import useAnchoredPopover from "../../useAnchoredPopover";
import "./VenueTableBookingPage.css";
import AddLayout from "./AddLayout";

/* =====================================================
   ICONS
   ===================================================== */
const P = {
  store: (
    <>
      <path d="M4 9l1.2-4.5h13.6L20 9" />
      <path d="M5 9v11h14V9" />
      <path d="M9.5 20v-5h5v5" />
      <path d="M4 9a2.67 2.67 0 005.33 0 2.67 2.67 0 005.34 0A2.67 2.67 0 0020 9" />
    </>
  ),
  chev: <path d="M6 9l6 6 6-6" />,
  check: <path d="M5 12l5 5L20 7" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.3-4.3" />
    </>
  ),
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  left: <path d="M15 5l-7 7 7 7" />,
  plus: <path d="M12 5v14M5 12h14" />,
  refresh: (
    <>
      <path d="M20 11a8 8 0 10-2.3 5.7" />
      <path d="M20 4v7h-7" />
    </>
  ),
  share: (
    <>
      <circle cx="18" cy="5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="19" r="2.5" />
      <path d="M8.2 10.9l7.6-4.3M8.2 13.1l7.6 4.3" />
    </>
  ),
  x: <path d="M6 6l12 12M18 6L6 18" />,
  layers: (
    <>
      <path d="M12 3l9 5-9 5-9-5z" />
      <path d="M3 13l9 5 9-5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
};

function Icon({ name, size = 18, sw = 1.8 }) {
  return (
    <svg
      className="vt-ico"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {P[name]}
    </svg>
  );
}

/* =====================================================
   DATA  (replace with your API calls)
   ===================================================== */
const CLUBS = [
  { id: "6a89a327315c25b2574a63d7", name: "Thalaasa", slug: "thalaasa-club", ini: "TH" },
  { id: "6a89a327315c25b2574a63d8", name: "Goa Club", slug: "goa-club", ini: "GC" },
  { id: "6a89a327315c25b2574a63d9", name: "Sunset Lounge", slug: "sunset-lounge", ini: "SL" },
];

const TIMEZONES = [
  { v: "Asia/Kolkata", d: "India · UTC+05:30", ini: "IN" },
  { v: "Asia/Dubai", d: "UAE · UTC+04:00", ini: "AE" },
  { v: "Asia/Singapore", d: "Singapore · UTC+08:00", ini: "SG" },
  { v: "Europe/London", d: "UK · UTC+00:00", ini: "UK" },
  { v: "America/New_York", d: "US East · UTC-05:00", ini: "US" },
  { v: "UTC", d: "Coordinated Universal Time", ini: "UT" },
];

const AVAILABILITY = [
  { v: "available", l: "Available" },
  { v: "sold", l: "Sold Out" },
  { v: "unavailable", l: "Unavailable" },
];

const statusColor = (s) =>
  s === "sold" ? "var(--vt-neg)" : s === "unavailable" ? "var(--vt-h3)" : "var(--vt-pos)";

// uid never changes (used by React); key is editable by the user
const newSlot = () => {
  const uid = `slot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  return { uid, key: uid, label: "", start: "20:00", end: "23:00" };
};

const newArea = (n) => ({
  id: `area_${Date.now()}_${n}`,
  label: `Area ${n}`,
  code: "",
  availability: "available",
  onlineSoldOut: false,
  offlineSoldOut: false,
  price: "",
  minGuests: 1,
  maxGuests: 10,
});

const emptyForm = () => ({
  viewKey: "",
  title: "",
  timezone: "Asia/Kolkata",
  sort: 0,
  slots: [newSlot()],
  areas: [newArea(1)],
});

// Sample layouts (replace with your API data)
const sampleLayout = (id, title, viewKey, areaCount) => ({
  id,
  title,
  viewKey,
  sort: 0,
  timezone: "Asia/Kolkata",
  slots: [newSlot()],
  areas: Array.from({ length: areaCount }, (_, i) => newArea(i + 1)),
});

const INITIAL_LAYOUTS = [
  sampleLayout(1, "Beach Deck", "beach-deck", 4),
  sampleLayout(2, "MAIN FLOOR", "main-floor", 4),
  sampleLayout(3, "Thalassa Layout", "thalassa", 2),
];

// Copy for the form, so unsaved changes never touch the saved layout
const toForm = (layout) => ({
  viewKey: layout.viewKey,
  title: layout.title,
  timezone: layout.timezone,
  sort: layout.sort,
  slots: layout.slots.map((s) => ({ ...s, uid: s.uid || s.key })),
  areas: layout.areas.map((a) => ({ ...a })),
});

/* =====================================================
   THEME  (follows the app's single mode-change button)
   Reads data-theme from <html> / the app shell, then the
   saved "theme" value, then the system setting. This page
   never writes the theme, so only the app's own toggle
   changes it.
   ===================================================== */
const detectDark = () => {
  if (typeof document === "undefined") return false;

  const attr =
    document.documentElement.getAttribute("data-theme") ||
    document.querySelector("[data-theme]")?.getAttribute("data-theme");

  if (attr === "dark") return true;
  if (attr === "light") return false;

  try {
    const t = localStorage.getItem("theme");
    if (t === "dark") return true;
    if (t === "light") return false;
  } catch {
    /* storage unavailable */
  }

  return !!(
    window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
  );
};

function useAppTheme() {
  const [dark, setDark] = useState(detectDark);

  useEffect(() => {
    const update = () => setDark(detectDark());

    const mo = new MutationObserver(update);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
      subtree: true,
    });

    const mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    if (mq) {
      mq.addEventListener ? mq.addEventListener("change", update) : mq.addListener(update);
    }
    window.addEventListener("storage", update);

    return () => {
      mo.disconnect();
      if (mq) {
        mq.removeEventListener ? mq.removeEventListener("change", update) : mq.removeListener(update);
      }
      window.removeEventListener("storage", update);
    };
  }, []);

  return dark;
}

/* =====================================================
   ANIMATED DROPDOWN  (same behaviour as Sales Report)
   options: [{ v, d, ini, label? }]
   ===================================================== */
function Dropdown({ label, icon, value, options, onChange, placeholder = "Select..." }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const popRef = useRef(null);
  const close = useCallback(() => setOpen(false), [setOpen]);
  const popoverStyle = useAnchoredPopover(open, close, ref, popRef);

  const current = options.find((o) => o.v === value);

  return (
    <div
      className={`vt-dd${open ? " open" : ""}`}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
    >
      {label && <span className="vt-dd-label">{label}</span>}

      <button
        ref={ref}
        type="button"
        className="vt-dd-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="vt-dd-ico">
          <Icon name={icon} size={16} />
        </span>
        <span className={`vt-dd-val${current ? "" : " ph"}`}>
          {current ? current.label || current.v : placeholder}
        </span>
        <span className="vt-dd-chev">
          <Icon name="chev" size={16} sw={2.2} />
        </span>
      </button>

      {createPortal(
        <div
          className={`vt-dd-panel${open ? " is-open" : ""}`}
          ref={popRef}
          role="listbox"
          style={open ? popoverStyle : undefined}
        >
          {options.length === 0 && <div className="vt-dd-none">No results</div>}
          {options.map((o, i) => {
            const sel = o.v === value;
            return (
              <div
                key={o.v}
                className={`vt-dd-opt${sel ? " sel" : ""}`}
                role="option"
                aria-selected={sel}
                style={{ "--i": i }}
                onClick={() => {
                  onChange(o.v);
                  setOpen(false);
                }}
              >
                <span className="vt-dd-av">{o.ini}</span>
                <span className="vt-dd-txt">
                  <b>{o.label || o.v}</b>
                  <span>{o.d}</span>
                </span>
                <span className="vt-dd-tick">
                  <Icon name="check" size={15} sw={2.6} />
                </span>
              </div>
            );
          })}
        </div>,
        document.body
      )}
    </div>
  );
}

/* =====================================================
   MAIN PAGE
   ===================================================== */
export default function VenueTableBookingPage({ onSaveLayout }) {
  /* ---------- theme (controlled by the app's mode button) ---------- */
  const dark = useAppTheme();

  /* ---------- fit next to the sidebar ---------- */
  const rootRef = useRef(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const aside = document.querySelector(".mini-sidebar");
    const hosts = [];
    let shell = null;

    if (aside) {
      let node = root.parentElement;
      while (node && node !== document.body && !node.contains(aside)) {
        node.classList.add("vt-host");
        hosts.push(node);
        node = node.parentElement;
      }
      if (node && node !== document.body) {
        node.classList.add("vt-shell");
        shell = node;
      }
    } else if (root.parentElement) {
      root.parentElement.classList.add("vt-host");
      hosts.push(root.parentElement);
    }

    return () => {
      hosts.forEach((h) => h.classList.remove("vt-host"));
      if (shell) shell.classList.remove("vt-shell");
    };
  }, []);

  /* ---------- card hover spotlight ---------- */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    let raf = 0;

    const onMove = (e) => {
      const card = e.target.closest ? e.target.closest(".vt-glass") : null;
      if (!card || !root.contains(card)) return;
      const { clientX, clientY } = e;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${clientX - rect.left}px`);
        card.style.setProperty("--my", `${clientY - rect.top}px`);
      });
    };

    root.addEventListener("pointermove", onMove);
    return () => {
      cancelAnimationFrame(raf);
      root.removeEventListener("pointermove", onMove);
    };
  }, []);

  /* ---------- page state ---------- */
  const [view, setView] = useState("clubs"); // clubs | layouts | form
  const [tab, setTab] = useState("layouts");
  const [search, setSearch] = useState("");
  const [clubId, setClubId] = useState("");
  const [club, setClub] = useState(null);
  const [layouts, setLayouts] = useState(INITIAL_LAYOUTS);

  const [form, setForm] = useState(emptyForm());
  const [showSchedule, setShowSchedule] = useState(true);
  const [selectedAreaId, setSelectedAreaId] = useState(null);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState(null); // null = adding a new layout
  const isEditing = editingId !== null;

  const clubOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CLUBS.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q)
    ).map((c) => ({ v: c.id, label: c.name, d: c.slug, ini: c.ini }));
  }, [search]);

  const selectedArea = form.areas.find((a) => a.id === selectedAreaId) || null;

  /* ---------- form helpers ---------- */
  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const updateSlot = (uid, field, value) =>
    setForm((f) => ({
      ...f,
      slots: f.slots.map((s) => (s.uid === uid ? { ...s, [field]: value } : s)),
    }));

  const addSlot = () => setForm((f) => ({ ...f, slots: [...f.slots, newSlot()] }));
  const deleteSlot = (uid) =>
    setForm((f) => ({ ...f, slots: f.slots.filter((s) => s.uid !== uid) }));

  const updateArea = (id, patch) =>
    setForm((f) => ({
      ...f,
      areas: f.areas.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }));

  const addArea = () => {
    const area = newArea(form.areas.length + 1);
    setForm((f) => ({ ...f, areas: [...f.areas, area] }));
    setSelectedAreaId(area.id);
  };

  const removeArea = (id) => {
    setForm((f) => ({ ...f, areas: f.areas.filter((a) => a.id !== id) }));
    if (selectedAreaId === id) setSelectedAreaId(null);
  };

  const showForm = (f, id) => {
    setForm(f);
    setEditingId(id);
    setSelectedAreaId(f.areas[0]?.id ?? null);
    setShowSchedule(true);
    setError("");
    setView("form");
  };

  const openForm = () => showForm(emptyForm(), null);
  const openEdit = (layout) => showForm(toForm(layout), layout.id);

  const saveLayout = () => {
    if (!form.title.trim()) return setError("Title is required.");
    if (!form.viewKey.trim()) return setError("View key is required.");
    if (form.areas.some((a) => !a.label.trim())) return setError("Every area needs a label.");

    const viewKey = form.viewKey.trim();
    if (layouts.some((l) => l.id !== editingId && l.viewKey === viewKey)) {
      return setError("View key is already used by another layout.");
    }

    const saved = {
      ...form,
      id: isEditing ? editingId : Date.now(),
      title: form.title.trim(),
      viewKey,
      sort: Number(form.sort) || 0,
    };

    setLayouts((list) =>
      isEditing ? list.map((l) => (l.id === editingId ? saved : l)) : [...list, saved]
    );
    if (onSaveLayout) onSaveLayout({ clubId: club?.id, isEditing, ...saved });
    setError("");
    setView("layouts");
  };

  const deleteLayout = (id) => {
    if (window.confirm("Delete this layout?")) setLayouts((l) => l.filter((x) => x.id !== id));
  };

  const continueToClub = () => {
    const c = CLUBS.find((x) => x.id === clubId);
    if (!c) return;
    setClub(c);
    setTab("layouts");
    setView("layouts");
  };

  const subtitle =
    view === "clubs"
      ? "Choose a club to get started"
      : view === "layouts"
      ? `${club?.name} · ${layouts.length} layouts`
      : `${club?.name} · ${isEditing ? "Edit layout" : "New layout"}`;

  /* =====================================================
     RENDER HELPERS
     ===================================================== */
  const renderClubs = () => (
    <section className="vt-glass vt-pad vt-raise vt-narrow" style={{ "--d": ".08s" }}>
      <div className="vt-g-title">
        <h3>Choose A Club</h3>
        <span className="vt-muted vt-sm">Step 1 of 2</span>
      </div>
      <p className="vt-lead">
        Pick a club to manage its layouts, time slots and table bookings.
      </p>

      <span className="vt-dd-label">Search clubs</span>
      <label className="vt-search">
        <Icon name="search" size={17} sw={1.9} />
        <input
          type="text"
          placeholder="Filter clubs by name, slug or id"
          aria-label="Search clubs"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>

      <div className="vt-gap" />

      <Dropdown
        label="Clubs"
        icon="store"
        value={clubId}
        options={clubOptions}
        placeholder="Select a club..."
        onChange={setClubId}
      />

      <div className="vt-f-foot vt-end">
        <button className="vt-cta" type="button" disabled={!clubId} onClick={continueToClub}>
          Continue <Icon name="arrow" size={16} sw={2} />
        </button>
      </div>
    </section>
  );

  const renderClubHeader = () => (
    <section className="vt-glass vt-pad" style={{ "--d": ".06s" }}>
      <div className="vt-g-title vt-nomb">
        <div>
          <h3>Venue &amp; Table Booking</h3>
          <div className="vt-meta">
            Club: <b>{club?.name}</b>
            <span className="vt-tag">{club?.slug}</span>
          </div>
        </div>
        <div className="vt-pills">
          <button className="vt-pill sm ol" type="button">
            <Icon name="share" size={14} /> Share Table Sheet
          </button>
          <button className="vt-pill sm ol" type="button" onClick={() => setView("clubs")}>
            Change Club
          </button>
        </div>
      </div>
    </section>
  );

  const renderTabs = (onLayoutsClick) => (
    <div className="vt-bar">
      <div className="vt-pills" role="tablist" aria-label="Venue view">
        {[
          ["layouts", "Layouts"],
          ["bookings", "Bookings"],
        ].map(([k, l]) => (
          <button
            key={k}
            className={`vt-pill${tab === k ? " on" : ""}`}
            role="tab"
            aria-selected={tab === k}
            type="button"
            onClick={() => (k === "layouts" ? onLayoutsClick() : (setTab(k), setView("layouts")))}
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  );

  const renderLayouts = () => (
    <>
      {renderClubHeader()}
      {renderTabs(() => setTab("layouts"))}

      {tab === "bookings" ? (
        <section className="vt-glass vt-pad vt-empty" style={{ "--d": ".12s" }}>
          <span className="vt-empty-ico">
            <Icon name="layers" size={22} sw={1.9} />
          </span>
          <h3>No bookings yet</h3>
          <p>Table bookings for this club will show up here.</p>
        </section>
      ) : (
        <section className="vt-glass vt-pad" style={{ "--d": ".12s" }}>
          <div className="vt-g-title">
            <h3>Layouts</h3>
            <div className="vt-pills">
              <button className="vt-pill sm ol" type="button">
                <Icon name="refresh" size={14} /> Refresh
              </button>
              <button className="vt-cta sm" type="button" onClick={openForm}>
                <Icon name="plus" size={15} sw={2.2} /> Add Layout
              </button>
            </div>
          </div>

          <div className="vt-tbl">
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>View key</th>
                  <th>Sort</th>
                  <th>Areas</th>
                  <th>Slots</th>
                  <th>Timezone</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {layouts.map((l) => (
                  <tr key={l.id}>
                    <td>{l.title}</td>
                    <td>
                      <span className="vt-code">{l.viewKey}</span>
                    </td>
                    <td>{l.sort}</td>
                    <td>{l.areas.length}</td>
                    <td>{l.slots.length}</td>
                    <td>{l.timezone}</td>
                    <td>
                      <div className="vt-actions">
                        <button className="vt-btn-o" type="button" onClick={() => openEdit(l)}>
                          Edit
                        </button>
                        <button className="vt-btn-o danger" type="button" onClick={() => deleteLayout(l.id)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {layouts.length === 0 && (
                  <tr>
                    <td colSpan={7} className="vt-none">
                      No layouts yet. Click Add Layout to create one.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );

  /* =====================================================
     PAGE
     ===================================================== */
  return (
    <div ref={rootRef} className={`vt-page${dark ? " vt-dark" : ""}`}>
      <div className="vt-app">
        <main className="vt-main">
          {/* HEADER (title only - the app already has the mode button, bell and user) */}
          <header className="vt-top">
            <div>
              <h1>
                Venue &amp; Table <em>Booking</em>
              </h1>
              <p>{subtitle}</p>
            </div>
          </header>

          {view === "clubs" && renderClubs()}
          {view === "layouts" && renderLayouts()}
          {view === "form" && (
            <>
              {renderClubHeader()}
              {renderTabs(() => setView("layouts"))}
              <AddLayout
                AVAILABILITY={AVAILABILITY}
                Dropdown={Dropdown}
                Icon={Icon}
                TIMEZONES={TIMEZONES}
                addArea={addArea}
                addSlot={addSlot}
                deleteSlot={deleteSlot}
                error={error}
                form={form}
                isEditing={isEditing}
                removeArea={removeArea}
                saveLayout={saveLayout}
                selectedArea={selectedArea}
                selectedAreaId={selectedAreaId}
                setField={setField}
                setSelectedAreaId={setSelectedAreaId}
                setShowSchedule={setShowSchedule}
                setView={setView}
                showSchedule={showSchedule}
                statusColor={statusColor}
                updateArea={updateArea}
                updateSlot={updateSlot}
              />
            </>
          )}
        </main>
      </div>
    </div>
  );
}
