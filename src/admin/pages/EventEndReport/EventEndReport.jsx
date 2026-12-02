import { useEffect, useLayoutEffect, useRef, useState } from "react";
import "./EventEndReport.css";

/* =====================================================
   DATA
===================================================== */

const clubs = [
  { value: "All Partners", label: "All Partners", description: "Every club", initials: "AP" },
  { value: "Thalaasa", label: "Thalaasa", description: "12 events", initials: "TH" },
  { value: "Goa Club", label: "Goa Club", description: "8 events", initials: "GC" },
  { value: "Rizztixx", label: "Rizztixx", description: "5 events", initials: "RZ" },
];

const completedEvents = [
  { id: "ev-1", club: "Goa Club", name: "GOA SUNSPLASH", date: "2026-11-17" },
  { id: "ev-2", club: "Goa Club", name: "After Dark", date: "2026-11-16" },
];

const DEFAULT_FROM = "2026-11-15";
const DEFAULT_TO = "2026-11-19";

/* =====================================================
   DATE HELPERS
===================================================== */

const fmtDate = (d) => (d ? d.split("-").reverse().join("-") : "");

const parseDate = (value) => {
  if (!value) return new Date();
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
};

const formatISO = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const sameDate = (a, b) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const quickRanges = [
  {
    key: "today",
    label: "Today",
    get: () => {
      const t = new Date();
      return [t, t];
    },
  },
  {
    key: "7d",
    label: "Last 7 days",
    get: () => {
      const t = new Date();
      return [new Date(t.getFullYear(), t.getMonth(), t.getDate() - 6), t];
    },
  },
  {
    key: "month",
    label: "This month",
    get: () => {
      const t = new Date();
      return [
        new Date(t.getFullYear(), t.getMonth(), 1),
        new Date(t.getFullYear(), t.getMonth() + 1, 0),
      ];
    },
  },
  {
    key: "last",
    label: "Last month",
    get: () => {
      const t = new Date();
      return [
        new Date(t.getFullYear(), t.getMonth() - 1, 1),
        new Date(t.getFullYear(), t.getMonth(), 0),
      ];
    },
  },
];

/* =====================================================
   THEME DETECTION
   Works with class / data-attribute toggles AND falls back
   to reading the real background colour behind the page,
   so it matches your dashboard's Light / Dark button.
===================================================== */

const parseRgb = (str) => {
  const m = str && str.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const parts = m[1].split(/[,\s/]+/).filter(Boolean).map(parseFloat);
  const [r, g, b] = parts;
  const a = parts.length > 3 ? parts[3] : 1;
  return { r, g, b, a };
};

const luminance = ({ r, g, b }) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;

const detectTheme = (el) => {
  if (typeof document === "undefined") return "light";

  /* 1. explicit attribute / class on <html> or <body> */
  const roots = [document.documentElement, document.body];

  for (const root of roots) {
    if (!root) continue;

    for (const attr of ["data-theme", "data-bs-theme", "data-mode", "data-color-mode"]) {
      const v = (root.getAttribute(attr) || "").toLowerCase();
      if (v === "dark") return "dark";
      if (v === "light") return "light";
    }

    const c = root.classList;
    if (c.contains("dark") || c.contains("dark-mode") || c.contains("theme-dark") || c.contains("dark-theme")) {
      return "dark";
    }
    if (c.contains("light") || c.contains("light-mode") || c.contains("theme-light") || c.contains("light-theme")) {
      return "light";
    }
  }

  /* 2. nearest solid background behind the page */
  let node = el ? el.parentElement : null;
  while (node) {
    const bg = parseRgb(getComputedStyle(node).backgroundColor);
    if (bg && bg.a > 0.5) return luminance(bg) < 0.5 ? "dark" : "light";
    node = node.parentElement;
  }

  /* 3. inherited text colour (light text => dark theme) */
  if (el && el.parentElement) {
    const fg = parseRgb(getComputedStyle(el.parentElement).color);
    if (fg) return luminance(fg) > 0.6 ? "dark" : "light";
  }

  return "light";
};

function useTheme(ref, forced) {
  const [detected, setDetected] = useState("light");

  useLayoutEffect(() => {
    if (forced) return undefined;

    let timers = [];

    const run = () => {
      const next = detectTheme(ref.current);
      setDetected((prev) => (prev === next ? prev : next));
    };

    const schedule = () => {
      timers.forEach(clearTimeout);
      timers = [setTimeout(run, 0), setTimeout(run, 450)];
    };

    run();

    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, {
      attributes: true,
      subtree: true,
      attributeFilter: ["class", "data-theme", "data-bs-theme", "data-mode", "style"],
    });

    const media = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    if (media && media.addEventListener) media.addEventListener("change", schedule);

    return () => {
      timers.forEach(clearTimeout);
      observer.disconnect();
      if (media && media.removeEventListener) media.removeEventListener("change", schedule);
    };
  }, [forced, ref]);

  return forced || detected;
}

/* =====================================================
   ICONS
===================================================== */

const Svg = ({ children, className = "", ...rest }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    {...rest}
  >
    {children}
  </svg>
);

const IconClub = () => (
  <Svg>
    <rect x="4" y="3" width="16" height="18" rx="3" />
    <path d="M9 8h6M9 12h6M10 21v-4h4v4" />
  </Svg>
);

const IconCalendar = () => (
  <Svg>
    <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
    <path d="M8 3v4M16 3v4M3.5 10h17" />
  </Svg>
);

const IconTicket = () => (
  <Svg>
    <path d="M4 8a2 2 0 0 0 0 4v0a2 2 0 0 1 0 4v1.5A1.5 1.5 0 0 0 5.5 19h13a1.5 1.5 0 0 0 1.5-1.5V16a2 2 0 0 1 0-4v0a2 2 0 0 0 0-4V6.5A1.5 1.5 0 0 0 18.5 5h-13A1.5 1.5 0 0 0 4 6.5Z" />
    <path d="M14 5v14" strokeDasharray="2 2.4" />
  </Svg>
);

const IconDownload = () => (
  <Svg>
    <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />
  </Svg>
);

const IconChevron = ({ open }) => (
  <Svg className={`er-chevron${open ? " is-open" : ""}`}>
    <path d="m6 9 6 6 6-6" />
  </Svg>
);

const IconCheck = () => (
  <Svg className="er-check">
    <path d="m5 12.5 4.2 4.2L19 7" />
  </Svg>
);

const IconClose = () => (
  <Svg>
    <path d="M6 6l12 12M18 6 6 18" />
  </Svg>
);

/* =====================================================
   OUTSIDE CLICK / ESC
===================================================== */

function useDismiss(ref, onClose, active) {
  useEffect(() => {
    if (!active) return undefined;

    const onDown = (event) => {
      if (ref.current && !ref.current.contains(event.target)) onClose();
    };
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [active, ref, onClose]);
}

/* =====================================================
   THEMED SELECT
===================================================== */

function Select({
  label,
  value,
  options,
  onChange,
  placeholder = "Select",
  disabled = false,
  icon,
  onClear,
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useDismiss(ref, () => setOpen(false), open);

  const current = options.find((o) => o.value === value);

  return (
    <div className="er-field">
      <span className="er-label">{label}</span>

      <div className="er-control-wrap" ref={ref}>
        <button
          type="button"
          className={`er-control${open ? " is-open" : ""}`}
          disabled={disabled}
          onClick={() => setOpen((o) => !o)}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`${label}: ${current ? current.label : placeholder}`}
        >
          <span className="er-icon-badge">
            {current?.initials ? <b>{current.initials}</b> : icon}
          </span>
          <span className={`er-control-text${current ? "" : " is-placeholder"}`}>
            {current ? current.label : placeholder}
          </span>
          <span className="er-control-end">
            <IconChevron open={open} />
          </span>
        </button>

        {onClear && (
          <button
            type="button"
            className="er-clear"
            onClick={onClear}
            aria-label={`Clear ${label}`}
          >
            <IconClose />
          </button>
        )}

        {open && (
          <div className="er-menu" role="listbox" aria-label={label}>
            {options.map((o) => {
              const selected = o.value === value;
              return (
                <button
                  key={o.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`er-option${selected ? " is-selected" : ""}`}
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                >
                  <span className="er-icon-badge er-icon-badge--sm">
                    {o.initials ? <b>{o.initials}</b> : icon}
                  </span>
                  <span className="er-option-copy">
                    <span className="er-option-title">{o.label}</span>
                    {o.description && (
                      <span className="er-option-desc">{o.description}</span>
                    )}
                  </span>
                  {selected && <IconCheck />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* =====================================================
   DATE PICKER
===================================================== */

function DatePicker({ label, value, onChange, rangeStart, rangeEnd }) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(() => parseDate(value));
  const ref = useRef(null);

  useDismiss(ref, () => setIsOpen(false), isOpen);

  useEffect(() => {
    if (value) setCurrentMonth(parseDate(value));
  }, [value]);

  const selectedDate = parseDate(value);
  const today = new Date();

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startOffset = (firstDay.getDay() + 6) % 7; /* Monday first */
  const totalCells = Math.ceil((startOffset + lastDay.getDate()) / 7) * 7;

  const calendarDays = Array.from(
    { length: totalCells },
    (_, i) => new Date(year, month, i - startOffset + 1)
  );

  const weekdays = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

  const start = rangeStart ? parseDate(rangeStart) : null;
  const end = rangeEnd ? parseDate(rangeEnd) : null;
  const rangeIsValid = start && end && start <= end;

  const monthTitle = currentMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const shiftMonth = (delta) =>
    setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));

  const pick = (date) => {
    onChange(formatISO(date));
    setIsOpen(false);
  };

  return (
    <div className="er-field">
      <span className="er-label">{label}</span>

      <div className="er-control-wrap" ref={ref}>
        <button
          type="button"
          className={`er-control${isOpen ? " is-open" : ""}`}
          onClick={() => setIsOpen((o) => !o)}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          aria-label={`${label} date: ${fmtDate(value)}`}
        >
          <span className="er-icon-badge">
            <IconCalendar />
          </span>
          <span className={`er-control-text${value ? "" : " is-placeholder"}`}>
            {value ? fmtDate(value) : "DD-MM-YYYY"}
          </span>
          <span className="er-control-end">
            <IconChevron open={isOpen} />
          </span>
        </button>

        {isOpen && (
          <div className="dp" role="dialog" aria-label={`${label} date picker`}>
            <p className="dp-eyebrow">Select date</p>

            <div className="dp-header">
              <button
                type="button"
                className="dp-nav"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
              >
                <Svg>
                  <path d="m15 6-6 6 6 6" />
                </Svg>
              </button>

              <h3 className="dp-title">{monthTitle}</h3>

              <button
                type="button"
                className="dp-nav"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
              >
                <Svg>
                  <path d="m9 6 6 6-6 6" />
                </Svg>
              </button>
            </div>

            <div className="dp-weekdays">
              {weekdays.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>

            <div className="dp-grid">
              {calendarDays.map((date, index) => {
                const iso = formatISO(date);
                const isOutside = date.getMonth() !== month;
                const isSelected = sameDate(date, selectedDate);
                const isToday = sameDate(date, today);
                const isRangeStart = rangeIsValid && sameDate(date, start);
                const isRangeEnd = rangeIsValid && sameDate(date, end);
                const isInRange = rangeIsValid && date > start && date < end;

                const classes = [
                  "dp-day",
                  isOutside && "is-outside",
                  isToday && "is-today",
                  isSelected && "is-selected",
                  isInRange && "in-range",
                  isRangeStart && "range-start",
                  isRangeEnd && "range-end",
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <button
                    key={`${iso}-${index}`}
                    type="button"
                    className={classes}
                    onClick={() => pick(date)}
                    aria-label={date.toLocaleDateString("en-US", { dateStyle: "full" })}
                    aria-pressed={isSelected}
                  >
                    <span className="dp-day-num">{date.getDate()}</span>
                  </button>
                );
              })}
            </div>

            <p className="dp-footer">
              {value ? `Selected: ${fmtDate(value)}` : "Choose a date"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/* =====================================================
   PAGE
   Optional prop: theme="light" | "dark" forces a theme.
   Without it, the page follows your dashboard theme.
===================================================== */

export default function EventEndReport({ onDownload, theme }) {
  const rootRef = useRef(null);
  const activeTheme = useTheme(rootRef, theme);

  /* card hover spotlight: writes --mx / --my on the card under the pointer */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    let raf = 0;

    const onMove = (e) => {
      const card = e.target.closest ? e.target.closest(".er-card") : null;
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

  const [club, setClub] = useState("All Partners");
  const [fromDate, setFromDate] = useState(DEFAULT_FROM);
  const [toDate, setToDate] = useState(DEFAULT_TO);
  const [selectedEvent, setSelectedEvent] = useState("");

  const clubSelected = club !== "All Partners";

  const available = completedEvents.filter(
    (e) => e.club === club && e.date >= fromDate && e.date <= toDate
  );

  const eventOptions = available.map((e) => ({
    value: e.id,
    label: e.name,
    description: fmtDate(e.date),
  }));

  const changeClub = (value) => {
    setClub(value);
    setSelectedEvent("");
  };

  const changeFrom = (date) => {
    setFromDate(date);
    if (date > toDate) setToDate(date);
    setSelectedEvent("");
  };

  const changeTo = (date) => {
    setToDate(date);
    if (date < fromDate) setFromDate(date);
    setSelectedEvent("");
  };

  const applyQuickRange = (range) => {
    const [s, e] = range.get();
    setFromDate(formatISO(s));
    setToDate(formatISO(e));
    setSelectedEvent("");
  };

  const resetFilters = () => {
    setClub("All Partners");
    setFromDate(DEFAULT_FROM);
    setToDate(DEFAULT_TO);
    setSelectedEvent("");
  };

  const handleDownload = () => {
    const ev = available.find((e) => e.id === selectedEvent);
    if (ev && onDownload) onDownload(ev);
  };

  const activeRangeKey = quickRanges.find((r) => {
    const [s, e] = r.get();
    return formatISO(s) === fromDate && formatISO(e) === toDate;
  })?.key;

  return (
    <div className="event-end-page" data-theme={activeTheme} ref={rootRef}>
      {/* HEADER */}
      <header className="er-header">
        <h2>
          Event End <span>Report</span>
        </h2>
        <p className="er-subtitle">
          {clubSelected
            ? `${club} · ${fmtDate(fromDate)} to ${fmtDate(toDate)}`
            : "Choose a club to begin"}
        </p>
      </header>

      {/* CLUB FILTER */}
      <section className="er-card er-club-card">
        <div className="er-card-head">
          <h3>Filters</h3>
          <span className="er-status">
            {clubSelected ? "1 filter applied" : "No filters applied"}
          </span>
        </div>

        <div className="er-club-field">
          <Select
            label="Club (Admin)"
            value={club}
            options={clubs}
            onChange={changeClub}
            icon={<IconClub />}
            onClear={clubSelected ? () => changeClub("All Partners") : undefined}
          />
        </div>

        {!clubSelected && (
          <p className="er-hint">
            <i />
            Select a club to set the event date range and load completed events.
          </p>
        )}
      </section>

      {/* DATE RANGE + COMPLETED EVENTS (after a club is chosen) */}
      {clubSelected && (
        <section className="er-card er-main-card">
          {/* DATE RANGE */}
          <div className="er-card-head er-card-head--top">
            <div>
              <h3>Event Date Range</h3>
              <p className="er-desc">
                Filters events by start date and matches the sales report. Pick
                ongoing, upcoming, or past dates.
              </p>
            </div>

            <span className="er-badge">{club}</span>
          </div>

          <div className="er-date-fields">
            <DatePicker
              label="From"
              value={fromDate}
              onChange={changeFrom}
              rangeStart={fromDate}
              rangeEnd={toDate}
            />

            <DatePicker
              label="To"
              value={toDate}
              onChange={changeTo}
              rangeStart={fromDate}
              rangeEnd={toDate}
            />
          </div>

          <div className="er-actions">
            <div className="er-pills">
              {quickRanges.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  className={`er-pill${activeRangeKey === r.key ? " is-active" : ""}`}
                  onClick={() => applyQuickRange(r)}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <button type="button" className="er-reset" onClick={resetFilters}>
              Reset filters
            </button>
          </div>

          <div className="er-divider" />

          {/* COMPLETED EVENTS */}
          <div className="er-card-head er-card-head--top">
            <div>
              <h3>Completed Events</h3>
              <p className="er-desc">
                Download the full event summary after all scanner devices have
                synced and closed. Separate from the sales report event filter
                above.
              </p>
            </div>
          </div>

          <div className="er-download-row">
            <div className="er-completed-field">
              <Select
                label="Completed Event"
                value={selectedEvent}
                options={eventOptions}
                onChange={setSelectedEvent}
                icon={<IconTicket />}
                disabled={available.length === 0}
                placeholder={
                  available.length === 0
                    ? "No completed events in this date range"
                    : "Select a completed event"
                }
              />
            </div>

            <button
              className="er-download-button"
              disabled={!selectedEvent}
              onClick={handleDownload}
              type="button"
            >
              <IconDownload />
              Download event summary
            </button>
          </div>

          <p className="er-count">
            {available.length} completed event{available.length === 1 ? "" : "s"} between{" "}
            {fmtDate(fromDate)} and {fmtDate(toDate)}
          </p>
        </section>
      )}
    </div>
  );
}
