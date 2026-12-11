import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import useAnchoredPopover from "../useAnchoredPopover";
import { formatCurrency, formatNumber, getLocale, useLocaleChange } from "../locale";
import "./SalesReportForm.css";

/* =====================================================
   HELPERS
   ===================================================== */
const inr = (n, d = 0) =>
  formatCurrency(n, {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

const fmtDate = (d) => {
  if (!d) return "";
  const [year, month, day] = d.split("-").map(Number);
  return new Intl.DateTimeFormat(getLocale(), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
};

const REPORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const formatReportDate = (value) => {
  const match = /^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/.exec(value);
  if (!match) return value;
  const month = REPORT_MONTHS.indexOf(match[2]);
  if (month < 0) return value;
  return new Intl.DateTimeFormat(getLocale(), {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(Number(match[3]), month, Number(match[1])));
};

const formatPercent = (value) =>
  new Intl.NumberFormat(getLocale(), {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(value);

const formatTrendMonth = (month) => {
  const index = REPORT_MONTHS.indexOf(month);
  if (index < 0) return month;
  return new Intl.DateTimeFormat(getLocale(), { month: "short" })
    .format(new Date(2026, index, 1));
};

const formatTrendDate = (month) => {
  const index = REPORT_MONTHS.indexOf(month);
  if (index < 0) return month;
  return new Intl.DateTimeFormat(getLocale(), {
    month: "short",
    year: "numeric",
  }).format(new Date(2026, index, 1));
};

const toISO = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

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

const DATE_DEFAULTS = { from: "2026-11-15", to: "2026-11-19" };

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
  cal: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 11h18" />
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
  chev: <path d="M6 9l6 6 6-6" />,
  check: <path d="M5 12l5 5L20 7" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18" />
    </>
  ),
  wallet: (
    <>
      <path d="M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
      <path d="M3 7l12-3v3" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0113 0" />
    </>
  ),
  glass: (
    <>
      <path d="M5 4h14l-7 9z" />
      <path d="M12 13v7M8 20h8" />
    </>
  ),
  coin: (
    <>
      <ellipse cx="12" cy="6" rx="7" ry="3" />
      <path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" />
    </>
  ),
  left: <path d="M15 5l-7 7 7 7" />,
  right: <path d="M9 6l6 6-6 6" />,
  bell: (
    <>
      <path d="M6 8a6 6 0 1112 0c0 7 3 8 3 8H3s3-1 3-8z" />
      <path d="M10 20a2 2 0 004 0" />
    </>
  ),
  moon: <path d="M21 13A9 9 0 1111 3a7 7 0 0010 10z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.3-4.3" />
    </>
  ),
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  logout: (
    <>
      <path d="M9 4H6a2 2 0 00-2 2v12a2 2 0 002 2h3" />
      <path d="M16 8l4 4-4 4M20 12H9" />
    </>
  ),
};

function Icon({ name, size = 18, sw = 1.8 }) {
  return (
    <svg
      className="rz-ico"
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

function RzPopoverScope({ dark, children }) {
  return (
    <div
      className={`rz-page rz-popover-scope${dark ? " rz-dark" : ""}`}
      style={{ display: "contents" }}
    >
      {children}
    </div>
  );
}

/* =====================================================
   DATA
   ===================================================== */
const CHANNELS = [
  { n: "Online", sub: "Website and app", t: 16, a: 14000, c: "var(--rz-h1)", ico: "globe" },
  { n: "Offline (Paid)", sub: "Counter payments", t: 0, a: 17000, c: "var(--rz-h2)", ico: "wallet" },
  { n: "On Ground", sub: "Sold at venue", t: 8, a: 10000, c: "var(--rz-h3)", ico: "pin" },
  { n: "Guestlist", sub: "Complimentary", t: 5, a: 0, c: "var(--rz-h4)", ico: "star" },
];

const MINIS = [
  { v: 3, l: "Bookings", sCount: 24, c: "var(--rz-h1)", ico: "cal" },
  { v: 24, l: "Guests", s: "All tables", c: "var(--rz-h2)", ico: "users" },
  { v: 340000, currency: true, l: "Collected", s: "Table sales", c: "var(--rz-h3)", ico: "coin" },
  { v: 340000, currency: true, l: "Min. spend", s: "Committed", c: "var(--rz-h4)", ico: "glass" },
];

const ADDONS = [
  { n: "Ticket Add-On", v: 10, c: "var(--rz-h1)" },
  { n: "Table Add-On", v: 20, c: "var(--rz-h2)" },
  { n: "Preorder", v: 30, c: "var(--rz-h3)" },
  { n: "Preorder Extra (Online)", v: 40, c: "var(--rz-h4)" },
];

/* Category cards. Regular, Female and Stag use SAMPLE numbers:
   replace them with your API data. */
const CATS = [
  { n: "GA", s: 6, rev: 0, p: 0, on: 6, off: 10, g: 0 },
  { n: "VVIP", s: 17, rev: 6000, p: 1000, on: 6, off: 20, g: 5 },
  { n: "Couple Entry", s: 6, rev: 8000, p: 2000, on: 4, off: 15, g: 0 },
  { n: "Regular", s: 24, rev: 12000, p: 500, on: 16, off: 8, g: 0 },
  { n: "Female", s: 12, rev: 3600, p: 300, on: 8, off: 4, g: 2 },
  { n: "Stag", s: 9, rev: 13500, p: 1500, on: 5, off: 4, g: 0 },
];

const CAT_CAPACITY = 100;

const TREND = [
  { m: "Jan", s: 18000, o: 12000, f: 3000, g: 2000, l: 1000 },
  { m: "Feb", s: 24000, o: 16000, f: 4000, g: 3000, l: 1000 },
  { m: "Mar", s: 21000, o: 13000, f: 4000, g: 3000, l: 1000 },
  { m: "Apr", s: 32000, o: 22000, f: 4000, g: 4000, l: 2000 },
  { m: "May", s: 39000, o: 27000, f: 5000, g: 5000, l: 2000 },
  { m: "Jun", s: 46000, o: 32000, f: 6000, g: 6000, l: 2000 },
  { m: "Jul", s: 54890, o: 38000, f: 7000, g: 7500, l: 2390 },
  { m: "Aug", s: 42000, o: 29000, f: 5000, g: 6000, l: 2000 },
  { m: "Sep", s: 48000, o: 33000, f: 6000, g: 7000, l: 2000 },
  { m: "Oct", s: 36000, o: 24000, f: 5000, g: 5000, l: 2000 },
  { m: "Nov", s: 51000, o: 35000, f: 7000, g: 7000, l: 2000 },
  { m: "Dec", s: 57000, o: 39000, f: 8000, g: 8000, l: 2000 },
];

const REVS = { "5 days": 14000, "7 days": 21500, "30 days": 86200 };

/* Sample rows for the "Table Booking Details" popup.
   Pass your own array through the `tableBookings` prop. */
const TABLE_BOOKINGS = [
  {
    ref: "XNW7JZK", party: 1, deposit: 50000, minSpend: 50000, date: "05 Dec 2026",
    table: "DANCE FLOOR AREA · H10", channel: "online", status: "CONFIRMED",
    guest: { name: "Prerana", phone: "+91*******9732", email: "*********12@gmail.com" },
    category: "", memberId: "", photo: "", referredBy: "",
  },
  {
    ref: "10K93J3", party: 4, deposit: 0, minSpend: 30000, date: "05 Dec 2026",
    table: "DANCE FLOOR AREA · H7, DANCE FLOOR AREA · H6", channel: "offline", status: "CONFIRMED",
    guest: { name: "Rohit", phone: "+91*******2734", email: "******************09@gmail.com" },
    category: "", memberId: "", photo: "", referredBy: "",
  },
  {
    ref: "P201FLV", party: 4, deposit: 0, minSpend: 40000, date: "05 Dec 2026",
    table: "CUBANA SECTION · D21, CUBANA SECTION · D20", channel: "offline", status: "CONFIRMED",
    guest: { name: "Rohit Jorvekar", phone: "+91*******1749", email: "********or@gmail.com" },
    category: "", memberId: "", photo: "", referredBy: "",
  },
  {
    ref: "JHXW5JT", party: 4, deposit: 0, minSpend: 1000, date: "05 Dec 2026",
    table: "CUBANA SECTION · D8, CUBANA SECTION · D7", channel: "offline", status: "CONFIRMED",
    guest: { name: "Rohit Jorvekar", phone: "+91*******1749", email: "********or@gmail.com" },
    category: "", memberId: "", photo: "", referredBy: "THEM1594",
  },
  {
    ref: "4BEEAP2", party: 4, deposit: 0, minSpend: 50000, date: "05 Dec 2026",
    table: "SUNSET SECTION · c2, SUNSET SECTION · c1", channel: "offline", status: "CONFIRMED",
    guest: { name: "Rohit Jorvekar", phone: "+91*******1749", email: "********or@gmail.com" },
    category: "", memberId: "", photo: "", referredBy: "",
  },
  {
    ref: "TMTE2FG", party: 4, deposit: 0, minSpend: 30000, date: "05 Dec 2026",
    table: "CUBANA SECTION · D2, CUBANA SECTION · D1", channel: "offline", status: "CONFIRMED",
    guest: { name: "Rohit Jorvekar", phone: "+91*******1749", email: "********or@gmail.com" },
    category: "", memberId: "", photo: "", referredBy: "",
  },
  {
    ref: "T727JDW", party: 4, deposit: 0, minSpend: 30000, date: "05 Dec 2026",
    table: "DANCE FLOOR AREA · H5, DANCE FLOOR AREA · H4", channel: "offline", status: "CONFIRMED",
    guest: { name: "Rohit Jorvekar", phone: "+91*******1749", email: "********or@gmail.com" },
    category: "", memberId: "", photo: "", referredBy: "THEM1594",
  },
];

const FILTERS = [
  {
    key: "club", label: "Club (admin)", icon: "store", value: "Thalaasa",
    options: [
      { v: "All Partners", d: "Every club", ini: "AP" },
      { v: "Thalaasa", d: "12 events", ini: "TH" },
      { v: "Goa Club", d: "8 events", ini: "GC" },
      { v: "Rizztixx", d: "5 events", ini: "RZ" },
    ],
  },
  {
    key: "type", label: "Event type", icon: "grid", value: "All Types",
    options: [
      { v: "All Types", d: "Everything", ini: "AL" },
      { v: "Ongoing", d: "Happening now", ini: "ON" },
      { v: "Upcoming", d: "Not started", ini: "UP" },
      { v: "Past", d: "Already ended", ini: "PS" },
    ],
  },
  {
    key: "event", label: "Event", icon: "cal", value: "GOA SUNSPLASH",
    options: [
      { v: "GOA SUNSPLASH", d: "Ended · 17 Nov", ini: "GS" },
      { v: "Starly", d: "Upcoming", ini: "ST" },
      { v: "After Dark", d: "Ongoing", ini: "AD" },
    ],
  },
  {
    key: "channel", label: "Sale channel", icon: "route", value: "All Channels",
    options: [
      { v: "All Channels", d: "Every source", ini: "AC" },
      { v: "Online", d: "Website and app", ini: "OL" },
      { v: "Offline", d: "Paid at counter", ini: "OF" },
      { v: "On Ground", d: "Sold at venue", ini: "OG" },
      { v: "Guestlist", d: "Complimentary", ini: "GL" },
    ],
  },
  {
    key: "emp", label: "Sold by (employee)", icon: "user", value: "All Employees",
    options: [
      { v: "All Employees", d: "Everyone", ini: "AE" },
      { v: "System Admin", d: "Admin", ini: "SA" },
      { v: "Thalaasa Employee", d: "THEM1594", ini: "TE" },
      { v: "Box Office", d: "Counter sales", ini: "BO" },
    ],
  },
];

const DEFAULTS = FILTERS.reduce((acc, f) => ({ ...acc, [f.key]: f.value }), {});

/* =====================================================
   DARK MODE
   ===================================================== */
function useSystemDark() {
  const get = () =>
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  const [dark, setDark] = useState(get);

  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => setDark(mq.matches);
    mq.addEventListener ? mq.addEventListener("change", on) : mq.addListener(on);
    return () =>
      mq.removeEventListener ? mq.removeEventListener("change", on) : mq.removeListener(on);
  }, []);

  return dark;
}

/* groups grid children without adding a wrapper element */
const FilterSlot = ({ children }) => <>{children}</>;

/* =====================================================
   ANIMATED DROPDOWN
   ===================================================== */
function Dropdown({ label, icon, value, options, onChange, dark }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const popRef = useRef(null);
  const close = useCallback(() => setOpen(false), [setOpen]);
  const popoverStyle = useAnchoredPopover(open, close, ref, popRef);

  return (
    <div
      className={`rz-dd${open ? " open" : ""}`}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
    >
      <span className="rz-dd-label">{label}</span>

      <button
        ref={ref}
        type="button"
        className="rz-dd-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="rz-dd-ico">
          <Icon name={icon} size={16} />
        </span>
        <span className="rz-dd-val">{value}</span>
        <span className="rz-dd-chev">
          <Icon name="chev" size={16} sw={2.2} />
        </span>
      </button>

      {createPortal(
        <RzPopoverScope dark={dark}>
          <div
            className={`rz-dd-panel${open ? " is-open" : ""}`}
            ref={popRef}
            role="listbox"
            style={open ? popoverStyle : undefined}
          >
            {options.map((o, i) => {
              const sel = o.v === value;
              return (
                <div
                  key={o.v}
                  className={`rz-dd-opt${sel ? " sel" : ""}`}
                  role="option"
                  aria-selected={sel}
                  style={{ "--i": i }}
                  onClick={() => {
                    onChange(o.v);
                    setOpen(false);
                  }}
                >
                  <span className="rz-dd-av">{o.ini}</span>
                  <span className="rz-dd-txt">
                    <b>{o.v}</b>
                    <span>{o.d}</span>
                  </span>
                  <span className="rz-dd-tick">
                    <Icon name="check" size={15} sw={2.6} />
                  </span>
                </div>
              );
            })}
          </div>
        </RzPopoverScope>,
        document.body
      )}
    </div>
  );
}

/* =====================================================
   DATE PICKER (calendar card)
   Click once → start date, click again → end date.
   ===================================================== */
const DP_WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const dpStartOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

const dpSameDay = (a, b) =>
  !!a &&
  !!b &&
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const dpBetween = (d, a, b) => !!a && !!b && d > a && d < b;

/* fixed 6-week grid (Monday first) so the card height never jumps */
const dpBuildGrid = (year, month) => {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;

  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(year, month, 1 - offset + i);
    return { date, outside: date.getMonth() !== month };
  });
};

const dpFormatLong = (d) =>
  new Intl.DateTimeFormat(getLocale(), {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(d);

const dpFormatShort = (d) =>
  new Intl.DateTimeFormat(getLocale(), {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(d);

function DatePicker({ initialStart, initialEnd, onChange }) {
  const { t } = useTranslation();
  const [viewDate, setViewDate] = useState(
    new Date(initialStart.getFullYear(), initialStart.getMonth(), 1)
  );
  const [start, setStart] = useState(dpStartOfDay(initialStart));
  const [end, setEnd] = useState(initialEnd ? dpStartOfDay(initialEnd) : null);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const cells = useMemo(() => dpBuildGrid(year, month), [year, month]);
  const today = dpStartOfDay(new Date());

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

  const footerText = !start
    ? t("Select a start date")
    : end && !dpSameDay(start, end)
    ? `${dpFormatShort(start)} – ${dpFormatShort(end)}, ${end.getFullYear()}`
    : end
    ? dpFormatLong(start)
    : `${dpFormatShort(start)} · ${t("select end date")}`;

  return (
    <div className="rz-dp" role="group" aria-label="Date picker">
      <p className="rz-dp-eyebrow">Select Dates</p>

      <div className="rz-dp-header">
        <button type="button" className="rz-dp-nav" onClick={() => goToMonth(-1)} aria-label="Previous month">
          <Icon name="left" size={18} />
        </button>

        <h2 className="rz-dp-title" aria-live="polite">
          {new Intl.DateTimeFormat(getLocale(), { month: "long", year: "numeric" }).format(new Date(year, month, 1))}
        </h2>

        <button type="button" className="rz-dp-nav" onClick={() => goToMonth(1)} aria-label="Next month">
          <Icon name="right" size={18} />
        </button>
      </div>

      <div className="rz-dp-weekdays" aria-hidden="true">
        {DP_WEEKDAYS.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>

      <div className="rz-dp-grid" role="grid">
        {cells.map(({ date, outside }) => {
          const isStart = dpSameDay(date, start);
          const isEnd = dpSameDay(date, end);
          const inRange = dpBetween(date, start, end);

          const classes = [
            "rz-dp-day",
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
              <span className="rz-dp-num">{formatNumber(date.getDate())}</span>
            </button>
          );
        })}
      </div>

      <p className="rz-dp-footer">{footerText}</p>
    </div>
  );
}

/* =====================================================
   DATE RANGE FIELD (pill button + animated calendar)
   ===================================================== */
function DateRangeField({ label, from, to, onChange, dark }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState(0);
  const ref = useRef(null);
  const popRef = useRef(null);
  const close = useCallback(() => setOpen(false), [setOpen]);
  const popoverStyle = useAnchoredPopover(open, close, ref, popRef, {
    matchAnchor: false,
  });

  const toggle = () => {
    if (!open) setSession((s) => s + 1); // fresh calendar each time it opens
    setOpen((o) => !o);
  };

  return (
    <div
      className={`rz-dd${open ? " open" : ""}`}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
    >
      <span className="rz-dd-label">{label}</span>

      <button
        ref={ref}
        type="button"
        className="rz-dd-btn"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${t(label)}: ${fmtDate(from)} ${t("dateRangeSeparator")} ${fmtDate(to)}`}
        onClick={toggle}
      >
        <span className="rz-dd-ico">
          <Icon name="cal" size={16} />
        </span>
        <span className="rz-dd-val">
          {fmtDate(from)} → {fmtDate(to)}
        </span>
        <span className="rz-dd-chev">
          <Icon name="chev" size={16} sw={2.2} />
        </span>
      </button>

      {createPortal(
        <RzPopoverScope dark={dark}>
          <div
            className={`rz-range-pop${open ? " is-open" : ""}`}
            ref={popRef}
            aria-hidden={!open}
            style={open ? popoverStyle : undefined}
          >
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
        </RzPopoverScope>,
        document.body
      )}
    </div>
  );
}

/* =====================================================
   TABLE BOOKINGS MODAL
   Opened by the "View table bookings" button.
   - rows per page + prev / next
   - search across ref, table, guest, staff ref
   - sticky header, scrolls both ways inside the popup
   - Esc / backdrop click / Close button / X to close
   ===================================================== */
const PAGE_SIZES = [10, 20, 50, 100];

const statusTone = (status = "") => {
  const s = status.toLowerCase();
  if (s.includes("cancel") || s.includes("reject") || s.includes("fail")) return "neg";
  if (s.includes("pend") || s.includes("hold")) return "warn";
  return "pos";
};

function TableBookingsModal({ rows, title, subtitle, dark, onClose }) {
  const { t } = useTranslation();
  const [size, setSize] = useState(20);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const closeRef = useRef(null);

  /* Esc to close, lock the page behind, focus the Close button */
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const prevFocus = document.activeElement;
    if (closeRef.current) closeRef.current.focus();

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      if (prevFocus && prevFocus.focus) prevFocus.focus();
    };
  }, [onClose]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((r) =>
      [
        r.ref, r.party, r.table, r.channel, r.status, r.date,
        r.guest && r.guest.name, r.guest && r.guest.phone, r.guest && r.guest.email,
        r.category, r.memberId, r.referredBy,
      ]
        .filter((v) => v !== undefined && v !== null)
        .join(" ")
        .toLowerCase()
        .includes(term)
    );
  }, [rows, q]);

  const total = filtered.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const cur = Math.min(page, pages);
  const from = total ? (cur - 1) * size : 0;
  const slice = filtered.slice(from, from + size);

  const dash = <span className="rz-bk-dash">—</span>;

  return createPortal(
    <RzPopoverScope dark={dark}>
      <div
        className="rz-bk-back"
        onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      >
        <div
          className="rz-bk-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rz-bk-title"
        >
          {/* header */}
          <header className="rz-bk-head">
            <div className="rz-bk-head-t">
              <h3 id="rz-bk-title">{title}</h3>
              {subtitle && <p>{subtitle}</p>}
            </div>
            <button type="button" className="rz-bk-x" aria-label="Close" onClick={onClose}>
              <Icon name="x" size={18} sw={2.2} />
            </button>
          </header>

          {/* toolbar */}
          <div className="rz-bk-tools">
            <label className="rz-bk-select">
              <span className="rz-bk-sr">Rows per page</span>
              <select
                value={size}
                onChange={(e) => {
                  setSize(Number(e.target.value));
                  setPage(1);
                }}
              >
                {PAGE_SIZES.map((n) => (
                  <option key={n} value={n}>
                    {formatNumber(n)}
                  </option>
                ))}
              </select>
              <Icon name="chev" size={16} sw={2.2} />
            </label>

            <label className="rz-bk-search">
              <Icon name="search" size={16} sw={1.9} />
              <input
                type="text"
                placeholder="Search ref, table, guest or staff"
                aria-label="Search bookings"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
              />
            </label>

            <div className="rz-bk-pager">
              <span className="rz-bk-count">
                {total
                  ? `${formatNumber(from + 1)}–${formatNumber(from + slice.length)} ${t("of")} ${formatNumber(total)}`
                  : `0 ${t("of")} 0`}
              </span>
              <button
                type="button"
                className="rz-bk-pg"
                aria-label="Previous page"
                disabled={cur <= 1}
                onClick={() => setPage(cur - 1)}
              >
                <Icon name="left" size={16} sw={2.2} />
              </button>
              <button
                type="button"
                className="rz-bk-pg"
                aria-label="Next page"
                disabled={cur >= pages}
                onClick={() => setPage(cur + 1)}
              >
                <Icon name="right" size={16} sw={2.2} />
              </button>
            </div>
          </div>

          {/* table */}
          <div className="rz-bk-body">
            <div className="rz-bk-tbl">
              <table>
                <thead>
                  <tr>
                    <th>Booking ref</th>
                    <th className="num">Party size</th>
                    <th className="num">Deposit</th>
                    <th className="num">Min. spend</th>
                    <th>Service date</th>
                    <th>Table</th>
                    <th>Online / Offline</th>
                    <th>Status</th>
                    <th>Guest</th>
                    <th>Category</th>
                    <th>Member ID</th>
                    <th>Face photo</th>
                    <th>Referred by</th>
                  </tr>
                </thead>
                <tbody>
                  {slice.map((r) => (
                    <tr key={r.ref}>
                      <td>
                        <span className="rz-bk-ref">{r.ref}</span>
                      </td>
                      <td className="num">{formatNumber(r.party)}</td>
                      <td className="num">{inr(r.deposit, 2)}</td>
                      <td className="num">{inr(r.minSpend, 2)}</td>
                      <td>{formatReportDate(r.date)}</td>
                      <td className="rz-bk-table">{r.table}</td>
                      <td>
                        <span className={`rz-bk-badge ${r.channel === "online" ? "on" : "off"}`}>
                          {t(r.channel === "online" ? "Online" : "Offline")}
                        </span>
                      </td>
                      <td>
                        <span className={`rz-bk-status ${statusTone(r.status)}`}>{t(r.status)}</span>
                      </td>
                      <td>
                        {r.guest ? (
                          <div className="rz-bk-guest">
                            <b>{r.guest.name}</b>
                            <small>{r.guest.phone}</small>
                            <small>{r.guest.email}</small>
                          </div>
                        ) : (
                          dash
                        )}
                      </td>
                      <td>{r.category || dash}</td>
                      <td>{r.memberId || dash}</td>
                      <td>
                        {r.photo ? (
                          <img className="rz-bk-photo" src={r.photo} alt="Guest face" />
                        ) : (
                          dash
                        )}
                      </td>
                      <td>{r.referredBy ? <span className="rz-bk-refby">{r.referredBy}</span> : dash}</td>
                    </tr>
                  ))}

                  {slice.length === 0 && (
                    <tr className="rz-bk-none">
                      <td colSpan={13}>No table bookings found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* footer */}
          <footer className="rz-bk-foot">
            <button ref={closeRef} type="button" className="rz-bk-close" onClick={onClose}>
              Close
            </button>
          </footer>
        </div>
      </div>
    </RzPopoverScope>,
    document.body
  );
}

/* =====================================================
   YEARLY TREND CHART
   Responsive: margins, month labels and the tooltip all
   adapt to the width, and touch dragging scrubs the chart
   while vertical swipes still scroll the page.
   ===================================================== */
function TrendChart({ span, act, setAct }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  const tipRef = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [tipH, setTipH] = useState(150);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useLayoutEffect(() => {
    if (tipRef.current) {
      const h = tipRef.current.offsetHeight;
      if (h && h !== tipH) setTipH(h);
    }
  });

  const W = size.w;
  const H = size.h;

  if (!W) return <div className="rz-chart" ref={ref} />;

  const rows = TREND.slice(TREND.length - span);
  const a = Math.min(act, rows.length - 1);

  const compact = W < 480;
  const L = compact ? 42 : 50;
  const R = compact ? 10 : 14;
  const T = 14;
  const B = 32;
  const fs = compact ? 10 : 11;
  const cw = W - L - R;
  const ch = H - T - B;
  const MX = 60000;

  const x = (i) => L + (rows.length === 1 ? 0 : i / (rows.length - 1)) * cw;
  const y = (v) => T + ch - (v / MX) * ch;

  const pts = rows.map((r, i) => ({ x: x(i), y: y(r.s), r }));

  /* skip month labels when there is not enough room for all of them */
  const gap = rows.length > 1 ? cw / (rows.length - 1) : cw;
  const step = Math.max(1, Math.ceil(36 / gap));

  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const cx = (pts[i].x + pts[i + 1].x) / 2;
    d += ` C${cx} ${pts[i].y},${cx} ${pts[i + 1].y},${pts[i + 1].x} ${pts[i + 1].y}`;
  }
  const area = `${d} L${pts[pts.length - 1].x} ${T + ch} L${pts[0].x} ${T + ch} Z`;

  const ap = pts[a];
  const r = ap.r;
  const idx = TREND.indexOf(r);
  const prev = TREND[idx - 1] || r;
  const pct = ((r.s - prev.s) / prev.s) * 100 || 0;

  /* tooltip never wider than the chart, never off-screen */
  const tw = Math.min(200, Math.max(150, W - 12));
  const lo = compact ? 0 : L;
  const hi = Math.max(lo, W - (compact ? 0 : R) - tw);
  const tipLeft = Math.min(Math.max(ap.x - tw / 2, lo), hi);
  const tipTop = ap.y - tipH - 18 > 0 ? ap.y - tipH - 18 : ap.y + 18;

  const onMove = (e) => {
    const rect = ref.current.getBoundingClientRect();
    const px = e.clientX - rect.left;
    let best = 0;
    let bd = 1e9;
    pts.forEach((p, i) => {
      const dd = Math.abs(p.x - px);
      if (dd < bd) {
        bd = dd;
        best = i;
      }
    });
    if (best !== a) setAct(best);
  };

  return (
    <div className="rz-chart" ref={ref}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={t("Yearly sales trend")}
        style={{ touchAction: "pan-y" }}
      >
        <defs>
          <linearGradient id="rz-ar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: "var(--rz-h1)" }} stopOpacity=".42" />
            <stop offset="1" style={{ stopColor: "var(--rz-h1)" }} stopOpacity="0" />
          </linearGradient>
          <filter id="rz-gl" x="-20%" y="-50%" width="140%" height="200%">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {[0, 10000, 20000, 30000, 40000, 50000, 60000].map((v) => (
          <g key={v}>
            <line
              x1={L}
              x2={W - R}
              y1={y(v)}
              y2={y(v)}
              style={{ stroke: "var(--rz-line)" }}
              strokeDasharray="3 6"
            />
            <text
              x={L - 8}
              y={y(v) + 4}
              textAnchor="end"
              fontSize={fs}
              style={{ fill: "var(--rz-muted)" }}
            >
              {v ? `${formatCurrency(v / 1000, { maximumFractionDigits: 0 })}k` : inr(0)}
            </text>
          </g>
        ))}

        <path d={area} fill="url(#rz-ar)" />
        <path
          d={d}
          fill="none"
          style={{ stroke: "var(--rz-h1)" }}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="url(#rz-gl)"
        />

        <line
          x1={ap.x}
          x2={ap.x}
          y1={ap.y}
          y2={T + ch}
          style={{ stroke: "var(--rz-muted)" }}
          strokeDasharray="4 5"
        />
        <circle cx={ap.x} cy={ap.y} r="12" style={{ fill: "var(--rz-pa1)" }} opacity=".28" />
        <circle
          cx={ap.x}
          cy={ap.y}
          r="6.5"
          style={{ fill: "var(--rz-pa1)" }}
          stroke="#fff"
          strokeWidth="1.5"
        />

        {pts.map((p, i) =>
          i % step === 0 ? (
            <text
              key={p.r.m}
              x={p.x}
              y={H - 8}
              textAnchor="middle"
              fontSize={fs}
              fontWeight={i === a ? 600 : 400}
              style={{ fill: i === a ? "var(--rz-fg)" : "var(--rz-muted)" }}
            >
              {formatTrendMonth(p.r.m)}
            </text>
          ) : null
        )}

        <rect
          x={L}
          y="0"
          width={cw}
          height={H}
          fill="transparent"
          onPointerMove={onMove}
          onPointerDown={onMove}
        />
      </svg>

      <div className="rz-tip" ref={tipRef} style={{ left: tipLeft, top: tipTop, width: tw }}>
        <div className="rz-t1">
          <span>{formatTrendDate(r.m)}</span>
        </div>
        <div className="rz-t2">
          <span>{inr(r.s)}</span>
          <span className="rz-badge">+{formatPercent(pct / 100)}</span>
        </div>
        <ul>
          {[
            ["Online", r.o, "var(--rz-h1)"],
            ["Offline", r.f, "var(--rz-h2)"],
            ["On Ground", r.g, "var(--rz-h3)"],
            ["Guestlist", r.l, "var(--rz-h4)"],
          ].map((q) => (
            <li key={q[0]}>
              <span>
                <i style={{ "--c": q[2] }} />
                {t(q[0])}
              </span>
              <b>{inr(q[1])}</b>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* =====================================================
   MAIN PAGE
   ===================================================== */
/* =====================================================
   CATEGORY CARDS (manual sideways scroll)
   Swipe, drag with the mouse, use the scrollbar or the
   arrow keys. It stops at the last card.
   ===================================================== */
function CategoryCard({ item }) {
  const stats = [
    ["Online tickets", formatNumber(item.on)],
    ["Offline tickets", formatNumber(item.off)],
    ["Guestlist", item.g ? formatNumber(item.g) : "—"],
  ];

  return (
    <article className="rz-cat">
      <header className="rz-cat-top">
        <h4>{item.n}</h4>
        <span className="rz-cat-price">
          <small>Price</small>
          {inr(item.p)}
        </span>
      </header>

      <div className="rz-cat-main">
        <div>
          <small>Tickets sold</small>
          <p>
            <strong>{formatNumber(item.s)}</strong>
            <span>/ {formatNumber(CAT_CAPACITY)}</span>
          </p>
        </div>
        <div className="rz-cat-rev">
          <small>Online revenue</small>
          <b>{inr(item.rev, 2)}</b>
        </div>
      </div>

      <div className="rz-cat-bar">
        <i style={{ width: `${Math.min(100, (item.s / CAT_CAPACITY) * 100)}%` }} />
      </div>

      <dl className="rz-cat-stats">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}

function CategorySlider({ items }) {
  const viewRef = useRef(null);
  const dragRef = useRef(null);
  const [held, setHeld] = useState(false);

  /* back to the first card when the search changes the list */
  useEffect(() => {
    if (viewRef.current) viewRef.current.scrollLeft = 0;
  }, [items.length]);

  /* mouse drag. Touch and trackpad already scroll natively. */
  const onPointerDown = (e) => {
    const view = viewRef.current;
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    /* leave clicks on the scrollbar alone */
    if (e.clientY - view.getBoundingClientRect().top > view.clientHeight) return;
    view.setPointerCapture(e.pointerId);
    dragRef.current = { x: e.clientX, left: view.scrollLeft };
    setHeld(true);
  };

  const onPointerMove = (e) => {
    const drag = dragRef.current;
    if (drag) viewRef.current.scrollLeft = drag.left - (e.clientX - drag.x);
  };

  const onPointerEnd = () => {
    dragRef.current = null;
    setHeld(false);
  };

  return (
    <div
      ref={viewRef}
      className={`rz-cat-view${held ? " is-held" : ""}`}
      tabIndex={0}
      role="region"
      aria-label="Category cards"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onLostPointerCapture={onPointerEnd}
    >
      <div className="rz-cat-set">
        {items.map((item) => (
          <CategoryCard key={item.n} item={item} />
        ))}
      </div>
      {items.length === 0 && <p className="rz-cat-none">No category found.</p>}
    </div>
  );
}

export default function SalesReportForm({
  theme = "auto",
  onLoadReport,
  onThemeChange,
  tableBookings = TABLE_BOOKINGS,
}) {
  const { t } = useTranslation();
  useLocaleChange();
  const systemDark = useSystemDark();
  const dark = theme === "auto"
    ? systemDark
    : theme === "dark";

  /* -----------------------------------------------------
     THEME SYNC
     Publishes this page's theme to the whole app so the
     sidebar (which lives outside .rz-page) always matches.
     It sets data-theme="dark|light" on <html> and on any
     wrapper that already has a data-theme attribute
     (e.g. .admin-shell), and remembers it in localStorage.
     ----------------------------------------------------- */
  useEffect(() => {
    if (onThemeChange) return;

    const mode = dark ? "dark" : "light";

    document.documentElement.setAttribute("data-theme", mode);
    document
      .querySelectorAll("[data-theme]")
      .forEach((node) => node.setAttribute("data-theme", mode));

    try {
      localStorage.setItem("theme", mode);
    } catch {
      /* storage unavailable */
    }
  }, [dark, onThemeChange]);

  /* -----------------------------------------------------
     FIT NEXT TO THE SIDEBAR
     Your layout wraps the page in containers that add side
     padding + a background colour, which shows up as a
     blue strip between the sidebar and this page (and on
     the right edge). This marks those wrapper elements so
     the CSS can remove that padding, and removes any gap
     on the shell that holds sidebar + page.
     ----------------------------------------------------- */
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
        node.classList.add("rz-host");
        hosts.push(node);
        node = node.parentElement;
      }
      if (node && node !== document.body) {
        node.classList.add("rz-shell");
        shell = node;
      }
    } else if (root.parentElement) {
      root.parentElement.classList.add("rz-host");
      hosts.push(root.parentElement);
    }

    return () => {
      hosts.forEach((h) => h.classList.remove("rz-host"));
      if (shell) shell.classList.remove("rz-shell");
    };
  }, []);

  /* -----------------------------------------------------
     CARD HOVER SPOTLIGHT
     One delegated listener (no per-card JSX changes).
     Writes the cursor position into --mx / --my on the
     card under the pointer; the CSS uses them to paint a
     soft glow that follows the mouse.
     ----------------------------------------------------- */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    let raf = 0;

    const onMove = (e) => {
      if (e.pointerType === "touch") return;

      const card = e.target.closest ? e.target.closest(".rz-glass") : null;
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

  const [tab, setTab] = useState("overview");
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState(DEFAULTS);
  const [fromDate, setFromDate] = useState(DATE_DEFAULTS.from);
  const [toDate, setToDate] = useState(DATE_DEFAULTS.to);

  const [rangeOpen, setRangeOpen] = useState(false);
  const [range, setRange] = useState("5 days");
  const rangeRef = useRef(null);
  const rangeMenuRef = useRef(null);
  const closeRange = useCallback(() => setRangeOpen(false), [setRangeOpen]);
  const rangePopoverStyle = useAnchoredPopover(
    rangeOpen,
    closeRange,
    rangeRef,
    rangeMenuRef,
    { align: "right", matchAnchor: false }
  );

  const [span, setSpan] = useState(12);
  const [act, setAct] = useState(6);

  const [loaded, setLoaded] = useState(false);
  const [ready, setReady] = useState(false);
  const [ringReady, setRingReady] = useState(false);
  const [donutReady, setDonutReady] = useState(false);

  /* table bookings popup */
  const [bookingsOpen, setBookingsOpen] = useState(false);
  const closeBookings = useCallback(() => setBookingsOpen(false), []);

  /* bar, ring and donut animations start once the report is loaded */
  useEffect(() => {
    if (!loaded) return undefined;
    const t1 = setTimeout(() => setReady(true), 200);
    const t2 = setTimeout(() => setRingReady(true), 250);
    const t3 = setTimeout(() => setDonutReady(true), 350);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [loaded]);

  const loadReport = () => {
    setLoaded(true);
    if (onLoadReport) onLoadReport({ ...filters, fromDate, toDate });
  };

  const show = (groups) => (groups.includes(tab) ? "" : " rz-hide");
  const match = (text) => !q.trim() || text.toLowerCase().includes(q.trim().toLowerCase());

  const appliedCount =
    Object.keys(DEFAULTS).filter((k) => filters[k] !== DEFAULTS[k]).length +
    (fromDate !== DATE_DEFAULTS.from || toDate !== DATE_DEFAULTS.to ? 1 : 0);

  const setFilter = (key, v) => setFilters((f) => ({ ...f, [key]: v }));

  const applyRange = (from, to) => {
    setFromDate(from);
    setToDate(to);
  };

  const applyPreset = (key) => {
    const [from, to] = getPreset(key);
    applyRange(from, to);
  };

  const resetFilters = () => {
    setFilters(DEFAULTS);
    applyRange(DATE_DEFAULTS.from, DATE_DEFAULTS.to);
  };

  const pickSpan = (n) => {
    setSpan(n);
    setAct(n - 1 < 6 ? n - 1 : n === 12 ? 6 : 5);
  };

  /* channel rows (tickets only) */
  const chList = [...CHANNELS].sort((a, b) => b.t - a.t);
  const chMax = Math.max(...chList.map((x) => x.t)) || 1;

  /* donut */
  const C = 2 * Math.PI * 48;
  const addonTotal = ADDONS.reduce((s, x) => s + x.v, 0);
  let acc = 0;
  const segs = ADDONS.map((it) => {
    const len = (it.v / addonTotal) * C;
    const seg = { ...it, len, off: -acc };
    acc += len;
    return seg;
  });

  /* table row search text */
  const eventRowText =
    `GOA SUNSPLASH 17 Nov 2026, 11:06 PM 29 200 / 300 ${inr(14000, 2)} ${inr(495.6, 2)} ${inr(37.8, 2)} ${inr(37.8, 2)} Ended`;
  const bookingRowText =
    `3 24 ${inr(340000, 2)} ${inr(340000, 2)} ${inr(7741.39, 2)} ${inr(590.44, 2)} ${inr(590.45, 2)} View table bookings`;
  const staffRowText = `Thalaasa Employee THEM1594 2 14 ${inr(140000, 2)} ${inr(140000, 2)}`;
  const totalRowText = `Total — 2 14 ${inr(140000, 2)} ${inr(140000, 2)}`;

  return (
    <div ref={rootRef} className={`rz-page${dark ? " rz-dark" : ""}`}>
      <div className="rz-app">
        <main className="rz-main">
          {/* HEADER */}
          <header className="rz-top">
            <div className="rz-top-l">
              <h1>
                {t("Sales Report")}
              </h1>
              <p>
                {filters.event} &middot; {fmtDate(fromDate)} {t("dateRangeSeparator")} {fmtDate(toDate)} &middot;{" "}
                {filters.club}
              </p>
            </div>

          </header>

          {/* FILTERS */}
          <section className="rz-glass rz-pad rz-filters" style={{ "--d": ".06s" }}>
            <div className="rz-g-title">
              <h3>Filters</h3>
              <span className="rz-muted" style={{ fontSize: ".8rem" }}>
                {appliedCount
                  ? `${formatNumber(appliedCount)} ${t("applied")}`
                  : t("No filters applied")}
              </span>
            </div>

            <div className="rz-filter-grid">
              {FILTERS.map((f, i) => (
                <FilterSlot key={f.key}>
                  <Dropdown
                    label={f.label}
                    icon={f.icon}
                    value={filters[f.key]}
                    options={f.options}
                    onChange={(v) => setFilter(f.key, v)}
                    dark={dark}
                  />
                  {i === 0 && (
                    <DateRangeField
                      label="Date range"
                      from={fromDate}
                      to={toDate}
                      onChange={applyRange}
                      dark={dark}
                    />
                  )}
                </FilterSlot>
              ))}
            </div>

            <div className="rz-f-foot">
              <div className="rz-pills">
                {[
                  ["today", "Today"],
                  ["last7", "Last 7 days"],
                  ["thisMonth", "This month"],
                  ["lastMonth", "Last month"],
                ].map(([k, l]) => (
                  <button key={k} className="rz-pill sm ol" type="button" onClick={() => applyPreset(k)}>
                    {l}
                  </button>
                ))}
              </div>

              <div className="rz-f-actions">
                <button className="rz-reset" type="button" onClick={resetFilters}>
                  Reset filters
                </button>
                <button
                  className="rz-cta"
                  type="button"
                  onClick={loadReport}
                >
                  Load report <Icon name="arrow" size={16} sw={2} />
                </button>
              </div>
            </div>

            <p className="rz-note">
              Filters events by start date and matches the sales report. Employee filter applies to
              offline ticket sales and table bookings (referred via Emp Ref).
            </p>
          </section>

          {/* EMPTY STATE (before Load report) */}
          {!loaded && (
            <section className="rz-glass rz-pad rz-empty" style={{ "--d": ".12s" }}>
              <span className="rz-empty-ico">
                <Icon name="search" size={22} sw={1.9} />
              </span>
              <h3>No report loaded yet</h3>
              <p>Choose your filters above and click Load report to see the sales data.</p>
            </section>
          )}

          {/* REPORT (shown after Load report) */}
          {loaded && (
          <>
          {/* TABS + SEARCH */}
          <div className="rz-bar">
            <div className="rz-pills" role="tablist" aria-label="Report view">
              {[
                ["overview", "Overview"],
                ["tickets", "Tickets"],
                ["tables", "Tables"],
              ].map(([k, l]) => (
                <button
                  key={k}
                  className={`rz-pill${tab === k ? " on" : ""}`}
                  role="tab"
                  aria-selected={tab === k}
                  type="button"
                  onClick={() => setTab(k)}
                >
                  {l}
                </button>
              ))}
            </div>

            <label className="rz-search">
              <Icon name="search" size={17} sw={1.9} />
              <input
                type="text"
                placeholder="Search events, staff or orders"
                aria-label="Search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </label>
          </div>

          {/* THREE COLUMN ROW */}
          <div className="rz-cols">
            <div className={`rz-stack${show(["overview", "tickets"])}`}>
              <section className="rz-glass rz-pad" style={{ "--d": ".1s" }}>
                <div className="rz-g-title">
                  <h3>Total Revenue</h3>
                  <div className="rz-chip-wrap" ref={rangeRef}>
                    <button className="rz-chip" type="button" onClick={() => setRangeOpen((o) => !o)}>
                      {t(range)}
                    </button>
                    <button
                      className="rz-chip-i"
                      type="button"
                      aria-label="Choose range"
                      onClick={() => setRangeOpen((o) => !o)}
                    >
                      <Icon name="chev" size={16} sw={2} />
                    </button>
                    {createPortal(
                      <RzPopoverScope dark={dark}>
                        <div
                          className={`rz-menu${rangeOpen ? " open" : ""}`}
                          ref={rangeMenuRef}
                          style={rangeOpen ? rangePopoverStyle : undefined}
                        >
                          {Object.keys(REVS).map((k) => (
                            <button
                              key={k}
                              type="button"
                              className={range === k ? "on" : ""}
                              onClick={() => {
                                setRange(k);
                                setRangeOpen(false);
                              }}
                            >
                              {t(k)}
                            </button>
                          ))}
                        </div>
                      </RzPopoverScope>,
                      document.body
                    )}
                  </div>
                </div>

                <div className="rz-big">{inr(REVS[range])}</div>

                <div className="rz-rev-meta">
                  <span>
                    Commission (2%) <b>{inr(495.6, 2)}</b>
                  </span>
                  <span>
                    CGST <b>₹37.80</b>
                  </span>
                  <span>
                    SGST <b>₹37.80</b>
                  </span>
                </div>
              </section>

              <section className="rz-glass rz-pad rz-insight" style={{ "--d": ".16s" }}>
                <div>
                  <div
                    className="rz-muted"
                    style={{ fontSize: ".74rem", letterSpacing: ".08em", textTransform: "uppercase" }}
                  >
                    Tickets sold
                  </div>
                  <div className="rz-ring-box">
                    <div
                      className="rz-ring"
                      style={{ "--p": ringReady ? `${(200 / 300) * 100}%` : "0%" }}
                    />
                    <div>
                      <strong>200</strong>
                      <small>{t("capacityCount", {
                        sold: formatNumber(200),
                        capacity: formatNumber(300),
                      })}</small>
                    </div>
                  </div>
                </div>
                <p>{t("capacityFilled", {
                  percent: formatPercent(200 / 300),
                  category: "VVIP",
                })}</p>
                <button className="rz-cta" type="button" onClick={() => setTab("tickets")}>
                  View ticket breakdown
                </button>
              </section>
            </div>

            <section
              className={`rz-glass rz-pad${show(["overview", "tickets"])}`}
              style={{ "--d": ".14s" }}
            >
              <div className="rz-g-title">
                <h3>Tickets By Channel</h3>
              </div>

              <div className="rz-rows">
                {chList.map((x) => {
                  const v = x.t;
                  return (
                    <div className="rz-row" key={x.n} style={{ "--c": x.c }}>
                      <span className="rz-row-i">
                        <Icon name={x.ico} size={17} />
                      </span>
                      <div className="rz-row-t">
                        <b>{x.n}</b>
                        <small>{x.sub}</small>
                      </div>
                      <div className="rz-row-r">
                        <b>{formatNumber(v)} {t("tickets")}</b>
                        <div className="rz-bar-mini">
                          <i style={{ width: ready ? `${(v / chMax) * 100}%` : 0 }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section
              className={`rz-glass rz-pad${show(["overview", "tables"])}`}
              style={{ "--d": ".18s" }}
            >
              <div className="rz-g-title">
                <h3>Table Bookings</h3>
                <button className="rz-chip" type="button" onClick={() => setTab("tables")}>
                  See all
                </button>
              </div>

              <div className="rz-mini-grid">
                {MINIS.map((m) => (
                  <div className="rz-mini" key={m.l} style={{ "--c": m.c }}>
                    <b>{m.currency ? inr(m.v) : formatNumber(m.v)}</b>
                    <span className="rz-delta">
                      {m.sCount !== undefined
                        ? t("guestCount", { count: formatNumber(m.sCount) })
                        : t(m.s)}
                    </span>
                    <div className="rz-mini-foot">
                      <span>
                        <Icon name={m.ico} size={18} />
                      </span>
                      <span>
                        <b>{t(m.l)}</b>
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rz-rows rz-tb-rows">
                <div className="rz-row">
                  <div className="rz-row-t">
                    <b>{t("Commission")}</b>
                    <small>Rizztixx share on table bookings</small>
                  </div>
                  <div className="rz-row-r">
                    <b>{inr(7741.39, 2)}</b>
                  </div>
                </div>
                <div className="rz-row">
                  <div className="rz-row-t">
                    <b>CGST (9%)</b>
                  </div>
                  <div className="rz-row-r">
                    <b>{inr(590.44, 2)}</b>
                  </div>
                </div>
                <div className="rz-row">
                  <div className="rz-row-t">
                    <b>SGST (9%)</b>
                  </div>
                  <div className="rz-row-r">
                    <b>{inr(590.45, 2)}</b>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* TREND CHART */}
          <section
            className={`rz-glass rz-pad${show(["overview", "tickets"])}`}
            style={{ "--d": ".2s" }}
          >
            <div className="rz-g-title">
              <h3>Yearly Sales Trends</h3>
              <div className="rz-pills">
                {[
                  [3, "3M"],
                  [6, "6M"],
                  [12, "1Y"],
                ].map(([n, l]) => (
                  <button
                    key={n}
                    className={`rz-pill sm${span === n ? " on" : " ol"}`}
                    type="button"
                    onClick={() => pickSpan(n)}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <TrendChart span={span} act={act} setAct={setAct} />
          </section>

          {/* ADD-ONS + GUESTLIST */}
          <div className={`rz-addon${show(["overview", "tables"])}`}>
            <section className="rz-glass rz-pad" style={{ "--d": ".22s" }}>
              <div className="rz-g-title">
                <h3>Add-Ons &amp; Preorder</h3>
                <span className="rz-muted" style={{ fontSize: ".78rem" }}>
                  Booking snapshots
                </span>
              </div>

              <div className="rz-donut-wrap">
                <div className="rz-donut-box">
                  <svg className="rz-donut" viewBox="0 0 120 120">
                    <circle className="bg" cx="60" cy="60" r="48" />
                    {segs.map((s) => (
                      <circle
                        key={s.n}
                        className="seg"
                        cx="60"
                        cy="60"
                        r="48"
                        style={{
                          stroke: s.c,
                          strokeDasharray: donutReady ? `${s.len - 5} ${C}` : `0 ${C}`,
                          strokeDashoffset: s.off,
                        }}
                      />
                    ))}
                  </svg>
                  <div className="rz-donut-mid">
                    <strong>{inr(addonTotal)}</strong>
                    <span>Total revenue</span>
                  </div>
                </div>

                <div className="rz-legend">
                  {ADDONS.map((it) => (
                    <div key={it.n}>
                      <i style={{ "--c": it.c }} />
                      <span>
                        {t(it.n)}
                        <small>{formatPercent(it.v / addonTotal)}</small>
                      </span>
                      <b>{inr(it.v)}</b>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className="rz-glass rz-pad rz-guest" style={{ "--d": ".26s" }}>
              <div className="rz-g-title" style={{ margin: 0 }}>
                <h3>Guestlist</h3>
              </div>
              <div>
                <div className="rz-big">₹0</div>
                <p className="rz-muted" style={{ margin: "6px 0 0", fontSize: ".8rem" }}>
                  {formatNumber(5)} {t("tickets")} &middot; {t("Complimentary")}
                </p>
              </div>
              <div className="rz-bar-mini" style={{ "--c": "var(--rz-h4)" }}>
                <i style={{ width: ready ? "55%" : 0 }} />
              </div>
            </section>
          </div>

          {/* SALES BY EVENT */}
          <section
            className={`rz-glass rz-pad${show(["overview", "tickets"])}`}
            style={{ "--d": ".24s" }}
          >
            <div className="rz-g-title">
              <h3>Sales By Event</h3>
              <span className="rz-muted" style={{ fontSize: ".78rem" }}>
                Ticket sales for the selected event
              </span>
            </div>
            <div className="rz-tbl">
              <table>
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>When</th>
                    <th>Ticket orders</th>
                    <th>Tickets sold</th>
                    <th>Online revenue</th>
                    <th>Commission (2%)</th>
                    <th>CGST (9%)</th>
                    <th>SGST (9%)</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className={match(eventRowText) ? "" : "rz-hide"}>
                    <td data-label="Event">GOA SUNSPLASH</td>
                    <td data-label="When">{formatReportDate("17 Nov 2026")}</td>
                    <td data-label="Ticket orders">{formatNumber(29)}</td>
                    <td data-label="Tickets sold">
                      <div className="rz-cellv">
                        <strong>{formatNumber(200)}</strong>
                        <span className="rz-cap">/ {formatNumber(300)}</span>
                        <div className="rz-prog">
                          <i style={{ "--w": "66.7%" }} />
                        </div>
                      </div>
                    </td>
                    <td data-label="Online revenue">{inr(14000, 2)}</td>
                    <td data-label="Commission (2%)">{inr(495.6, 2)}</td>
                    <td data-label="CGST (9%)">{inr(37.8, 2)}</td>
                    <td data-label="SGST (9%)">{inr(37.8, 2)}</td>
                    <td data-label="Status">
                      <span className="rz-status">
                        <i />
                        Ended
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* CATEGORY BREAKDOWN */}
          <section
            className={`rz-glass rz-pad rz-cat-section${show(["overview", "tickets"])}`}
            style={{ "--d": ".26s" }}
          >
            <div className="rz-g-title">
              <h3>Category Breakdown</h3>
              <span className="rz-muted" style={{ fontSize: ".78rem" }}>
                All tiers, even with zero sales
              </span>
            </div>
            <CategorySlider
              items={CATS.filter((c) =>
                match(
                  `${c.n} ${c.s} / ${CAT_CAPACITY} ${inr(c.rev, 2)} ${inr(c.p)} ${c.on} ${c.off} ${c.g || "—"}`
                )
              )}
            />
          </section>

          {/* TABLE BOOKING DETAILS */}
          <section
            className={`rz-glass rz-pad${show(["overview", "tables"])}`}
            style={{ "--d": ".28s" }}
          >
            <div className="rz-g-title">
              <h3>Table Booking Details</h3>
            </div>
            <div className="rz-tbl">
              <table>
                <thead>
                  <tr>
                    <th>Bookings</th>
                    <th>Guests</th>
                    <th>Table revenue</th>
                    <th>Min. spend</th>
                    <th>Commission</th>
                    <th>CGST (9%)</th>
                    <th>SGST (9%)</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className={match(bookingRowText) ? "" : "rz-hide"}>
                    <td data-label="Bookings">{formatNumber(3)}</td>
                    <td data-label="Guests">{formatNumber(24)}</td>
                    <td data-label="Table revenue">{inr(340000, 2)}</td>
                    <td data-label="Min. spend">{inr(340000, 2)}</td>
                    <td data-label="Commission">{inr(7741.39, 2)}</td>
                    <td data-label="CGST (9%)">{inr(590.44, 2)}</td>
                    <td data-label="SGST (9%)">{inr(590.45, 2)}</td>
                    <td data-label="Action">
                      <button
                        className="rz-btn-o"
                        type="button"
                        aria-haspopup="dialog"
                        onClick={() => setBookingsOpen(true)}
                      >
                        View table bookings
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* STAFF REFERENCE */}
          <section
            className={`rz-glass rz-pad${show(["overview", "tables"])}`}
            style={{ "--d": ".3s" }}
          >
            <div className="rz-g-title">
              <h3>Bookings By Staff Reference</h3>
              <span className="rz-muted" style={{ fontSize: ".78rem" }}>
                Referred table bookings only
              </span>
            </div>
            <div className="rz-tbl">
              <table>
                <thead>
                  <tr>
                    <th>Staff</th>
                    <th>Emp ref</th>
                    <th>Bookings</th>
                    <th>Guests</th>
                    <th>Total revenue</th>
                    <th>Min. spend</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className={match(staffRowText) ? "" : "rz-hide"}>
                    <td data-label="Staff">Thalaasa Employee</td>
                    <td data-label="Emp ref">THEM1594</td>
                    <td data-label="Bookings">{formatNumber(2)}</td>
                    <td data-label="Guests">{formatNumber(14)}</td>
                    <td data-label="Total revenue">{inr(140000, 2)}</td>
                    <td data-label="Min. spend">{inr(140000, 2)}</td>
                  </tr>
                  <tr className={`rz-total${match(totalRowText) ? "" : " rz-hide"}`}>
                    <td data-label="Staff">Total</td>
                    <td data-label="Emp ref">&mdash;</td>
                    <td data-label="Bookings">{formatNumber(2)}</td>
                    <td data-label="Guests">{formatNumber(14)}</td>
                    <td data-label="Total revenue">{inr(140000, 2)}</td>
                    <td data-label="Min. spend">{inr(140000, 2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="rz-note">Only bookings where the guest entered a staff reference.</p>
          </section>
          </>
          )}
        </main>
      </div>

      {/* TABLE BOOKINGS POPUP */}
      {bookingsOpen && (
        <TableBookingsModal
          rows={tableBookings}
          title="Table Booking Details"
          subtitle={`${String(filters.event).toUpperCase()} · ${fmtDate(fromDate)} ${t("dateRangeSeparator")} ${fmtDate(toDate)}`}
          dark={dark}
          onClose={closeBookings}
        />
      )}
    </div>
  );
}
