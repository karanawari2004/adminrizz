import { useEffect, useId, useMemo, useRef, useState } from "react";
import "./SalesReportForm.css";

/* =====================================================
   METALS
   Five-stop gradients: highlight → body → shadow → bounce → deep.
   Used for SVG strokes (donuts) and CSS fills (bars, legend).
   ===================================================== */
const METAL = {
  sapphire: ["#7fa6e8", "#4f7bc4", "#2a4f93", "#3f69b0", "#182f5c"],
  emerald: ["#6fd3bd", "#2f9a86", "#17695b", "#2b9482", "#0c3d34"],
  gold: ["#f6dc8c", "#dcae42", "#a47a1e", "#cfa23c", "#68490d"],
  amethyst: ["#ad94f2", "#7a5bd6", "#4b3398", "#6d4fc4", "#2a1a5e"],
  bronze: ["#e6a468", "#c9803f", "#8a4d1c", "#b97330", "#523010"],
  /* fresh channel palette */
  ocean: ["#7ee3f5", "#26b5d8", "#0e7fa3", "#1fa2c4", "#074b66"],
  mint: ["#c4f27a", "#8fd43c", "#5a9f1c", "#7fc22f", "#35630d"],
  coral: ["#ffb199", "#ff7a5c", "#d94a30", "#f2643f", "#8f2410"],
  orchid: ["#f0a0f5", "#d45fe0", "#9b2fae", "#c24bd0", "#5c1269"],
};

const metalStops = (key) => METAL[key] || METAL.sapphire;

const metalCss = (key) => {
  const s = metalStops(key);
  return `linear-gradient(135deg, ${s[0]} 0%, ${s[1]} 30%, ${s[2]} 62%, ${s[3]} 84%, ${s[4]} 100%)`;
};

/* cylinder look for bars: dark edge → bright core → dark edge */
const metalBarCss = (key) => {
  const s = metalStops(key);
  return `linear-gradient(90deg, ${s[4]} 0%, ${s[0]} 28%, ${s[1]} 52%, ${s[3]} 78%, ${s[4]} 100%)`;
};

function MetalDefs({ prefix }) {
  return (
    <>
      {Object.entries(METAL).map(([key, s]) => (
        <linearGradient key={key} id={`${prefix}-${key}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={s[0]} />
          <stop offset="30%" stopColor={s[1]} />
          <stop offset="62%" stopColor={s[2]} />
          <stop offset="84%" stopColor={s[3]} />
          <stop offset="100%" stopColor={s[4]} />
        </linearGradient>
      ))}
    </>
  );
}

/* channel → fresh metal */
const CHANNEL_METAL = {
  online: "ocean",
  offline: "mint",
  ground: "coral",
  guestlist: "orchid",
};

/* =====================================================
   DATA
   ===================================================== */
const salesData = {
  ticketsSold: 250,
  totalRevenue: 14000,
  bookings: 3,
  guests: 24,
  tableRevenue: 340000,
  minSpend: 340000,

  channels: [
    { name: "Online", tickets: 16, amount: 14000, color: "online" },
    { name: "Offline (Paid)", tickets: 0, amount: 17000, color: "offline" },
    { name: "On Ground", tickets: 8, amount: 10000, color: "ground" },
    { name: "Guestlist", tickets: 5, amount: 0, color: "guestlist" },
  ],

  addons: [
    { name: "Ticket Add-On", amount: 10, icon: "🎟️" },
    { name: "Table Add-On", amount: 20, icon: "🍾" },
    { name: "Preorder", amount: 30, icon: "🛒" },
    { name: "Preorder Extra (Online)", amount: 40, icon: "⭐" },
  ],

  events: [
    {
      name: "GOA SUNSPLASH",
      date: "17 Nov 2026, 11:06 PM",
      orders: 29,
      sold: 200,
      capacity: 300,
      revenue: 14000,
      commission: 495.6,
      cgst: 37.8,
      sgst: 37.8,
      status: "Ended",
    },
  ],

  categories: [
    { name: "GA", sold: 6, capacity: 100, revenue: 0, price: 0, online: 6, offline: 10, guestlist: 0 },
    { name: "VVIP", sold: 17, capacity: 100, revenue: 6000, price: 1000, online: 6, offline: 20, guestlist: 5 },
    { name: "Couple Entry", sold: 6, capacity: 100, revenue: 8000, price: 2000, online: 4, offline: 15, guestlist: 0 },
  ],

  staff: [
    {
      name: "Thalaasa Employee",
      reference: "THEM1594",
      bookings: 2,
      guests: 14,
      revenue: 140000,
      minSpend: 140000,
    },
  ],
};

/* =====================================================
   YEARLY SALES TREND DATA
   ===================================================== */
const yearlySalesData = [
  { month: "Jan", sales: 18000, online: 12000, offline: 3000, onGround: 2000, guestlist: 1000 },
  { month: "Feb", sales: 24000, online: 16000, offline: 4000, onGround: 3000, guestlist: 1000 },
  { month: "Mar", sales: 21000, online: 13000, offline: 4000, onGround: 3000, guestlist: 1000 },
  { month: "Apr", sales: 32000, online: 22000, offline: 4000, onGround: 4000, guestlist: 2000 },
  { month: "May", sales: 39000, online: 27000, offline: 5000, onGround: 5000, guestlist: 2000 },
  { month: "Jun", sales: 46000, online: 32000, offline: 6000, onGround: 6000, guestlist: 2000 },
  { month: "Jul", sales: 54890, online: 38000, offline: 7000, onGround: 7500, guestlist: 2390 },
  { month: "Aug", sales: 42000, online: 29000, offline: 5000, onGround: 6000, guestlist: 2000 },
  { month: "Sep", sales: 48000, online: 33000, offline: 6000, onGround: 7000, guestlist: 2000 },
  { month: "Oct", sales: 36000, online: 24000, offline: 5000, onGround: 5000, guestlist: 2000 },
  { month: "Nov", sales: 51000, online: 35000, offline: 7000, onGround: 7000, guestlist: 2000 },
  { month: "Dec", sales: 57000, online: 39000, offline: 8000, onGround: 8000, guestlist: 2000 },
];

/* =====================================================
   FILTER OPTIONS
   ===================================================== */
const CLUB_OPTIONS = [
  { value: "All Partners", desc: "Every club", initials: "AP", tone: "sapphire" },
  { value: "Thalaasa", desc: "12 events", initials: "TH", tone: "emerald" },
  { value: "Goa Club", desc: "8 events", initials: "GC", tone: "bronze" },
  { value: "Rizztixx", desc: "5 events", initials: "RZ", tone: "amethyst" },
];

const EVENT_TYPE_OPTIONS = [
  { value: "All Types", dot: "#9aa4b5" },
  { value: "Ongoing", dot: "#2f9a86" },
  { value: "Upcoming", dot: "#4f7bc4" },
  { value: "Past", dot: "#dcae42" },
];

const EVENT_OPTIONS = [
  { value: "GOA SUNSPLASH", desc: "Ended · 17 Nov", dot: "#9aa4b5" },
  { value: "Starly", desc: "Upcoming", dot: "#4f7bc4" },
  { value: "After Dark", desc: "Ongoing", dot: "#2f9a86" },
];

const CHANNEL_OPTIONS = [
  { value: "All Channels", dot: "#9aa4b5" },
  { value: "Online", dot: "#26b5d8" },
  { value: "Offline", dot: "#8fd43c" },
  { value: "On Ground", dot: "#ff7a5c" },
  { value: "Guestlist", dot: "#d45fe0" },
];

const EMPLOYEE_OPTIONS = [
  { value: "All Employees", desc: "Everyone", initials: "AE", tone: "sapphire" },
  { value: "System Admin", desc: "Admin", initials: "SA", tone: "amethyst" },
  { value: "Thalaasa Employee", desc: "THEM1594", initials: "TE", tone: "emerald" },
  { value: "Box Office", desc: "Counter sales", initials: "BO", tone: "bronze" },
];

const DEFAULTS = {
  eventType: "All Types",
  event: "GOA SUNSPLASH",
  channel: "All Channels",
  employee: "All Employees",
  fromDate: "2026-11-15",
  toDate: "2026-11-19",
};

/* =====================================================
   HELPERS
   ===================================================== */
const formatCurrency = (amount) =>
  `₹${Number(amount).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  })}`;

const formatFixedCurrency = (amount) =>
  `₹${Number(amount).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const fmtDate = (d) => d.split("-").reverse().join("-");

const toISO = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;

const parseISO = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};

const getPreset = (key) => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (key === "today") return [toISO(today), toISO(today)];

  if (key === "last7") {
    const start = new Date(today);
    start.setDate(start.getDate() - 6);
    return [toISO(start), toISO(today)];
  }

  if (key === "thisMonth") {
    return [
      toISO(new Date(today.getFullYear(), today.getMonth(), 1)),
      toISO(new Date(today.getFullYear(), today.getMonth() + 1, 0)),
    ];
  }

  return [
    toISO(new Date(today.getFullYear(), today.getMonth() - 1, 1)),
    toISO(new Date(today.getFullYear(), today.getMonth(), 0)),
  ];
};

const prefersReduced = () =>
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* =====================================================
   THEME DETECTION
   ===================================================== */
const THEME_ATTRS = ["data-theme", "data-bs-theme", "data-mode", "data-color-scheme"];

const detectDark = (startEl) => {
  if (typeof document === "undefined") return false;

  const roots = [];

  for (
    let n = startEl ? startEl.parentElement : null;
    n && n.nodeType === 1;
    n = n.parentElement
  ) {
    roots.push(n);
  }

  [document.body, document.documentElement].forEach((e) => {
    if (e && !roots.includes(e)) roots.push(e);
  });

  for (const el of roots) {
    if (!el) continue;

    for (const attr of THEME_ATTRS) {
      const v = el.getAttribute(attr);
      if (v) return /dark/i.test(v);
    }

    const cls = typeof el.className === "string" ? el.className : "";

    if (/(^|\s)(dark|dark-mode|dark-theme|theme-dark)(\s|$)/i.test(cls)) return true;
    if (/(^|\s)(light|light-mode|light-theme|theme-light)(\s|$)/i.test(cls)) return false;
  }

  const rgb = (getComputedStyle(document.body).color || "").match(/\d+(\.\d+)?/g);

  if (rgb && rgb.length >= 3) {
    const [r, g, b] = rgb.slice(0, 3).map(Number);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55;
  }

  return false;
};

function useDarkMode(theme, rootRef) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    if (theme === "light" || theme === "dark") return undefined;

    const update = () => setDark(detectDark(rootRef.current));

    update();

    const onClick = () => setTimeout(update, 80);
    window.addEventListener("click", onClick);

    const observer = new MutationObserver(update);

    [document.documentElement, document.body].forEach((el) => {
      if (el) {
        observer.observe(el, {
          attributes: true,
          attributeFilter: ["class", ...THEME_ATTRS],
        });
      }
    });

    const mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

    if (mq && mq.addEventListener) mq.addEventListener("change", update);

    return () => {
      observer.disconnect();
      window.removeEventListener("click", onClick);
      if (mq && mq.removeEventListener) mq.removeEventListener("change", update);
    };
  }, [theme, rootRef]);

  if (theme === "dark") return true;
  if (theme === "light") return false;

  return dark;
}

/* =====================================================
   ICONS
   ===================================================== */
const ICONS = {
  store: (
    <>
      <path d="M4 9l1.2-4.5h13.6L20 9" />
      <path d="M5 9v11h14V9" />
      <path d="M9.5 20v-5h5v5" />
      <path d="M4 9a2.67 2.67 0 005.33 0 2.67 2.67 0 005.34 0A2.67 2.67 0 0020 9" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 11h18" />
    </>
  ),
  calendarEvent: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 11h18" />
      <rect x="8" y="15" width="3" height="3" rx="0.5" />
    </>
  ),
  grid: (
    <>
      <rect x="4" y="4" width="6" height="6" rx="1.2" />
      <rect x="14" y="4" width="6" height="6" rx="1.2" />
      <rect x="4" y="14" width="6" height="6" rx="1.2" />
      <rect x="14" y="14" width="6" height="6" rx="1.2" />
    </>
  ),
  route: (
    <>
      <circle cx="6" cy="19" r="2" />
      <circle cx="18" cy="5" r="2" />
      <path d="M8 19h5a3.5 3.5 0 000-7h-2a3.5 3.5 0 010-7h5" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0116 0" />
    </>
  ),
  chevronDown: <path d="M6 9l6 6 6-6" />,
  chevronLeft: <path d="M15 5l-7 7 7 7" />,
  chevronRight: <path d="M9 6l6 6-6 6" />,
  check: <path d="M5 12l5 5L20 7" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.3-4.3" />
    </>
  ),
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  home: (
    <>
      <path d="M3 11l9-8 9 8" />
      <path d="M5 10v10h14V10" />
    </>
  ),
  chart: <path d="M4 20V10M10 20V4M16 20v-8M22 20H2" />,
  eye: (
    <>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M3 3l18 18" />
      <path d="M10.6 5.1A10.4 10.4 0 0112 5c6.4 0 10 7 10 7a17 17 0 01-3.2 4.1M6.5 6.6A17 17 0 002 12s3.6 7 10 7a10 10 0 004.3-.9" />
      <path d="M9.9 9.9a3 3 0 004.2 4.2" />
    </>
  ),
  layers: (
    <>
      <path d="M12 3l9 5-9 5-9-5 9-5z" />
      <path d="M3 13l9 5 9-5" />
    </>
  ),
};

function Icon({ name, size = 16 }) {
  return (
    <svg
      className="sr-ico"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}

/* =====================================================
   DATE PICKER (calendar card)
   Click once → start date, click again → end date.
   ===================================================== */
const DP_WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const DP_WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DP_MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const dpStartOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

const dpSameDay = (a, b) =>
  !!a &&
  !!b &&
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const dpBetween = (d, a, b) => !!a && !!b && d > a && d < b;

/* Fixed 6-week grid (Monday first) so the card height never jumps. */
const dpBuildGrid = (year, month) => {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - offset);

  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    return { date, outside: date.getMonth() !== month };
  });
};

const dpFormatLong = (d) =>
  `${DP_WEEKDAY_NAMES[d.getDay()]}, ${DP_MONTH_NAMES[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;

const dpFormatShort = (d) =>
  `${DP_WEEKDAY_NAMES[d.getDay()].slice(0, 3)}, ${DP_MONTH_NAMES[d.getMonth()].slice(0, 3)} ${d.getDate()}`;

function DatePicker({ initialStart, initialEnd, onChange }) {
  const [viewDate, setViewDate] = useState(
    new Date(initialStart.getFullYear(), initialStart.getMonth(), 1)
  );
  const [start, setStart] = useState(dpStartOfDay(initialStart));
  const [end, setEnd] = useState(initialEnd ? dpStartOfDay(initialEnd) : null);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const cells = useMemo(() => dpBuildGrid(year, month), [year, month]);

  const goToMonth = (delta) => setViewDate(new Date(year, month + delta, 1));

  const handleSelect = (date) => {
    let nextStart = start;
    let nextEnd = end;

    if (!start || (start && end)) {
      nextStart = date;
      nextEnd = null;
    } else if (date < start) {
      nextStart = date;
    } else {
      nextEnd = date;
    }

    setStart(nextStart);
    setEnd(nextEnd);

    if (onChange) onChange({ start: nextStart, end: nextEnd });
  };

  const today = dpStartOfDay(new Date());

  const footerText = !start
    ? "Select a start date"
    : end && !dpSameDay(start, end)
    ? `${dpFormatShort(start)} – ${dpFormatShort(end)}, ${end.getFullYear()}`
    : end
    ? dpFormatLong(start)
    : `${dpFormatShort(start)} · select end date`;

  return (
    <div className="dp" role="group" aria-label="Date picker">
      <p className="dp-eyebrow">Select Dates</p>

      <div className="dp-header">
        <button type="button" className="dp-nav" onClick={() => goToMonth(-1)} aria-label="Previous month">
          <Icon name="chevronLeft" size={18} />
        </button>

        <h2 className="dp-title" aria-live="polite">
          {DP_MONTH_NAMES[month]} {year}
        </h2>

        <button type="button" className="dp-nav" onClick={() => goToMonth(1)} aria-label="Next month">
          <Icon name="chevronRight" size={18} />
        </button>
      </div>

      <div className="dp-weekdays" aria-hidden="true">
        {DP_WEEKDAYS.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>

      <div className="dp-grid" role="grid">
        {cells.map(({ date, outside }) => {
          const isStart = dpSameDay(date, start);
          const isEnd = dpSameDay(date, end);
          const inRange = dpBetween(date, start, end);

          const classes = [
            "dp-day",
            outside && "is-outside",
            dpSameDay(date, today) && "is-today",
            inRange && "in-range",
            isStart && "range-start",
            isStart && !end && "lone",
            isEnd && "range-end",
            (isStart || isEnd) && "is-selected",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <button
              key={date.toISOString()}
              type="button"
              role="gridcell"
              className={classes}
              onClick={() => handleSelect(date)}
              aria-selected={isStart || isEnd || inRange}
              aria-label={dpFormatLong(date)}
            >
              <span className="dp-day-num">{date.getDate()}</span>
            </button>
          );
        })}
      </div>

      <p className="dp-footer">{footerText}</p>
    </div>
  );
}

/* =====================================================
   DATE RANGE FIELD (button + animated calendar popover)
   ===================================================== */
function DateRangeField({ label, from, to, onChange }) {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState(0);
  const rootRef = useRef(null);

  const toggle = () => {
    if (!open) setSession((s) => s + 1); // fresh picker each time it opens
    setOpen((o) => !o);
  };

  useEffect(() => {
    if (!open) return undefined;

    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };

    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className={`sr-field${open ? " is-open" : ""}`} ref={rootRef}>
      <span className="sr-field-label">{label}</span>

      <div className="sr-dd">
        <button
          type="button"
          className={`sr-dd-btn${open ? " open" : ""}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={`${label}: ${fmtDate(from)} to ${fmtDate(to)}`}
          onClick={toggle}
        >
          <span className="sr-dd-icon">
            <Icon name="calendar" size={15} />
          </span>

          <span className="sr-dd-value">
            {fmtDate(from)} → {fmtDate(to)}
          </span>

          <span className="sr-dd-chevron">
            <Icon name="chevronDown" size={16} />
          </span>
        </button>

        <div className={`sr-range-pop${open ? " is-open" : ""}`} aria-hidden={!open}>
          <DatePicker
            key={session}
            initialStart={parseISO(from)}
            initialEnd={parseISO(to)}
            onChange={({ start, end }) => {
              if (start && end) {
                onChange(toISO(start), toISO(end));
                setOpen(false);
              }
            }}
          />
        </div>
      </div>
    </div>
  );
}

/* =====================================================
   ANIMATED METAL DROPDOWN (used by the filters)
   ===================================================== */
function Dropdown({ label, icon, value, onChange, options, searchable = false }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef(null);
  const searchRef = useRef(null);
  const clearTimer = useRef(0);
  const menuId = useId();

  useEffect(() => {
    if (!open) return undefined;

    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };

    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      clearTimeout(clearTimer.current);
      if (!searchable) return undefined;
      const raf = requestAnimationFrame(() => searchRef.current?.focus({ preventScroll: true }));
      return () => cancelAnimationFrame(raf);
    }

    // wait for the close animation before resetting the search text
    clearTimer.current = setTimeout(() => setQuery(""), 600);
    return undefined;
  }, [open, searchable]);

  useEffect(() => () => clearTimeout(clearTimer.current), []);

  const visible = options.filter((o) =>
    o.value.toLowerCase().includes(query.trim().toLowerCase())
  );

  const choose = (v) => {
    onChange(v);
    setOpen(false);
  };

  return (
    <div className={`sr-field${open ? " is-open" : ""}`} ref={rootRef}>
      <span className="sr-field-label">{label}</span>

      <div className="sr-dd">
        <button
          type="button"
          className={`sr-dd-btn${open ? " open" : ""}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={`${label}: ${value}`}
          onClick={() => setOpen((o) => !o)}
        >
          <span className="sr-dd-icon">
            <Icon name={icon} size={15} />
          </span>

          <span className="sr-dd-value">{value}</span>

          <span className="sr-dd-chevron">
            <Icon name="chevronDown" size={16} />
          </span>
        </button>

        <div
          id={menuId}
          className={`sr-dd-menu${open ? " is-open" : ""}`}
          role="listbox"
          aria-hidden={!open}
        >
          {searchable && (
            <div className="sr-dd-search">
              <Icon name="search" size={14} />
              <input
                ref={searchRef}
                type="text"
                placeholder="Search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          )}

          {visible.length === 0 && <div className="sr-dd-empty">No results</div>}

          {visible.map((o, i) => {
            const selected = o.value === value;

            return (
              <div
                key={o.value}
                role="option"
                aria-selected={selected}
                className={`sr-dd-option${selected ? " selected" : ""}`}
                style={{ "--i": Math.min(i, 8) }}
                onClick={() => choose(o.value)}
              >
                {o.initials ? (
                  <span className="sr-dd-avatar" style={{ background: metalCss(o.tone) }}>
                    {o.initials}
                  </span>
                ) : (
                  <span className="sr-dd-dot" style={{ background: o.dot }} />
                )}

                <span className="sr-dd-text">
                  <b>{o.value}</b>
                  {o.desc && <span>{o.desc}</span>}
                </span>

                <span className="sr-dd-check">
                  <Icon name="check" size={15} />
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* =====================================================
   ANIMATION COMPONENTS
   ===================================================== */
function CountUp({ to, prefix = "", decimals = 0, duration = 1900, delay = 400 }) {
  const [val, setVal] = useState(prefersReduced() ? to : 0);

  useEffect(() => {
    if (prefersReduced()) {
      setVal(to);
      return undefined;
    }

    let raf;
    const t0 = performance.now() + delay;

    const tick = (now) => {
      const p = Math.max(0, Math.min((now - t0) / duration, 1));
      const eased = 1 - Math.pow(1 - p, 4);

      setVal(to * eased);

      if (p < 1) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(raf);
  }, [to, duration, delay]);

  return (
    <>
      {prefix}
      {val.toLocaleString("en-IN", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
    </>
  );
}

function Box({ className = "", delay = 0, children }) {
  return (
    <div className={className} style={{ "--d": `${delay}s` }}>
      {children}
    </div>
  );
}

/* =====================================================
   DONUT CHART
   ===================================================== */
function DonutChart({ channels, total }) {
  const [ready, setReady] = useState(prefersReduced());

  useEffect(() => {
    const t = setTimeout(() => setReady(true), 500);
    return () => clearTimeout(t);
  }, []);

  const C = 2 * Math.PI * 48;
  let acc = 0;

  const segments = channels.map((ch) => {
    const len = total ? (ch.tickets / total) * C : 0;
    const seg = { ...ch, len, offset: -acc };
    acc += len;
    return seg;
  });

  return (
    <div className="sr-donut-wrap">
      <div className="sr-donut-box">
        <svg className="sr-donut" viewBox="0 0 120 120">
          <defs>
            <MetalDefs prefix="dn" />
          </defs>

          <circle className="sr-donut-bg" cx="60" cy="60" r="48" />

          {segments.map(
            (s) =>
              s.len > 0 && (
                <circle
                  key={s.name}
                  className="sr-donut-seg"
                  cx="60"
                  cy="60"
                  r="48"
                  style={{
                    stroke: `url(#dn-${CHANNEL_METAL[s.color]})`,
                    strokeDasharray: ready ? `${Math.max(s.len - 6, 0.1)} ${C}` : `0 ${C}`,
                    strokeDashoffset: s.offset,
                  }}
                />
              )
          )}
        </svg>

        <div className="sr-donut-center">
          <strong>
            <CountUp to={total} />
          </strong>
          <span>tickets</span>
        </div>
      </div>

      <div className="sr-legend">
        {channels.map((ch) => (
          <div key={ch.name}>
            <i style={{ background: metalCss(CHANNEL_METAL[ch.color]) }} />
            {ch.name}
            <b>{ch.tickets}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

function AddonsDonutChart({ data = [] }) {
  const keys = ["sapphire", "amethyst", "emerald", "gold"];
  const addons = Array.isArray(data) ? data : [];
  const total = addons.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  const segments = addons.reduce((result, item, index) => {
    const amount = Number(item.amount) || 0;
    const percentage = total > 0 ? (amount / total) * 100 : 0;
    const previous = result[result.length - 1];

    return [
      ...result,
      {
        ...item,
        amount,
        percentage,
        metal: keys[index % keys.length],
        dash: (percentage / 100) * circumference,
        offset: previous ? previous.offset + previous.dash : 0,
      },
    ];
  }, []);

  return (
    <div className="sr-addon-donut-layout">
      <div className="sr-donut-box">
        <svg className="sr-donut" viewBox="0 0 120 120" role="img" aria-label="Add-on revenue breakdown">
          <defs>
            <MetalDefs prefix="ad" />
          </defs>

          <circle className="sr-donut-bg" cx="60" cy="60" r={radius} />

          {segments.map(
            (item) =>
              item.dash > 0 && (
                <circle
                  key={item.name}
                  className="sr-donut-seg"
                  cx="60"
                  cy="60"
                  r={radius}
                  style={{
                    stroke: `url(#ad-${item.metal})`,
                    strokeDasharray: `${item.dash} ${circumference - item.dash}`,
                    strokeDashoffset: -item.offset,
                    strokeLinecap: "butt",
                  }}
                />
              )
          )}
        </svg>

        <div className="sr-donut-center">
          <strong>
            <CountUp to={total} prefix="₹" />
          </strong>
          <span>Total Revenue</span>
        </div>
      </div>

      <div className="sr-addon-donut-legend">
        {segments.map((item) => (
          <div className="sr-addon-legend-item" key={item.name}>
            <span className="sr-addon-legend-dot" style={{ background: metalCss(item.metal) }} />
            <span className="sr-addon-legend-name">{item.name}</span>
            <span className="sr-addon-legend-value">
              <strong>{formatCurrency(item.amount)}</strong>
              <span>{item.percentage.toFixed(1)}%</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* =====================================================
   REVENUE BY CHANNEL BAR CHART (metal cylinders)
   ===================================================== */
function BarChart({ data }) {
  const [ready, setReady] = useState(prefersReduced());

  useEffect(() => {
    const t = setTimeout(() => setReady(true), 250);
    return () => clearTimeout(t);
  }, []);

  const max = Math.max(...data.map((d) => Number(d.value) || 0), 1);

  const barMetal = {
    Online: "ocean",
    "Offline (Paid)": "mint",
    "On Ground": "coral",
    Guestlist: "orchid",
  };

  return (
    <div className="sr-revenue-chart">
      <div className="sr-revenue-chart-legend">
        <span>
          <i />
          Total Revenue
        </span>
      </div>

      <div className="sr-revenue-bars">
        {data.map((d) => {
          const value = Number(d.value) || 0;
          const barHeight = value > 0 ? (value / max) * 100 : 0;

          return (
            <div
              className="sr-revenue-bar-item"
              key={d.name}
              title={`${d.name}: ${formatCurrency(value)}`}
            >
              <strong className="sr-revenue-value">{formatCurrency(value)}</strong>

              <div className="sr-revenue-track">
                <div
                  className="sr-revenue-fill"
                  style={{
                    height: ready ? `${barHeight}%` : "0%",
                    background: metalBarCss(barMetal[d.name] || "ocean"),
                  }}
                />
              </div>

              <span className="sr-revenue-label">{d.name}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* =====================================================
   YEARLY SALES TRENDS LINE CHART
   ===================================================== */
function YearlySalesTrendChart() {
  const [activeIndex, setActiveIndex] = useState(6);

  const width = 1000;
  const height = 360;

  const left = 78;
  const right = 35;
  const top = 40;
  const bottom = 58;

  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;

  const maxSales = 60000;
  const GOLD = METAL.gold;

  const x = (index) => left + (index / (yearlySalesData.length - 1)) * chartWidth;
  const y = (value) => top + chartHeight - (value / maxSales) * chartHeight;

  const points = yearlySalesData.map((item, index) => ({
    x: x(index),
    y: y(item.sales),
    ...item,
  }));

  const createSmoothPath = (data) => {
    if (!data.length) return "";

    let path = `M ${data[0].x} ${data[0].y}`;

    for (let i = 0; i < data.length - 1; i++) {
      const current = data[i];
      const next = data[i + 1];
      const controlX = (current.x + next.x) / 2;

      path += ` C ${controlX} ${current.y}, ${controlX} ${next.y}, ${next.x} ${next.y}`;
    }

    return path;
  };

  const linePath = createSmoothPath(points);

  const areaPath = `${linePath} L ${points[points.length - 1].x} ${top + chartHeight} L ${
    points[0].x
  } ${top + chartHeight} Z`;

  const activePoint = points[activeIndex];

  const fmt = (value) => `₹${Number(value).toLocaleString("en-IN")}`;

  const tipW = 220;
  const tipH = 150;

  const tipX = Math.min(Math.max(activePoint.x - tipW / 2, left), width - right - tipW);
  const tipY =
    activePoint.y - tipH - 30 > top ? activePoint.y - tipH - 30 : activePoint.y + 30;

  const breakdown = [
    { label: "Online", value: activePoint.online, color: METAL.ocean[1] },
    { label: "Offline", value: activePoint.offline, color: METAL.mint[1] },
    { label: "On Ground", value: activePoint.onGround, color: METAL.coral[1] },
    { label: "Guestlist", value: activePoint.guestlist, color: METAL.orchid[1] },
  ];

  return (
    <div className="sr-trend">
      <div className="sr-trend-head">
        <div>
          <h3>Yearly Sales Trends (2023)</h3>
          <p>Total Sales vs Time</p>
        </div>

        <div className="sr-trend-chip">
          <i /> Total Sales
        </div>
      </div>

      <svg
        className="sr-trend-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Yearly sales trends line chart for 2023"
      >
        <defs>
          <linearGradient id="trendArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={GOLD[1]} stopOpacity="0.4" />
            <stop offset="65%" stopColor={GOLD[2]} stopOpacity="0.12" />
            <stop offset="100%" stopColor={GOLD[2]} stopOpacity="0" />
          </linearGradient>

          <linearGradient id="trendLine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={GOLD[2]} />
            <stop offset="35%" stopColor={GOLD[1]} />
            <stop offset="70%" stopColor={GOLD[0]} />
            <stop offset="100%" stopColor={GOLD[1]} />
          </linearGradient>

          <filter id="trendGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <text x="18" y="24" style={{ fill: "var(--chart-axis)" }} fontSize="12" fontWeight="600">
          Sales
        </text>

        {[0, 10000, 20000, 30000, 40000, 50000, 60000].map((value) => {
          const position = y(value);

          return (
            <g key={value}>
              <line
                x1={left}
                y1={position}
                x2={width - right}
                y2={position}
                style={{ stroke: "var(--chart-grid)" }}
                strokeWidth="1"
                strokeDasharray="3 6"
              />

              <text
                x={left - 14}
                y={position + 4}
                style={{ fill: "var(--chart-axis)" }}
                fontSize="12"
                textAnchor="end"
              >
                {value === 0 ? "₹0" : `₹${value / 1000}k`}
              </text>
            </g>
          );
        })}

        {points.map((point) => (
          <line
            key={`grid-${point.month}`}
            x1={point.x}
            y1={top}
            x2={point.x}
            y2={top + chartHeight}
            style={{ stroke: "var(--chart-grid)" }}
            strokeWidth="1"
            strokeDasharray="3 7"
            opacity="0.45"
          />
        ))}

        <path d={areaPath} fill="url(#trendArea)" />

        <path
          d={linePath}
          fill="none"
          stroke="url(#trendLine)"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="url(#trendGlow)"
        />

        <line
          x1={activePoint.x}
          y1={activePoint.y}
          x2={activePoint.x}
          y2={top + chartHeight}
          stroke={GOLD[1]}
          strokeWidth="1.2"
          strokeDasharray="4 5"
          opacity="0.8"
        />

        {points.map((point, index) => (
          <g
            key={point.month}
            onMouseEnter={() => setActiveIndex(index)}
            onFocus={() => setActiveIndex(index)}
            onClick={() => setActiveIndex(index)}
            tabIndex={0}
            role="button"
            aria-label={`${point.month}: ${fmt(point.sales)}`}
            style={{ cursor: "pointer", outline: "none" }}
          >
            <circle cx={point.x} cy={point.y} r="16" fill="transparent" />

            {index === activeIndex ? (
              <>
                <circle cx={point.x} cy={point.y} r="14" fill={GOLD[1]} opacity="0.18" />
                <circle cx={point.x} cy={point.y} r="7" style={{ fill: "var(--chart-dot)" }} />
                <circle cx={point.x} cy={point.y} r="3.5" fill={GOLD[1]} />
              </>
            ) : (
              <circle
                cx={point.x}
                cy={point.y}
                r="4.5"
                style={{ fill: "var(--chart-dot-bg)" }}
                stroke={GOLD[1]}
                strokeWidth="2"
              />
            )}
          </g>
        ))}

        {points.map((point, index) => (
          <text
            key={`month-${point.month}`}
            x={point.x}
            y={top + chartHeight + 30}
            style={{ fill: index === activeIndex ? "var(--text)" : "var(--chart-axis)" }}
            fontSize="12"
            fontWeight={index === activeIndex ? "700" : "500"}
            textAnchor="middle"
          >
            {point.month}
          </text>
        ))}

        {/* FLOATING TOOLTIP */}
        <g transform={`translate(${tipX}, ${tipY})`} style={{ pointerEvents: "none" }}>
          <rect
            width={tipW}
            height={tipH}
            rx="12"
            style={{ fill: "var(--tip-bg)", stroke: "var(--tip-line)" }}
            strokeWidth="1"
          />

          <text
            x="15"
            y="24"
            fill={GOLD[0]}
            fontSize="11"
            fontWeight="700"
            letterSpacing="1"
          >
            {activePoint.month.toUpperCase()} 2023
          </text>

          <text x="15" y="49" style={{ fill: "var(--tip-text)" }} fontSize="13" fontWeight="600">
            Total Sales: {fmt(activePoint.sales)}
          </text>

          <line x1="15" y1="62" x2={tipW - 15} y2="62" style={{ stroke: "var(--tip-line)" }} />

          {breakdown.map((item, index) => (
            <g key={item.label} transform={`translate(0, ${81 + index * 17})`}>
              <circle cx="19" cy="0" r="3.5" fill={item.color} />

              <text x="29" y="4" style={{ fill: "var(--tip-muted)" }} fontSize="10.5">
                {item.label}
              </text>

              <text
                x={tipW - 15}
                y="4"
                style={{ fill: "var(--tip-text)" }}
                fontSize="10.5"
                fontWeight="600"
                textAnchor="end"
              >
                {fmt(item.value)}
              </text>
            </g>
          ))}
        </g>
      </svg>

      <div className="sr-trend-foot">
        <span>Hover over any month to view sales details</span>
        <b>
          Selected: {activePoint.month} · {fmt(activePoint.sales)}
        </b>
      </div>
    </div>
  );
}

/* =====================================================
   LAYOUT COMPONENTS
   ===================================================== */
function Section({ title, subtitle, children }) {
  return (
    <section className="sr-section">
      <div className="sr-section-heading">
        <h3>{title}</h3>
        {subtitle && <p>{subtitle}</p>}
      </div>

      <div className="sr-section-content">{children}</div>
    </section>
  );
}

/* =====================================================
   CHANNEL OVERVIEW
   A prominent section header with a clear Show / Hide
   toggle button beside it. Visible by default; the panel
   folds and unfolds with an animation.
   ===================================================== */
function ChannelOverview({ title = "Channel Overview", defaultOpen = true, children }) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();

  return (
    <section className={`sr-channel${open ? " is-open" : ""}`}>
      <div className="sr-channel-head">
        <div className="sr-channel-title">
          <span className="sr-channel-icon">
            <Icon name="layers" size={24} />
          </span>

          <div>
            <h3>{title}</h3>
            <p>Tickets and revenue split across every sales channel.</p>
          </div>
        </div>

        <div className="sr-channel-controls">
          <span className="sr-channel-state">{open ? "Channel data visible" : "Channel data hidden"}</span>

          <button
            type="button"
            className={`sr-channel-toggle${open ? "" : " is-hidden"}`}
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((o) => !o)}
          >
            <span className="sr-ico-swap">
              <Icon name={open ? "eyeOff" : "eye"} size={18} />
            </span>

            {open ? "Hide channel data" : "Show channel data"}
          </button>
        </div>
      </div>

      <div id={panelId} className="sr-channel-panel" aria-hidden={!open}>
        <div className="sr-channel-inner">
          <div className="sr-channel-body">{children}</div>
        </div>
      </div>
    </section>
  );
}

function StatCard({ icon, title, value, subtitle, hero = false, className = "", delay = 0 }) {
  return (
    <Box
      className={`sr-stat-card${hero ? " sr-hero" : ""}${className ? ` ${className}` : ""}`}
      delay={delay}
    >
      <span>
        {icon && <b className="sr-icon">{icon}</b>}
        {title}
      </span>

      <h2>{value}</h2>

      {subtitle && <p>{subtitle}</p>}
    </Box>
  );
}

/* =====================================================
   TICKETS SOLD CARD
   ===================================================== */
function TicketSoldCard({ sold, capacity, delay = 0 }) {
  const safeSold = Math.max(0, Number(sold) || 0);
  const safeCapacity = Math.max(0, Number(capacity) || 0);

  const percentage = safeCapacity > 0 ? Math.min(100, (safeSold / safeCapacity) * 100) : 0;

  return (
    <Box
      className="sr-stat-card sr-ticket-vessel sr-gradient-card sr-gradient-violet"
      delay={delay}
    >
      <span className="sr-ticket-header">
        <b className="sr-icon">🎟️</b>
        TICKETS SOLD
      </span>

      <div className="sr-ticket-main">
        <div className="sr-ticket-quantity">
          <strong>{safeSold.toLocaleString("en-IN")}</strong>
          <span>
            of <b>{safeCapacity.toLocaleString("en-IN")}</b>
          </span>
        </div>

        <div
          className="sr-ticket-progress"
          style={{ "--ticket-fill": `${percentage}%` }}
          role="img"
          aria-label={`${percentage.toFixed(1)}% of ticket capacity filled`}
        >
          <span>{Math.round(percentage)}%</span>
        </div>
      </div>

      <p className="sr-ticket-caption">{percentage.toFixed(1)}% filled</p>
    </Box>
  );
}

/* =====================================================
   MAIN PAGE
   Card colour map (every card has its own colour):
   Tickets Sold ........ violet      Total Revenue ....... blue
   Table Revenue ....... orange      Commission .......... teal
   Total Bookings ...... rose        Guests .............. cyan
   Revenue Collected ... lime        Min. Spend Total .... fuchsia
   Guestlist ........... sunset
   Tickets By Channel .. aqua tint   Revenue By Channel .. coral tint
   Add-Ons Revenue ..... violet tint
   ===================================================== */
export default function SalesReportForm({ club = "Thalaasa", theme = "auto" }) {
  const rootRef = useRef(null);
  const dark = useDarkMode(theme, rootRef);

  const [selectedClub, setSelectedClub] = useState(club);
  const [eventType, setEventType] = useState(DEFAULTS.eventType);
  const [event, setEvent] = useState(DEFAULTS.event);
  const [channel, setChannel] = useState(DEFAULTS.channel);
  const [employee, setEmployee] = useState(DEFAULTS.employee);

  const [fromDate, setFromDate] = useState(DEFAULTS.fromDate);
  const [toDate, setToDate] = useState(DEFAULTS.toDate);

  const [loaded, setLoaded] = useState(false);

  const ev = salesData.events[0];

  const totalTickets = salesData.channels.reduce((sum, c) => sum + c.tickets, 0);

  const guestlist = salesData.channels.find((c) => c.name === "Guestlist");

  const topCategory = [...salesData.categories].sort((a, b) => b.sold - a.sold)[0];

  const appliedCount = [
    selectedClub !== club,
    eventType !== DEFAULTS.eventType,
    event !== DEFAULTS.event,
    channel !== DEFAULTS.channel,
    employee !== DEFAULTS.employee,
    fromDate !== DEFAULTS.fromDate || toDate !== DEFAULTS.toDate,
  ].filter(Boolean).length;

  const applyPreset = (key) => {
    const [from, to] = getPreset(key);
    setFromDate(from);
    setToDate(to);
  };

  const applyRange = (from, to) => {
    setFromDate(from);
    setToDate(to);
  };

  const resetFilters = () => {
    setSelectedClub(club);
    setEventType(DEFAULTS.eventType);
    setEvent(DEFAULTS.event);
    setChannel(DEFAULTS.channel);
    setEmployee(DEFAULTS.employee);
    setFromDate(DEFAULTS.fromDate);
    setToDate(DEFAULTS.toDate);
  };

  const tickerItems = [
    { icon: "🔥", text: `${ev.name} · ${salesData.ticketsSold} tickets sold` },
    { icon: "💰", text: `${formatCurrency(salesData.totalRevenue)} online revenue` },
    {
      icon: "🍾",
      text: `${salesData.bookings} table bookings · ${formatCurrency(salesData.tableRevenue)}`,
    },
    { icon: "🎉", text: `${guestlist ? guestlist.tickets : 0} guestlist entries` },
    { icon: "⚡", text: `${topCategory.name} is the top-selling category` },
  ];

  const channelRevenueData = salesData.channels
    .filter((item) => item.name !== "Guestlist")
    .map((item) => ({ name: item.name, value: item.amount }));

  return (
    <div ref={rootRef} className={`sales-report-page${dark ? " sr-dark" : ""}`}>
      {/* HEADING */}
      <header className="sr-header">
        <div className="sr-title-block">
          <span className="sr-title-icon">
            <Icon name="chart" size={22} />
          </span>

          <div>
            <h2>
              Sales <em>Report</em>
            </h2>

            <div className="sr-title-bar" />

            <div className="sr-subtitle">
              <span className="sr-event-pill">
                <Icon name="calendarEvent" size={14} />
                {event}
              </span>

              <span className="sr-sep" />

              <span>
                {fmtDate(fromDate)} to {fmtDate(toDate)}
              </span>

              <span className="sr-sep" />

              <b>{selectedClub}</b>
            </div>
          </div>
        </div>

        <div className="sr-header-right">
          <div className="sr-live">
            <i /> Live data
          </div>

          <div className="sr-breadcrumb">
            <Icon name="home" size={14} />
            <span>Sales Analysis</span>
            <Icon name="chevronRight" size={13} />
            <span className="sr-current">Sales Report</span>
          </div>
        </div>
      </header>

      {/* FILTERS */}
      <div className="sr-filter-card">
        <div className="sr-filter-top">
          <h3>Filters</h3>

          <span className="sr-applied">
            {appliedCount === 0 ? "No filters applied" : `${appliedCount} applied`}
          </span>
        </div>

        <div className="sr-filter-grid">
          <Dropdown
            label="Club (admin)"
            icon="store"
            value={selectedClub}
            onChange={setSelectedClub}
            options={CLUB_OPTIONS}
          />

          <DateRangeField label="Date range" from={fromDate} to={toDate} onChange={applyRange} />

          <Dropdown
            label="Event type"
            icon="grid"
            value={eventType}
            onChange={setEventType}
            options={EVENT_TYPE_OPTIONS}
          />

          <Dropdown
            label="Event"
            icon="calendarEvent"
            value={event}
            onChange={setEvent}
            options={EVENT_OPTIONS}
            searchable
          />

          <Dropdown
            label="Sale channel"
            icon="route"
            value={channel}
            onChange={setChannel}
            options={CHANNEL_OPTIONS}
          />

          <Dropdown
            label="Sold by (employee)"
            icon="user"
            value={employee}
            onChange={setEmployee}
            options={EMPLOYEE_OPTIONS}
            searchable
          />
        </div>

        <div className="sr-presets">
          <button type="button" onClick={() => applyPreset("today")}>
            Today
          </button>

          <button type="button" onClick={() => applyPreset("last7")}>
            Last 7 days
          </button>

          <button type="button" onClick={() => applyPreset("thisMonth")}>
            This month
          </button>

          <button type="button" onClick={() => applyPreset("lastMonth")}>
            Last month
          </button>
        </div>

        <p className="sr-filter-note">
          Filters events by start date and matches the sales report. Employee filter applies to
          offline ticket sales and table bookings (referred via Emp Ref).
        </p>

        <div className="sr-filter-actions">
          <button type="button" className="sr-reset" onClick={resetFilters}>
            Reset filters
          </button>

          <button className="sr-load-button" onClick={() => setLoaded(true)} type="button">
            Load report
            <Icon name="arrowRight" size={16} />
          </button>
        </div>
      </div>

      {loaded && (
        <div className="sr-dashboard">
          {/* TICKER */}
          <div className="sr-ticker">
            <div className="sr-ticker-track">
              {[...tickerItems, ...tickerItems].map((item, i) => (
                <span key={i}>
                  <b>{item.icon}</b>
                  {item.text}
                </span>
              ))}
            </div>
          </div>

          {/* SUMMARY CARDS */}
          <div className="sr-summary-grid">
            <TicketSoldCard sold={ev.sold} capacity={ev.capacity} delay={0.1} />

            <StatCard
              hero
              className="sr-gradient-card sr-gradient-blue"
              icon="💰"
              title="Total Revenue"
              value={<CountUp to={salesData.totalRevenue} prefix="₹" />}
              subtitle="All channels"
              delay={0.2}
            />

            <StatCard
              className="sr-gradient-card sr-gradient-orange"
              icon="🍾"
              title="Table Revenue"
              value={<CountUp to={salesData.tableRevenue} prefix="₹" />}
              subtitle={`${salesData.bookings} bookings · ${salesData.guests} guests`}
              delay={0.3}
            />

            <StatCard
              className="sr-gradient-card sr-gradient-teal"
              icon="📈"
              title="Rizztixx Commission (2%)"
              value={<CountUp to={ev.commission} prefix="₹" decimals={2} />}
              subtitle={`CGST ${formatFixedCurrency(ev.cgst)} · SGST ${formatFixedCurrency(ev.sgst)}`}
              delay={0.4}
            />
          </div>

          {/* CHANNEL OVERVIEW — prominent header with Show / Hide toggle */}
          <ChannelOverview title="Channel Overview">
            <div className="sr-chart-grid">
              <Box className="sr-chart-card sr-card-aqua" delay={0.1}>
                <span className="sr-card-label">Tickets By Channel</span>

                <DonutChart channels={salesData.channels} total={totalTickets} />
              </Box>

              <Box className="sr-chart-card sr-card-coral" delay={0.2}>
                <span className="sr-card-label">Revenue By Channel (₹)</span>

                <BarChart data={channelRevenueData} />
              </Box>
            </div>
          </ChannelOverview>

          {/* YEARLY SALES TREND GRAPH */}
          <Section
            title="Yearly Sales Trends"
            subtitle="Monthly revenue performance and sales channel breakdown."
          >
            <YearlySalesTrendChart />
          </Section>

          {/* TABLE BOOKINGS */}
          <Section title="Table Bookings">
            <div className="sr-section-top">
              <button className="sr-outline-button" type="button">
                ♧ Share Table Sheet
              </button>
            </div>

            <div className="sr-booking-grid">
              <StatCard
                className="sr-gradient-card sr-gradient-rose"
                icon="📅"
                title="Total Bookings"
                value={<CountUp to={salesData.bookings} />}
                subtitle={`${salesData.guests} guests`}
                delay={0.1}
              />

              <StatCard
                className="sr-gradient-card sr-gradient-cyan"
                icon="👥"
                title="Guests"
                value={<CountUp to={salesData.guests} />}
                delay={0.2}
              />

              <StatCard
                className="sr-gradient-card sr-gradient-lime"
                icon="💵"
                title="Revenue Collected"
                value={<CountUp to={salesData.tableRevenue} prefix="₹" />}
                delay={0.3}
              />

              <StatCard
                className="sr-gradient-card sr-gradient-fuchsia"
                icon="🍸"
                title="Min. Spend Total"
                value={<CountUp to={salesData.minSpend} prefix="₹" />}
                delay={0.4}
              />
            </div>
          </Section>

          {/* ADDONS */}
          <Section title="Add-Ons & Preorder (Booking Snapshots)">
            <div className="sr-addon-overview-grid">
              <Box className="sr-chart-card sr-card-violet" delay={0.1}>
                <span className="sr-card-label">Add-Ons Revenue (₹)</span>
                <AddonsDonutChart data={salesData.addons} />
              </Box>

              <StatCard
                className="sr-gradient-card sr-gradient-sunset"
                icon="🎟️"
                title="Guestlist"
                value={<CountUp to={guestlist ? guestlist.amount : 0} prefix="₹" />}
                subtitle={`${guestlist ? guestlist.tickets : 0} tickets · Complimentary`}
                delay={0.2}
              />
            </div>
          </Section>

          {/* SALES BY EVENT */}
          <Section
            title="Sales By Event"
            subtitle="Ticket Sales For The Selected Event. Table Bookings Are Shown In The Section Below."
          >
            <div className="sr-table-wrapper">
              <table className="sr-table">
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>When</th>
                    <th>Ticket Orders</th>
                    <th>Tickets Sold</th>
                    <th>Online Revenue</th>
                    <th>Rizztixx Commission (2%)</th>
                    <th>Cgst (9%)</th>
                    <th>Sgst (9%)</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {salesData.events.map((item) => (
                    <tr key={item.name}>
                      <td>{item.name}</td>
                      <td>{item.date}</td>
                      <td>{item.orders}</td>

                      <td>
                        <strong>{item.sold}</strong>
                        <span className="sr-capacity">/ {item.capacity}</span>

                        <div className="sr-progress">
                          <div
                            style={{
                              width: `${
                                item.capacity > 0
                                  ? Math.min(100, (item.sold / item.capacity) * 100)
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                      </td>

                      <td>{formatFixedCurrency(item.revenue)}</td>
                      <td>{formatFixedCurrency(item.commission)} ⓘ</td>
                      <td>{formatFixedCurrency(item.cgst)}</td>
                      <td>{formatFixedCurrency(item.sgst)}</td>

                      <td>
                        <span className="sr-status">{item.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          {/* CATEGORY BREAKDOWN */}
          <Section
            title="Category Breakdown"
            subtitle={`Ticket Types For ${event}. Includes All Tiers On The Event, Even With Zero Sales.`}
          >
            <div className="sr-table-wrapper">
              <table className="sr-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Tickets Sold</th>
                    <th>Online Revenue</th>
                    <th>Price</th>
                    <th>Online Tickets</th>
                    <th>Offline Tickets</th>
                    <th>Guestlist</th>
                  </tr>
                </thead>

                <tbody>
                  {salesData.categories.map((item) => (
                    <tr key={item.name}>
                      <td>{item.name}</td>

                      <td>
                        <strong>{item.sold}</strong>
                        <span className="sr-capacity">/ {item.capacity}</span>

                        <div className="sr-progress">
                          <div
                            style={{
                              width: `${
                                item.capacity > 0
                                  ? Math.min(100, (item.sold / item.capacity) * 100)
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                      </td>

                      <td>{formatFixedCurrency(item.revenue)}</td>
                      <td>{formatCurrency(item.price)}</td>
                      <td>{item.online}</td>
                      <td>{item.offline}</td>
                      <td>{item.guestlist || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          {/* TABLE BOOKING DETAILS */}
          <Section title="Table Booking Details">
            <div className="sr-table-wrapper">
              <table className="sr-table">
                <thead>
                  <tr>
                    <th>Bookings</th>
                    <th>Guests</th>
                    <th>Table Revenue</th>
                    <th>Min. Spend</th>
                    <th>Rizztixx Commission</th>
                    <th>Cgst (9%)</th>
                    <th>Sgst (9%)</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  <tr>
                    <td>{salesData.bookings}</td>
                    <td>{salesData.guests}</td>
                    <td>{formatFixedCurrency(salesData.tableRevenue)}</td>
                    <td>{formatFixedCurrency(salesData.minSpend)}</td>
                    <td>₹7,741.39 ⓘ</td>
                    <td>₹590.44</td>
                    <td>₹590.45</td>

                    <td>
                      <button className="sr-view-button" type="button">
                        View Table Bookings
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Section>

          {/* STAFF REFERENCE */}
          <Section
            title="Table Bookings By Staff Reference"
            subtitle="Referred Table Bookings Only — Separate From Offline Ticket Sales Below."
          >
            <div className="sr-table-wrapper">
              <table className="sr-table">
                <thead>
                  <tr>
                    <th>Staff</th>
                    <th>Emp Ref</th>
                    <th>Bookings</th>
                    <th>Guests</th>
                    <th>Total Revenue</th>
                    <th>Min. Spend</th>
                  </tr>
                </thead>

                <tbody>
                  {salesData.staff.map((item) => (
                    <tr key={item.reference}>
                      <td>{item.name}</td>
                      <td>{item.reference}</td>
                      <td>{item.bookings}</td>
                      <td>{item.guests}</td>
                      <td>{formatFixedCurrency(item.revenue)}</td>
                      <td>{formatFixedCurrency(item.minSpend)}</td>
                    </tr>
                  ))}

                  <tr className="sr-total-row">
                    <td>Total</td>
                    <td>—</td>
                    <td>2</td>
                    <td>14</td>
                    <td>{formatFixedCurrency(140000)}</td>
                    <td>{formatFixedCurrency(140000)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="sr-footer-note">
              Only Bookings Where The Guest Entered A Staff Reference.
            </p>
          </Section>
        </div>
      )}
    </div>
  );
}
