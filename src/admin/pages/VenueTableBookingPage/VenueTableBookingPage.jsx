import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { formatNumber, getLocale, useLocaleChange } from "../../locale";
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
  right: <path d="M9 5l7 7-7 7" />,
  calendar: (
    <>
      <rect x="4" y="5" width="16" height="16" rx="3" />
      <path d="M4 10h16M8 3v4M16 3v4" />
    </>
  ),
  file: (
    <>
      <path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" />
      <path d="M14 3v5h5" />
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

// Every field of an area (shown in Area Details). Tables live inside the area:
// each table has its own label, code, availability, sold-out switches, optional
// price / currency / party size (empty = inherit from the area), pin position, etc.
const AREA_DEFAULTS = {
  priceType: "person", // person | fixed
  currency: "INR",
  priceLabel: "",
  poolSlots: 1,
  genderCategory: "",
  panoramaUrl: "",
  description: "",
  mealSummary: "",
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
  ...AREA_DEFAULTS,
  tables: [],
});

// Copy an area for the form: fills fields older layouts do not have yet and
// copies tables / outline points so editing never touches the saved layout.
const cloneArea = (a) => ({
  ...AREA_DEFAULTS,
  ...a,
  tables: (a.tables || []).map((t) => ({ ...t })),
  ...(a.points ? { points: a.points.map((p) => ({ ...p })) } : {}),
});

const countTables = (layout) =>
  layout.areas.reduce((n, a) => n + (a.tables ? a.tables.length : 0), 0);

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

// Sample bookings (replace with your API data)
const SAMPLE_BOOKINGS = [
  {
    id: 1,
    ref: "A89M5SO",
    status: "CONFIRMED",
    date: "2026-12-05",
    slot: "—",
    zone: "Blue Zone · L10",
    party: 8,
    amount: "14733.36 INR",
    category: "Bronze · 1 Member / 3 Guest · ₹14,200",
    guest: { name: "M", phone: "+91******0484", email: "**********Ry@Gmail.Com" },
    created: "5/12/2026, 7:17:50 Am",
    paid: "Table ₹14,200 · 100% Paid",
    due: "Still Due At Venue ₹0",
  },
  {
    id: 2,
    ref: "4AGD0YP",
    status: "HOLD_EXPIRED",
    date: "2026-12-05",
    slot: "—",
    zone: "Blue Zone · L7",
    party: 8,
    amount: "14733.36 INR",
    category: "Bronze · 1 Member / 3 Guest · ₹14,200",
    guest: { name: "M", phone: "+91******0484", email: "**********Ry@Gmail.Com" },
    created: "5/12/2026, 7:13:54 Am",
    paid: "Table ₹14,200 · 100% Paid",
    due: "Still Due At Venue ₹0",
  },
  {
    id: 3,
    ref: "GX4WDJ4",
    status: "CONFIRMED",
    date: "2026-12-05",
    slot: "—",
    zone: "Blue Zone · L6",
    party: 8,
    amount: "14733.36 INR",
    category: "Bronze · 1 Member / 3 Guest · ₹14,200",
    guest: { name: "Samir DMonte", phone: "+91******4047", email: "*********Te@Gmail.Com" },
    created: "5/12/2026, 7:07:35 Am",
    paid: "Table ₹14,200 · 100% Paid",
    due: "Still Due At Venue ₹0",
  },
  {
    id: 4,
    ref: "V51XDSE",
    status: "CONFIRMED",
    date: "2026-12-04",
    slot: "—",
    zone: "Blue Zone · M7",
    party: 8,
    amount: "14733.36 INR",
    category: "Bronze · 1 Member / 3 Guest · ₹14,200",
    guest: { name: "Michelle Ferreira", phone: "+91******1462", email: "***************Le@Outlook.Com" },
    created: "4/12/2026, 8:14:09 Pm",
    paid: "Table ₹14,200 · 100% Paid",
    due: "Still Due At Venue ₹0",
  },
  {
    id: 5,
    ref: "Q7R2MK3",
    status: "CONFIRMED",
    date: "2026-12-04",
    slot: "—",
    zone: "Platinum Zone · P2",
    party: 8,
    amount: "7997.07 INR",
    category: "Platinum · 4 Member / 0 Guest · ₹7,600",
    guest: { name: "Nikhil Ferreira", phone: "+91******1902", email: "*******Ra@Gmail.Com" },
    created: "4/12/2026, 8:06:38 Pm",
    paid: "Table ₹7,600 · 100% Paid",
    due: "Still Due At Venue ₹0",
  },
];

const statusTone = (s) => {
  const v = String(s || "").toUpperCase();
  if (v === "CONFIRMED") return "ok";
  if (v.includes("EXPIRED") || v.includes("CANCEL") || v.includes("FAIL")) return "bad";
  return "warn";
};

// Copy for the form, so unsaved changes never touch the saved layout
const toForm = (layout) => ({
  viewKey: layout.viewKey,
  title: layout.title,
  timezone: layout.timezone,
  sort: layout.sort,
  imageUrl: layout.imageUrl, // floor plan image (empty = default map)
  slots: layout.slots.map((s) => ({ ...s, uid: s.uid || s.key })),
  areas: layout.areas.map(cloneArea),
});

const fmtTime = (ts) =>
  new Date(ts).toLocaleString(getLocale(), { dateStyle: "medium", timeStyle: "short" });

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

// Lets popups drawn into <body> (dropdown lists, calendar) use the page colours
const ThemeCtx = createContext(false);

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
  const dark = useContext(ThemeCtx);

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
        <div className={`vt-portal${dark ? " vt-dark" : ""}`}>
        <div
          className={`vt-dd-panel${open ? " is-open" : ""}`}
          ref={popRef}
          role="listbox"
          style={popoverStyle}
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
        </div>
        </div>,
        document.body
      )}
    </div>
  );
}

/* =====================================================
   DATE RANGE PICKER  (calendar popup)
   value: { from: "YYYY-MM-DD", to: "YYYY-MM-DD" }  ("" = any date)
   Opens under the field, 300px wide, flips above when there is no
   room below, and stays inside the screen on small devices.
   ===================================================== */
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const pad2 = (n) => String(n).padStart(2, "0");
const toISO = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const fromISO = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const fmtDMY = (s) => (s ? s.split("-").reverse().join("-") : "");
const monthStart = (d) => new Date(d.getFullYear(), d.getMonth(), 1);

function DateRangePicker({ label, value, onChange, placeholder = "Any date" }) {
  const dark = useContext(ThemeCtx);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => monthStart(new Date()));
  const [draft, setDraft] = useState({ from: "", to: "" });
  const [picking, setPicking] = useState(false); // true after the start date is chosen
  const [hover, setHover] = useState("");
  const [pos, setPos] = useState(null);
  const wrapRef = useRef(null);
  const btnRef = useRef(null);
  const panelRef = useRef(null);

  const todayISO = toISO(new Date());

  const toggle = () => {
    if (open) return setOpen(false);
    setView(monthStart(value.from ? fromISO(value.from) : new Date()));
    setDraft(value);
    setPicking(false);
    setHover("");
    setPos(null);
    setOpen(true);
  };

  /* place the popup under the field (fixed to the screen) */
  useLayoutEffect(() => {
    if (!open) return undefined;

    const place = () => {
      const btn = btnRef.current;
      const panel = panelRef.current;
      if (!btn || !panel) return;
      const r = btn.getBoundingClientRect();
      const w = Math.min(300, window.innerWidth - 16);
      const h = panel.offsetHeight;
      const left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
      let top = r.bottom + 8;
      if (top + h > window.innerHeight - 8 && r.top - h - 8 >= 8) top = r.top - h - 8;
      setPos({ top, left, width: w });
    };

    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  /* close on outside click / Escape */
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (wrapRef.current?.contains(e.target) || panelRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  /* 6 weeks, Monday first */
  const cells = useMemo(() => {
    const first = new Date(view.getFullYear(), view.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(view.getFullYear(), view.getMonth(), 1 - offset + i);
      return { d, iso: toISO(d), inMonth: d.getMonth() === view.getMonth() };
    });
  }, [view]);

  /* the range that is drawn (live preview while choosing the end date) */
  let lo = draft.from;
  let hi = draft.to;
  if (picking) {
    const h = hover || draft.from;
    lo = h < draft.from ? h : draft.from;
    hi = h < draft.from ? draft.from : h;
  }

  const pick = (iso) => {
    if (!picking) {
      setDraft({ from: iso, to: "" });
      setPicking(true);
      setHover("");
      return;
    }
    const from = iso < draft.from ? iso : draft.from;
    const to = iso < draft.from ? draft.from : iso;
    setDraft({ from, to });
    setPicking(false);
    onChange({ from, to });
    setOpen(false);
    btnRef.current?.focus();
  };

  const clear = () => {
    setDraft({ from: "", to: "" });
    setPicking(false);
    onChange({ from: "", to: "" });
    setOpen(false);
  };

  const shift = (n) => setView((v) => new Date(v.getFullYear(), v.getMonth() + n, 1));

  const text = value.from
    ? value.to && value.to !== value.from
      ? `${fmtDMY(value.from)} → ${fmtDMY(value.to)}`
      : fmtDMY(value.from)
    : placeholder;

  return (
    <div ref={wrapRef} className={`vt-dd${open ? " open" : ""}`}>
      {label && <span className="vt-dd-label">{label}</span>}

      <button
        ref={btnRef}
        type="button"
        className="vt-dd-btn"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={toggle}
      >
        <span className="vt-dd-ico">
          <Icon name="calendar" size={16} />
        </span>
        <span className={`vt-dd-val${value.from ? "" : " ph"}`}>{text}</span>
        <span className="vt-dd-chev">
          <Icon name="chev" size={16} sw={2.2} />
        </span>
      </button>

      {open &&
        createPortal(
          <div className={`vt-portal${dark ? " vt-dark" : ""}`}>
            <div
              ref={panelRef}
              className="vt-cal"
              role="dialog"
              aria-label="Choose dates"
              style={pos || { top: 0, left: 0, visibility: "hidden" }}
            >
              <div className="vt-cal-head">
                <button type="button" className="vt-cal-nav" aria-label="Previous month" onClick={() => shift(-1)}>
                  <Icon name="left" size={14} sw={2.2} />
                </button>
                <span className="vt-cal-title" aria-live="polite">
                  {MONTHS[view.getMonth()]} {view.getFullYear()}
                </span>
                <button type="button" className="vt-cal-nav" aria-label="Next month" onClick={() => shift(1)}>
                  <Icon name="right" size={14} sw={2.2} />
                </button>
              </div>

              <div className="vt-cal-week" aria-hidden="true">
                {WEEKDAYS.map((w, i) => (
                  <span key={i}>{w}</span>
                ))}
              </div>

              <div className="vt-cal-grid" onMouseLeave={() => setHover("")}>
                {cells.map(({ d, iso, inMonth }) => {
                  const isStart = iso === lo;
                  const isEnd = iso === hi;
                  const inRange = !!lo && !!hi && iso > lo && iso < hi;
                  const cls = [
                    "vt-cal-day",
                    inMonth ? "" : "out",
                    iso === todayISO ? "today" : "",
                    inRange ? "in" : "",
                    isStart ? "start" : "",
                    isEnd ? "end" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <button
                      key={iso}
                      type="button"
                      className={cls}
                      aria-pressed={isStart || isEnd}
                      aria-label={d.toDateString()}
                      onClick={() => pick(iso)}
                      onMouseEnter={() => picking && setHover(iso)}
                    >
                      <span className="n">{d.getDate()}</span>
                    </button>
                  );
                })}
              </div>

              <div className="vt-cal-foot">
                <span>{picking ? "Pick an end date" : "Pick a start date"}</span>
                {(value.from || picking) && (
                  <button type="button" className="vt-link" onClick={clear}>
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

/* =====================================================
   MAIN PAGE
   ===================================================== */
export default function VenueTableBookingPage({ onSaveLayout, onSaveDraft, onLoadBookings }) {
  useLocaleChange();
  /* ---------- theme (controlled by the app's mode button) ---------- */
  const dark = useAppTheme();
  const rootRef = useRef(null);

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
  const [tab, setTab] = useState("layouts"); // layouts | drafts | bookings
  const [search, setSearch] = useState("");
  const [clubId, setClubId] = useState("");
  const [club, setClub] = useState(null);
  const [layouts, setLayouts] = useState(INITIAL_LAYOUTS);
  const [drafts, setDrafts] = useState([]);

  const [form, setForm] = useState(emptyForm());
  const [showSchedule, setShowSchedule] = useState(true);
  const [selectedAreaId, setSelectedAreaId] = useState(null);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState(null); // null = adding a new layout
  const [draftId, setDraftId] = useState(null); // set while editing a draft
  const isEditing = editingId !== null;

  /* ---------- bookings state ---------- */
  const [bookings] = useState(SAMPLE_BOOKINGS);
  const [dateRange, setDateRange] = useState({ from: "", to: "" });
  const [range, setRange] = useState({ from: "", to: "" }); // applied by "Load bookings"
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [openBooking, setOpenBooking] = useState(null);

  useEffect(() => {
    if (!openBooking) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpenBooking(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openBooking]);

  const visibleBookings = useMemo(() => {
    const s = statusFilter.trim().toLowerCase();
    const d = dateFilter.trim().toLowerCase();
    return bookings.filter(
      (b) =>
        (!range.from || b.date >= range.from) &&
        (!range.to || b.date <= range.to) &&
        (!s || b.status.toLowerCase().includes(s)) &&
        (!d || b.date.toLowerCase().includes(d))
    );
  }, [bookings, range, statusFilter, dateFilter]);

  const loadBookings = () => {
    setRange(dateRange);
    if (onLoadBookings) onLoadBookings({ clubId: club?.id, ...dateRange });
  };

  /* ---------- club search ---------- */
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

  const showForm = (f, id, fromDraftId = null) => {
    setForm(f);
    setEditingId(id);
    setDraftId(fromDraftId);
    setSelectedAreaId(f.areas[0]?.id ?? null);
    setShowSchedule(true);
    setError("");
    setView("form");
  };

  const openForm = () => showForm(emptyForm(), null);
  const openEdit = (layout) => showForm(toForm(layout), layout.id);
  const openDraft = (draft) => showForm(toForm(draft), null, draft.id);

  const saveLayout = () => {
    if (!form.title.trim()) return setError("Title is required.");
    if (!form.viewKey.trim()) return setError("View key is required.");
    if (form.areas.some((a) => !a.label.trim())) return setError("Every area needs a label.");

    const noPrice = form.areas.find(
      (a) => a.price === "" || a.price == null || Number.isNaN(Number(a.price)) || Number(a.price) < 0
    );
    if (noPrice) return setError(`Set a valid table price for "${noPrice.label}".`);

    const badParty = form.areas.find((a) => Number(a.minGuests) > Number(a.maxGuests));
    if (badParty) return setError(`Min party size is more than max party size in "${badParty.label}".`);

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
    if (draftId) setDrafts((list) => list.filter((d) => d.id !== draftId)); // published, so the draft is done
    if (onSaveLayout) onSaveLayout({ clubId: club?.id, isEditing, ...saved });
    setError("");
    setTab("layouts");
    setView("layouts");
  };

  const saveDraft = () => {
    if (!form.title.trim() && !form.viewKey.trim()) {
      return setError("Add a title or a view key to save a draft.");
    }

    const draft = {
      ...form,
      id: draftId || `draft_${Date.now()}`,
      title: form.title.trim(),
      viewKey: form.viewKey.trim(),
      sort: Number(form.sort) || 0,
      savedAt: Date.now(),
    };

    setDrafts((list) =>
      draftId ? list.map((d) => (d.id === draftId ? draft : d)) : [...list, draft]
    );
    if (onSaveDraft) onSaveDraft({ clubId: club?.id, ...draft });
    setError("");
    setTab("drafts");
    setView("layouts");
  };

  const deleteLayout = (id) => {
    if (window.confirm("Delete this layout?")) setLayouts((l) => l.filter((x) => x.id !== id));
  };

  const deleteDraft = (id) => {
    if (window.confirm("Delete this draft?")) setDrafts((l) => l.filter((x) => x.id !== id));
  };

  const continueToClub = () => {
    const c = CLUBS.find((x) => x.id === clubId);
    if (!c) return;
    setClub(c);
    setTab("layouts");
    setView("layouts");
  };

  const goTab = (k) => {
    setTab(k);
    setView("layouts");
  };

  const subtitle =
    view === "clubs"
      ? "Choose a club to get started"
      : view === "form"
      ? `${club?.name} · ${isEditing ? "Edit layout" : draftId ? "Edit draft" : "New layout"}`
      : tab === "drafts"
      ? `${club?.name} · ${drafts.length} ${drafts.length === 1 ? "draft" : "drafts"}`
      : tab === "bookings"
      ? `${club?.name} · Bookings`
      : `${club?.name} · ${layouts.length} layouts`;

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

  const renderTabs = (extra) => (
    <div className="vt-bar">
      <div className="vt-pills" role="tablist" aria-label="Venue view">
        {[
          ["layouts", "Layouts"],
          ["drafts", "Draft"],
          ["bookings", "Bookings"],
        ].map(([k, l]) => (
          <button
            key={k}
            className={`vt-pill${view !== "form" && tab === k ? " on" : ""}`}
            role="tab"
            aria-selected={view !== "form" && tab === k}
            type="button"
            onClick={() => goTab(k)}
          >
            {l}
            {k === "drafts" && <span className="vt-badge">{drafts.length}</span>}
          </button>
        ))}
      </div>
      {extra}
    </div>
  );

  /* ---------- Layouts tab ---------- */
  const renderLayoutsTab = () => (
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
              <th>Tables</th>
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
                <td>{countTables(l)}</td>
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
                <td colSpan={8} className="vt-none">
                  No layouts yet. Click Add Layout to create one.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );

  /* ---------- Draft tab ---------- */
  const renderDraftsTab = () => {
    if (drafts.length === 0) {
      return (
        <section className="vt-glass vt-pad vt-empty" style={{ "--d": ".12s" }}>
          <span className="vt-empty-ico">
            <Icon name="file" size={22} sw={1.9} />
          </span>
          <h3>No drafts yet</h3>
          <p>Use Save draft while adding a layout to keep your work and finish it later.</p>
          <button className="vt-cta sm" type="button" onClick={openForm}>
            <Icon name="plus" size={15} sw={2.2} /> Add Layout
          </button>
        </section>
      );
    }

    return (
      <section className="vt-glass vt-pad" style={{ "--d": ".12s" }}>
        <div className="vt-g-title">
          <h3>Drafts</h3>
          <button className="vt-cta sm" type="button" onClick={openForm}>
            <Icon name="plus" size={15} sw={2.2} /> Add Layout
          </button>
        </div>

        <div className="vt-tbl">
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>View key</th>
                <th>Areas</th>
                <th>Slots</th>
                <th>Last saved</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {drafts.map((d) => (
                <tr key={d.id}>
                  <td>{d.title || <span className="vt-muted">Untitled</span>}</td>
                  <td>{d.viewKey ? <span className="vt-code">{d.viewKey}</span> : "—"}</td>
                  <td>{d.areas.length}</td>
                  <td>{d.slots.length}</td>
                  <td>{fmtTime(d.savedAt)}</td>
                  <td>
                    <div className="vt-actions">
                      <button className="vt-btn-o" type="button" onClick={() => openDraft(d)}>
                        Continue
                      </button>
                      <button className="vt-btn-o danger" type="button" onClick={() => deleteDraft(d.id)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  };

  /* ---------- Bookings tab ---------- */
  const renderBookingsTab = () => (
    <>
      <section className="vt-glass vt-pad" style={{ "--d": ".1s" }}>
        <div className="vt-filters">
          <div className="vt-frow">
            <div className="vt-field dr">
              <DateRangePicker label="Date range" value={dateRange} onChange={setDateRange} />
            </div>
            <button className="vt-cta" type="button" onClick={loadBookings}>
              Load Bookings
            </button>
          </div>

          <div className="vt-frow">
            <label className="vt-field grow">
              <span className="vt-dd-label">Filter status</span>
              <input
                className="vt-input"
                type="text"
                placeholder="Type a status, for example CONFIRMED"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              />
            </label>
            <label className="vt-field grow">
              <span className="vt-dd-label">Filter date text</span>
              <input
                className="vt-input"
                type="text"
                placeholder="Substring match on date, for example 2026-12-05"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
              />
            </label>
          </div>
        </div>
      </section>

      <section className="vt-glass vt-pad" style={{ "--d": ".14s" }}>
        <div className="vt-g-title">
          <h3>Bookings</h3>
          <span className="vt-muted vt-sm">
            Showing {formatNumber(visibleBookings.length)} of {formatNumber(bookings.length)}
          </span>
        </div>

        <div className="vt-tbl wide">
          <table>
            <thead>
              <tr>
                <th>Reference</th>
                <th>Status</th>
                <th>Date</th>
                <th>Slot</th>
                <th>Party size</th>
                <th>Amount</th>
                <th>Category</th>
                <th>Guest</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {visibleBookings.map((b) => (
                <tr key={b.id}>
                  <td>
                    <span className="vt-code">{b.ref}</span>
                  </td>
                  <td>
                    <span className={`vt-st ${statusTone(b.status)}`}>{b.status}</span>
                  </td>
                  <td className="vt-nowrap">{b.date}</td>
                  <td>
                    <span className="vt-cell-main">{b.slot}</span>
                    <span className="vt-sub">{b.zone}</span>
                  </td>
                  <td>{b.party}</td>
                  <td className="vt-nowrap">{b.amount}</td>
                  <td>
                    <span className="vt-cell-main">{b.category}</span>
                    <button className="vt-link" type="button" onClick={() => setOpenBooking(b)}>
                      View
                    </button>
                  </td>
                  <td>
                    <span className="vt-cell-main">{b.guest.name}</span>
                    <span className="vt-sub">{b.guest.phone}</span>
                    <span className="vt-sub">{b.guest.email}</span>
                  </td>
                  <td>
                    <span className="vt-cell-main vt-nowrap">{b.created}</span>
                    <span className="vt-sub">{b.paid}</span>
                    <span className="vt-sub">{b.due}</span>
                  </td>
                </tr>
              ))}
              {visibleBookings.length === 0 && (
                <tr>
                  <td colSpan={9} className="vt-none">
                    No bookings match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );

  const renderLayouts = () => (
    <>
      {renderClubHeader()}
      {renderTabs()}
      {tab === "layouts" && renderLayoutsTab()}
      {tab === "drafts" && renderDraftsTab()}
      {tab === "bookings" && renderBookingsTab()}
    </>
  );

  /* =====================================================
     PAGE
     ===================================================== */
  return (
    <ThemeCtx.Provider value={dark}>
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
              {renderTabs(
                <button className="vt-pill sm ol" type="button" onClick={saveDraft}>
                  <Icon name="file" size={14} /> Save draft
                </button>
              )}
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

      {/* BOOKING DETAILS */}
      {openBooking && (
        <div className="vt-modal" role="dialog" aria-modal="true" aria-label="Booking details" onClick={() => setOpenBooking(null)}>
          <div className="vt-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="vt-g-title">
              <h3>Booking {openBooking.ref}</h3>
              <button className="vt-pill sm ol" type="button" onClick={() => setOpenBooking(null)}>
                <Icon name="x" size={14} /> Close
              </button>
            </div>
            <dl className="vt-dl">
              <dt>Status</dt>
              <dd>
                <span className={`vt-st ${statusTone(openBooking.status)}`}>{openBooking.status}</span>
              </dd>
              <dt>Date</dt>
              <dd>{openBooking.date}</dd>
              <dt>Table</dt>
              <dd>{openBooking.zone}</dd>
              <dt>Party size</dt>
              <dd>{openBooking.party}</dd>
              <dt>Category</dt>
              <dd>{openBooking.category}</dd>
              <dt>Amount</dt>
              <dd>{openBooking.amount}</dd>
              <dt>Payment</dt>
              <dd>
                {openBooking.paid}
                <span className="vt-sub">{openBooking.due}</span>
              </dd>
              <dt>Guest</dt>
              <dd>
                {openBooking.guest.name}
                <span className="vt-sub">{openBooking.guest.phone}</span>
                <span className="vt-sub">{openBooking.guest.email}</span>
              </dd>
              <dt>Created</dt>
              <dd>{openBooking.created}</dd>
            </dl>
          </div>
        </div>
      )}
    </div>
    </ThemeCtx.Provider>
  );
}
