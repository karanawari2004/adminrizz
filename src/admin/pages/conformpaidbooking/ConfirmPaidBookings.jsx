import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./ConfirmPaidBookings.css";

/* =====================================================
   LOCAL REPLACEMENTS (no external imports needed)
   ===================================================== */
const getLocale = () => "en-IN";

const formatNumber = (n) => new Intl.NumberFormat(getLocale()).format(n);

const formatCurrency = (n, opts = {}) =>
  new Intl.NumberFormat(getLocale(), { style: "currency", currency: "INR", ...opts }).format(n);

/* Positions a popover under its anchor (fixed), keeps it on screen,
   follows scroll / resize and closes on outside click. */
function useAnchoredPopover(open, close, anchorRef, popRef, options = {}) {
  const { matchAnchor = true, align = "left" } = options;
  const [style, setStyle] = useState({ position: "fixed", top: 0, left: 0 });

  const place = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const r = anchor.getBoundingClientRect();
    const pop = popRef.current;
    const popW = matchAnchor ? r.width : pop ? pop.offsetWidth : 290;
    const popH = pop ? pop.offsetHeight : 0;

    let left = align === "right" ? r.right - popW : r.left;
    left = Math.max(8, Math.min(left, window.innerWidth - popW - 8));

    let top = r.bottom + 8;
    if (popH && top + popH > window.innerHeight - 8 && r.top - popH - 8 > 8) {
      top = r.top - popH - 8; // flip above when there is no room below
    }

    setStyle({
      position: "fixed",
      top,
      left,
      right: "auto",
      width: matchAnchor ? r.width : undefined,
      zIndex: 1000,
    });
  }, [anchorRef, popRef, matchAnchor, align]);

  useLayoutEffect(() => {
    if (!open) return undefined;
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, place]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      const a = anchorRef.current;
      const p = popRef.current;
      if ((a && a.contains(e.target)) || (p && p.contains(e.target))) return;
      close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
    };
  }, [open, close, anchorRef, popRef]);

  return style;
}

/* =====================================================
   HELPERS
   ===================================================== */
const inr = (n, d = 2) =>
  formatCurrency(n, { minimumFractionDigits: d, maximumFractionDigits: d });

const toISO = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const parseISO = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};

const fmtDate = (iso) =>
  iso
    ? new Intl.DateTimeFormat(getLocale(), {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(parseISO(iso))
    : "";

const fmtCreated = (iso) =>
  new Intl.DateTimeFormat(getLocale(), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(new Date(iso));

/* =====================================================
   STATIC DATA  (replace with your API later)
   ===================================================== */
const CLUBS = [
  { v: "Thalaasa", d: "Goa", ini: "TH" },
  { v: "Goa Club", d: "North Goa", ini: "GC" },
  { v: "Rizztixx", d: "Pune", ini: "RZ" },
];

const DEFAULT_CLUB = "Thalaasa";
const DEFAULT_DATE = "2026-12-17";

const EXPIRED_BOOKINGS = [
  {
    ref: "YL8IROJ", club: "Thalaasa", serviceDate: "2026-12-17", guests: 1,
    table: "FAMILY SECTION · M9", guestName: "Gaurav", phone: "+91******4945",
    amount: 16570.53, createdAt: "2026-12-17T06:38:47",
  },
  {
    ref: "K4P9XQ2", club: "Thalaasa", serviceDate: "2026-12-17", guests: 4,
    table: "DANCE FLOOR AREA · H7", guestName: "Rohit", phone: "+91******2734",
    amount: 30000, createdAt: "2026-12-17T08:12:09",
  },
  {
    ref: "B7TQ31M", club: "Thalaasa", serviceDate: "2026-12-19", guests: 6,
    table: "CUBANA SECTION · D21", guestName: "Prerana", phone: "+91******9732",
    amount: 50000, createdAt: "2026-12-18T05:02:31",
  },
  {
    ref: "ZC58WLD", club: "Goa Club", serviceDate: "2026-12-17", guests: 2,
    table: "SUNSET SECTION · C2", guestName: "Aman", phone: "+91******1120",
    amount: 12500, createdAt: "2026-12-17T10:44:18",
  },
  {
    ref: "R2D6NHV", club: "Rizztixx", serviceDate: "2026-12-20", guests: 8,
    table: "VIP LOUNGE · V3", guestName: "Sneha", phone: "+91******6603",
    amount: 72000, createdAt: "2026-12-18T03:27:55",
  },
];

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
  chev: <path d="M6 9l6 6 6-6" />,
  check: <path d="M5 12l5 5L20 7" />,
  left: <path d="M15 5l-7 7 7 7" />,
  right: <path d="M9 6l6 6-6 6" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.3-4.3" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
      <path d="M9 12l2 2 4-4" />
    </>
  ),
  home: (
    <>
      <path d="M4 11l8-7 8 7" />
      <path d="M6 10v10h12V10" />
    </>
  ),
};

function Icon({ name, size = 18, sw = 1.8 }) {
  return (
    <svg
      className="cp-ico"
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

/* portaled popovers need the theme tokens, so wrap them */
function PopoverScope({ dark, children }) {
  return (
    <div
      className={`cp-page cp-popover-scope${dark ? " cp-dark" : ""}`}
      style={{ display: "contents" }}
    >
      {children}
    </div>
  );
}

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

/* =====================================================
   ANIMATED DROPDOWN
   ===================================================== */
function Dropdown({ label, icon, value, options, onChange, dark }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const popRef = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  const popoverStyle = useAnchoredPopover(open, close, ref, popRef);

  return (
    <div
      className={`cp-dd${open ? " open" : ""}`}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
    >
      <span className="cp-dd-label">{label}</span>

      <button
        ref={ref}
        type="button"
        className="cp-dd-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="cp-dd-ico">
          <Icon name={icon} size={16} />
        </span>
        <span className="cp-dd-val">{value}</span>
        <span className="cp-dd-chev">
          <Icon name="chev" size={16} sw={2.2} />
        </span>
      </button>

      {createPortal(
        <PopoverScope dark={dark}>
          <div
            className={`cp-dd-panel${open ? " is-open" : ""}`}
            ref={popRef}
            role="listbox"
            style={open ? popoverStyle : undefined}
          >
            {options.map((o, i) => {
              const sel = o.v === value;
              return (
                <div
                  key={o.v}
                  className={`cp-dd-opt${sel ? " sel" : ""}`}
                  role="option"
                  aria-selected={sel}
                  style={{ "--i": i }}
                  onClick={() => {
                    onChange(o.v);
                    setOpen(false);
                  }}
                >
                  <span className="cp-dd-av">{o.ini}</span>
                  <span className="cp-dd-txt">
                    <b>{o.v}</b>
                    <span>{o.d}</span>
                  </span>
                  <span className="cp-dd-tick">
                    <Icon name="check" size={15} sw={2.6} />
                  </span>
                </div>
              );
            })}
          </div>
        </PopoverScope>,
        document.body
      )}
    </div>
  );
}

/* =====================================================
   CALENDAR (single date)
   ===================================================== */
const DP_WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

const sameDay = (a, b) =>
  !!a &&
  !!b &&
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/* fixed 6-week grid, Monday first, so the card height never jumps */
const buildGrid = (year, month) => {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(year, month, 1 - offset + i);
    return { date, outside: date.getMonth() !== month };
  });
};

const fmtLong = (d) =>
  new Intl.DateTimeFormat(getLocale(), {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(d);

function DatePicker({ initial, onPick, onClear }) {
  const base = initial || new Date();
  const [viewDate, setViewDate] = useState(new Date(base.getFullYear(), base.getMonth(), 1));
  const [picked, setPicked] = useState(initial ? startOfDay(initial) : null);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const cells = useMemo(() => buildGrid(year, month), [year, month]);
  const today = startOfDay(new Date());

  const goToMonth = (delta) => setViewDate(new Date(year, month + delta, 1));

  const select = (date) => {
    setPicked(date);
    onPick(date);
  };

  return (
    <div className="cp-dp" role="group" aria-label="Date picker">
      <p className="cp-dp-eyebrow">Select Service Date</p>

      <div className="cp-dp-header">
        <button type="button" className="cp-dp-nav" onClick={() => goToMonth(-1)} aria-label="Previous month">
          <Icon name="left" size={18} />
        </button>

        <h2 className="cp-dp-title" aria-live="polite">
          {new Intl.DateTimeFormat(getLocale(), { month: "long", year: "numeric" }).format(
            new Date(year, month, 1)
          )}
        </h2>

        <button type="button" className="cp-dp-nav" onClick={() => goToMonth(1)} aria-label="Next month">
          <Icon name="right" size={18} />
        </button>
      </div>

      <div className="cp-dp-weekdays" aria-hidden="true">
        {DP_WEEKDAYS.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>

      <div className="cp-dp-grid" role="grid">
        {cells.map(({ date, outside }) => {
          const classes = [
            "cp-dp-day",
            outside && "is-outside",
            sameDay(date, today) && "is-today",
            sameDay(date, picked) && "is-selected",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <button
              key={date.toISOString()}
              type="button"
              role="gridcell"
              className={classes}
              onClick={() => select(date)}
              aria-selected={sameDay(date, picked)}
              aria-label={fmtLong(date)}
            >
              <span className="cp-dp-num">{formatNumber(date.getDate())}</span>
            </button>
          );
        })}
      </div>

      <div className="cp-dp-actions">
        <button type="button" onClick={() => select(today)}>
          Today
        </button>
        <button type="button" onClick={onClear}>
          Clear
        </button>
      </div>

      <p className="cp-dp-footer">{picked ? fmtLong(picked) : "No date selected"}</p>
    </div>
  );
}

/* =====================================================
   DATE FIELD (pill button + animated calendar)
   ===================================================== */
function DateField({ label, value, onChange, dark }) {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState(0);
  const ref = useRef(null);
  const popRef = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  const popoverStyle = useAnchoredPopover(open, close, ref, popRef, { matchAnchor: false });

  const toggle = () => {
    if (!open) setSession((s) => s + 1); // fresh calendar each time it opens
    setOpen((o) => !o);
  };

  return (
    <div
      className={`cp-dd${open ? " open" : ""}`}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
    >
      <span className="cp-dd-label">{label}</span>

      <button
        ref={ref}
        type="button"
        className="cp-dd-btn"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${label}: ${value ? fmtDate(value) : "not set"}`}
        onClick={toggle}
      >
        <span className="cp-dd-ico">
          <Icon name="cal" size={16} />
        </span>
        <span className={`cp-dd-val${value ? "" : " is-empty"}`}>
          {value ? fmtDate(value) : "Any date"}
        </span>
        <span className="cp-dd-chev">
          <Icon name="chev" size={16} sw={2.2} />
        </span>
      </button>

      {createPortal(
        <PopoverScope dark={dark}>
          <div
            className={`cp-range-pop${open ? " is-open" : ""}`}
            ref={popRef}
            aria-hidden={!open}
            style={open ? popoverStyle : undefined}
          >
            <DatePicker
              key={session}
              initial={value ? parseISO(value) : null}
              onPick={(d) => {
                onChange(toISO(d));
                setOpen(false);
              }}
              onClear={() => {
                onChange("");
                setOpen(false);
              }}
            />
          </div>
        </PopoverScope>,
        document.body
      )}
    </div>
  );
}

/* =====================================================
   MAIN PAGE
   ===================================================== */
export default function ConfirmPaidBookings({
  theme = "auto",
  onThemeChange,
  onConfirmed,
}) {
  const systemDark = useSystemDark();
  const dark = theme === "auto" ? systemDark : theme === "dark";

  /* publish the theme to the whole app so the sidebar matches */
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

  /* remove the padding / background of wrappers around the page
     so it sits flush against the sidebar */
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
        node.classList.add("cp-host");
        hosts.push(node);
        node = node.parentElement;
      }
      if (node && node !== document.body) {
        node.classList.add("cp-shell");
        shell = node;
      }
    } else if (root.parentElement) {
      root.parentElement.classList.add("cp-host");
      hosts.push(root.parentElement);
    }

    return () => {
      hosts.forEach((h) => h.classList.remove("cp-host"));
      if (shell) shell.classList.remove("cp-shell");
    };
  }, []);

  /* card hover spotlight (cursor position written to --mx / --my) */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    let raf = 0;

    const onMove = (e) => {
      if (e.pointerType === "touch") return;
      const card = e.target.closest ? e.target.closest(".cp-glass") : null;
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

  /* ---------- state ---------- */
  const refInput = useRef(null);
  const [bookingRef, setBookingRef] = useState("");
  const [club, setClub] = useState(DEFAULT_CLUB);
  const [serviceDate, setServiceDate] = useState(DEFAULT_DATE);
  const [bookings, setBookings] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState(null); // { type: "success" | "error", text }

  /* static "database" so confirmed bookings disappear from the list */
  const [pool, setPool] = useState(EXPIRED_BOOKINGS);

  const loadBookings = () => {
    setMessage(null);
    setLoading(true);
    setTimeout(() => {
      setBookings(
        pool.filter((b) => b.club === club && (!serviceDate || b.serviceDate === serviceDate))
      );
      setLoaded(true);
      setLoading(false);
    }, 450);
  };

  const confirmBooking = () => {
    const ref = bookingRef.trim().toUpperCase();
    if (!ref) {
      setMessage({ type: "error", text: "Enter a booking reference first." });
      return;
    }
    setMessage(null);
    setConfirming(true);

    setTimeout(() => {
      const found = pool.find((b) => b.ref === ref);
      if (!found) {
        setMessage({
          type: "error",
          text: `No HOLD_EXPIRED booking found for ${ref}, or the Cashfree order is not PAID.`,
        });
      } else {
        setPool((p) => p.filter((b) => b.ref !== ref));
        setBookings((list) => list.filter((b) => b.ref !== ref));
        setBookingRef("");
        setMessage({
          type: "success",
          text: `Booking ${ref} confirmed. Cashfree order verified as PAID.`,
        });
        if (onConfirmed) onConfirmed(found);
      }
      setConfirming(false);
    }, 600);
  };

  const pickBooking = (ref) => {
    setBookingRef(ref);
    setMessage(null);
    if (refInput.current) refInput.current.focus();
  };

  return (
    <div ref={rootRef} className={`cp-page${dark ? " cp-dark" : ""}`}>
      <div className="cp-app">
        <main className="cp-main">
          {/* HEADER */}
          <header className="cp-top">
            <div className="cp-top-l">
              <h1>Paid Bookings To Confirm</h1>
              <p>Recover table bookings that were paid on Cashfree but never confirmed</p>
            </div>

            <nav className="cp-crumbs" aria-label="Breadcrumb">
              <span className="cp-crumb-link">
                <Icon name="home" size={15} />
                Venue &amp; Table Booking
              </span>
              <span className="cp-crumb-sep">/</span>
              <span className="cp-crumb-now">Paid Bookings To Confirm</span>
            </nav>
          </header>

          {message && (
            <div className={`cp-alert cp-alert-${message.type}`} role="status">
              <Icon name={message.type === "success" ? "check" : "shield"} size={17} sw={2.2} />
              <span>{message.text}</span>
              <button type="button" aria-label="Dismiss" onClick={() => setMessage(null)}>
                ×
              </button>
            </div>
          )}

          {/* CARD 1 */}
          <section className="cp-glass cp-pad" style={{ "--d": ".06s" }}>
            <div className="cp-step">
              <span className="cp-step-n">1</span>
              <div>
                <h3>Confirm A Paid Table Booking</h3>
                <p>
                  Use this when a guest paid on Cashfree but the booking is still HOLD_EXPIRED
                  because the app never confirmed it. Cashfree is checked first; nothing changes
                  unless the order is PAID.
                </p>
              </div>
            </div>

            <div className="cp-row">
              <div className="cp-field cp-field-ref">
                <label className="cp-label" htmlFor="cp-ref">
                  Booking Reference
                </label>
                <input
                  id="cp-ref"
                  ref={refInput}
                  className="cp-input"
                  value={bookingRef}
                  placeholder="e.g. YL8IROJ"
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => setBookingRef(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === "Enter" && !confirming && confirmBooking()}
                />
              </div>

              <button
                type="button"
                className="cp-cta"
                onClick={confirmBooking}
                disabled={confirming}
              >
                {confirming ? "Checking Cashfree…" : "Confirm paid booking"}
                {!confirming && <Icon name="arrow" size={16} sw={2} />}
              </button>
            </div>
          </section>

          {/* CARD 2 */}
          <section className="cp-glass cp-pad cp-filters" style={{ "--d": ".12s" }}>
            <div className="cp-step">
              <span className="cp-step-n">2</span>
              <div>
                <h3>Pick From Expired Online Bookings</h3>
                <p>
                  Lists online bookings in HOLD_EXPIRED for a club (and service date, if set).
                  Picking one only fills the box above; nothing is confirmed until you click the
                  button.
                </p>
              </div>
            </div>

            <div className="cp-filter-grid">
              <Dropdown
                label="Clubs"
                icon="store"
                value={club}
                options={CLUBS}
                onChange={setClub}
                dark={dark}
              />
              <DateField
                label="Service date"
                value={serviceDate}
                onChange={setServiceDate}
                dark={dark}
              />
              <div className="cp-field cp-load">
                <button
                  type="button"
                  className="cp-btn-o cp-btn-lg"
                  onClick={loadBookings}
                  disabled={loading}
                >
                  {loading ? "Loading…" : "Load bookings"}
                </button>
              </div>
            </div>

            {/* results */}
            {!loaded && !loading && (
              <div className="cp-empty">
                <span className="cp-empty-ico">
                  <Icon name="search" size={22} sw={1.9} />
                </span>
                <h3>No bookings loaded yet</h3>
                <p>Choose a club and date, then click Load bookings.</p>
              </div>
            )}

            {loaded && bookings.length === 0 && (
              <div className="cp-empty">
                <span className="cp-empty-ico">
                  <Icon name="check" size={22} sw={2.2} />
                </span>
                <h3>Nothing to confirm</h3>
                <p>No HOLD_EXPIRED online bookings for this club and date.</p>
              </div>
            )}

            {loaded && bookings.length > 0 && (
              <div className="cp-tbl">
                <table>
                  <thead>
                    <tr>
                      <th>Ref</th>
                      <th>Service date</th>
                      <th>Table</th>
                      <th>Guest</th>
                      <th>Amount</th>
                      <th>Created</th>
                      <th aria-label="Action" />
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((b) => {
                      const selected = bookingRef === b.ref;
                      return (
                        <tr key={b.ref} className={selected ? "is-selected" : ""}>
                          <td data-label="Ref">
                            <span className="cp-ref">{b.ref}</span>
                          </td>
                          <td data-label="Service date">
                            <div className="cp-cell2">
                              <span>{b.serviceDate}</span>
                              <small>
                                {formatNumber(b.guests)} {b.guests === 1 ? "guest" : "guests"}
                              </small>
                            </div>
                          </td>
                          <td data-label="Table" className="cp-tbl-table">
                            {b.table}
                          </td>
                          <td data-label="Guest">
                            <div className="cp-cell2">
                              <span>{b.guestName}</span>
                              <small>{b.phone}</small>
                            </div>
                          </td>
                          <td data-label="Amount">{inr(b.amount)} INR</td>
                          <td data-label="Created">{fmtCreated(b.createdAt)}</td>
                          <td data-label="Action" className="cp-act">
                            <button
                              type="button"
                              className={selected ? "cp-btn-s is-on" : "cp-btn-s"}
                              onClick={() => pickBooking(b.ref)}
                            >
                              {selected ? "Selected" : "Select"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
