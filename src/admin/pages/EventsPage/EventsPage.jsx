import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  Bold,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  ImagePlus,
  Italic,
  List,
  MoreVertical,
  Plus,
  Search,
  Trash2,
  Underline,
  User,
  UsersRound,
  X,
} from "lucide-react";

import { events as initialEvents } from "../../data";
import { formatCurrency, formatNumber, getLocale, useLocaleChange } from "../../locale";
import EventDetails from "../EventDetails/EventDetails";
import "./EventsPage.css";
import AddEventForm from "./AddEvent";

/* =====================================================
   OPTIONS
===================================================== */

const LANGUAGES = [
  "English",
  "Hindi",
  "Marathi",
  "Punjabi",
  "Multiple Languages",
];

const GENRES = [
  "EDM",
  "House",
  "Techno",
  "Bollywood",
  "Commercial",
  "Hip-Hop",
  "Live Music",
  "Other",
];

const CATEGORIES = [
  "Music",
  "Nightlife",
  "Festival",
  "Concert",
  "Day Party",
  "Pool Party",
];

const ORGANISERS = ["Admin", "Event Manager", "System Admin"];
const CLUBS = ["None / Platform-Wide", "Thalaasa", "Goa Club", "Rizztixx"];
const EMPLOYEES = ["Employee 1", "Employee 2", "Box Office", "Door Staff"];
const ARTIST_SUGGESTIONS = ["ARGY", "&Me", "DJ Snake"];

const TICKET_TYPES = [
  "Early Bird",
  "General",
  "VIP",
  "VVIP",
  "Couple",
  "Table",
];

const GST_OPTIONS = ["0", "5", "12", "18", "28"].map((g) => ({
  value: g,
  title: `${g}%`,
  sub: g === "0" ? "No GST" : "Included in price",
}));

// Quick status chips shown above the table, per tab
const STATUS_CHIPS = {
  current: [
    { value: "", label: "All" },
    { value: "ongoing", label: "Ongoing" },
    { value: "upcoming", label: "Upcoming" },
    { value: "draft", label: "Draft" },
  ],
  past: [
    { value: "", label: "All" },
    { value: "completed", label: "Completed" },
    { value: "cancelled", label: "Cancelled" },
  ],
};

const SECTIONS = [
  { id: "ae-basics", label: "Event basics" },
  { id: "ae-schedule", label: "Date & time" },
  { id: "ae-venue", label: "Venue" },
  { id: "ae-details", label: "About & terms" },
  { id: "ae-team", label: "Organiser & team" },
  { id: "ae-fees", label: "Settings & fees" },
  { id: "ae-tickets", label: "Tickets" },
  { id: "ae-table", label: "Table booking", optional: true },
];

/* =====================================================
   HELPERS
===================================================== */

const num = (v) => Number(v) || 0;

const money = (n) =>
  formatCurrency(n, { maximumFractionDigits: 0 });

const formatWhen = (value) => {
  if (!value) return "Date not set";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Date not set";

  return d.toLocaleString(getLocale(), {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
};

// NOTE: the field name "CatagoryDescription" is kept as is, because
// saved events (and EventDetails) may already read it by that name.
const makeTicket = () => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  type: "",
  gst: "0",
  price: "",
  total: "",
  passes: "1",
  cover: "0",
  CatagoryDescription: "",
  online: false,
  offline: false,
});

const scrollToId = (id) => {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
};

// Same key is used for the table rows and for opening the details page
const keyOf = (event) => event.id ?? event.number;

/* ---------- date helpers ---------- */

const pad2 = (n) => String(n).padStart(2, "0");

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

const addDays = (d, n) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

const monthOf = (d) => new Date(d.getFullYear(), d.getMonth(), 1);

const sameDay = (a, b) => Boolean(a && b) && a.getTime() === b.getTime();

const fmtDMY = (d) =>
  `${pad2(d.getDate())}-${pad2(d.getMonth() + 1)}-${d.getFullYear()}`;

const fmtShort = (d) =>
  d.toLocaleDateString(getLocale(), {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

const fmtMonth = (d) =>
  d.toLocaleDateString(getLocale(), { month: "long", year: "numeric" });

// "2026-11-20T20:00"  <->  { date: Date, time: "20:00" }
const splitDT = (value) => {
  if (!value) return { date: null, time: "" };
  const [d, t = ""] = value.split("T");
  const [y, m, day] = d.split("-").map(Number);
  if (!y || !m || !day) return { date: null, time: "" };
  return { date: new Date(y, m - 1, day), time: t.slice(0, 5) };
};

const joinDT = (date, time) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(
    date.getDate()
  )}T${time}`;

const time12 = (t) => {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${pad2(m)} ${h >= 12 ? "PM" : "AM"}`;
};

const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const value = `${pad2(Math.floor(i / 2))}:${i % 2 ? "30" : "00"}`;
  return { value, title: time12(value) };
});

// Always 6 weeks (42 cells), weeks start on Monday
const buildGrid = (view) => {
  const y = view.getFullYear();
  const m = view.getMonth();
  const offset = (new Date(y, m, 1).getDay() + 6) % 7;

  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(y, m, 1 - offset + i);
    return { date, outside: date.getMonth() !== m };
  });
};

const parseLoose = (value) => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

// Quick ranges shown at the top of the calendar (list filter only)
const DATE_PRESETS = [
  {
    label: "Today",
    range: () => {
      const t = startOfDay(new Date());
      return { start: t, end: t };
    },
  },
  {
    label: "This weekend",
    range: () => {
      const t = startOfDay(new Date());
      const day = t.getDay();
      if (day === 0) return { start: t, end: t };
      const sat = addDays(t, 6 - day);
      return { start: day === 6 ? t : sat, end: addDays(sat, 1) };
    },
  },
  {
    label: "Next 7 days",
    range: () => {
      const t = startOfDay(new Date());
      return { start: t, end: addDays(t, 6) };
    },
  },
  {
    label: "This month",
    range: () => {
      const t = new Date();
      return {
        start: new Date(t.getFullYear(), t.getMonth(), 1),
        end: new Date(t.getFullYear(), t.getMonth() + 1, 0),
      };
    },
  },
];

/* ---------- option helpers ---------- */

const TONES = ["mint", "amber", "lavender", "sky", "rose"];

const normOptions = (options) =>
  options.map((o, i) =>
    typeof o === "string"
      ? { value: o, title: o, tone: TONES[i % TONES.length] }
      : { tone: TONES[i % TONES.length], ...o }
  );

const initialsOf = (title) => {
  const words = String(title)
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z0-9]/gi, ""))
    .filter(Boolean);

  if (!words.length) return "·";

  return (
    words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)
  ).toUpperCase();
};

/* =====================================================
   THEME DETECTION (light / dark)
   Order of checks:
   1. data-theme / data-bs-theme / data-mode / data-color-scheme
   2. class names such as "dark", "dark-mode", "light"
   3. the real background colour of the layout around this page
   4. the page text colour
   5. the system setting
   Pass theme="light" or theme="dark" to force one.
===================================================== */

const THEME_ATTRS = [
  "data-theme",
  "data-bs-theme",
  "data-mode",
  "data-color-scheme",
];

const parseColor = (value) => {
  const m = String(value || "").match(/[\d.]+/g);
  if (!m || m.length < 3) return null;
  const [r, g, b] = m.slice(0, 3).map(Number);
  const a = m.length >= 4 ? Number(m[3]) : 1;
  return { r, g, b, a };
};

const luminanceOf = ({ r, g, b }) =>
  (0.299 * r + 0.587 * g + 0.114 * b) / 255;

const ancestorsOf = (startEl) => {
  const list = [];

  for (
    let n = startEl ? startEl.parentElement : null;
    n && n.nodeType === 1;
    n = n.parentElement
  ) {
    list.push(n);
  }

  [document.body, document.documentElement].forEach((e) => {
    if (e && !list.includes(e)) list.push(e);
  });

  return list;
};

const detectDark = (startEl) => {
  if (typeof document === "undefined") return false;

  const roots = ancestorsOf(startEl);

  // 1 + 2. explicit attributes and class names (nearest element wins)
  for (const el of roots) {
    for (const attr of THEME_ATTRS) {
      const v = el.getAttribute(attr);
      if (v) return /dark/i.test(v);
    }

    const cls = typeof el.className === "string" ? el.className : "";

    if (/(^|\s)(dark|dark-mode|dark-theme|theme-dark)(\s|$)/i.test(cls))
      return true;

    if (/(^|\s)(light|light-mode|light-theme|theme-light)(\s|$)/i.test(cls))
      return false;
  }

  // 3. the first visible background around the page
  for (const el of roots) {
    const c = parseColor(getComputedStyle(el).backgroundColor);

    if (c && c.a > 0.6) return luminanceOf(c) < 0.45;
  }

  // 4. the page text colour
  const text = parseColor(getComputedStyle(document.body).color);

  if (text) return luminanceOf(text) > 0.55;

  // 5. the system setting
  return Boolean(
    window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
  );
};

function useDarkMode(theme, rootRef) {
  const [dark, setDark] = useState(false);

  // Layout effect: the theme is known before the first paint, so there is
  // no flash of the wrong colours when the page opens.
  useLayoutEffect(() => {
    if (theme === "light" || theme === "dark") return undefined;

    const update = () => setDark(detectDark(rootRef.current));

    update();

    // Theme toggles usually flip a class a moment after the click
    const onClick = () => {
      setTimeout(update, 60);
      setTimeout(update, 400);
    };

    window.addEventListener("click", onClick);

    const observer = new MutationObserver(update);

    ancestorsOf(rootRef.current).forEach((el) => {
      observer.observe(el, {
        attributes: true,
        attributeFilter: ["class", "style", ...THEME_ATTRS],
      });
    });

    const mq = window.matchMedia
      ? window.matchMedia("(prefers-color-scheme: dark)")
      : null;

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
   HOST FLUSH
   Adds .rz-host to every wrapper between this page and the shell,
   and .rz-shell to the element that holds the sidebar + page, so the
   page frame sits right next to the sidebar (no blue strip / gap).
   The classes are removed again when the page unmounts.
===================================================== */

const SIDEBAR_SELECTOR =
  "aside, nav, [class*='sidebar' i], [class*='side-bar' i], [class*='sidenav' i]";

function useHostFlush(rootRef, watch) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const added = [];

    const add = (el, cls) => {
      if (!el.classList.contains(cls)) {
        el.classList.add(cls);
        added.push([el, cls]);
      }
    };

    let node = root.parentElement;

    while (node && node !== document.body && node !== document.documentElement) {
      const hasSidebar = Array.from(node.children).some(
        (child) => !child.contains(root) && child.matches(SIDEBAR_SELECTOR)
      );

      if (hasSidebar) {
        add(node, "rz-shell");
        break;
      }

      add(node, "rz-host");
      node = node.parentElement;
    }

    return () => added.forEach(([el, cls]) => el.classList.remove(cls));
  }, [rootRef, watch]);
}

/* =====================================================
   POPOVER (shared by the select, the calendar and the row menu)
   Rendered directly under <body>, so no parent transform,
   filter or overflow can shift or clip it. The wrapper copies
   the page classes, so light/dark variables still apply.
===================================================== */

const portalHost = (anchor) => {
  const page = anchor?.closest(".add-event-page, .admin-events-page");
  if (!page) return document.body;

  let host = document.getElementById("ux-portal");

  if (!host) {
    host = document.createElement("div");
    host.id = "ux-portal";
    document.body.appendChild(host);
  }

  const cls = `${page.className} ux-portal`;
  if (host.className !== cls) host.className = cls;

  return host;
};

const POP_GAP = 8; // space between field and popup
const POP_EDGE = 8; // minimum space from screen edge
const LIST_MAX = 300; // tallest dropdown list

// Scroll just enough for the popup to fit under its field. Works for the
// window and for a scrolling wrapper around the page.
const makeRoomBelow = (anchor, pop, width) => {
  pop.style.width = `${width}px`;

  const r = anchor.getBoundingClientRect();
  let need = Math.min(
    Math.ceil(pop.offsetHeight + POP_GAP + POP_EDGE - (window.innerHeight - r.bottom)) + 4,
    r.top - POP_EDGE // never push the field off the screen
  );

  for (let el = anchor.parentElement; el && need > 0; el = el.parentElement) {
    const isPage = el === document.body || el === document.documentElement;
    if (isPage || !/(auto|scroll)/.test(getComputedStyle(el).overflowY)) continue;

    const before = el.scrollTop;
    el.scrollBy({ top: need, behavior: "instant" });
    need -= el.scrollTop - before;
  }

  if (need > 0) window.scrollBy({ top: need, behavior: "instant" });
};

function usePopover(open, close, anchorRef, popRef, options = {}) {
  const { width, minWidth = 0, align = "left", preferBelow = false } = options;
  const [pos, setPos] = useState(null);

  const place = useCallback(() => {
    const anchor = anchorRef.current;
    const pop = popRef.current;
    if (!anchor || !pop) return;

    const r = anchor.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const isList = !width; // selects have no fixed width

    const w = Math.min(width || Math.max(r.width, minWidth), vw - POP_EDGE * 2);

    // set the width first, so the measured height is correct
    pop.style.width = `${w}px`;
    const natural = pop.scrollHeight + pop.offsetHeight - pop.clientHeight;

    let h = Math.min(natural, isList ? LIST_MAX : natural, vh - POP_EDGE * 2);

    const below = vh - r.bottom - POP_GAP - POP_EDGE;
    const above = r.top - POP_GAP - POP_EDGE;

    let top;
    let side = null; // left position when placed beside the field

    if (h <= below) {
      top = r.bottom + POP_GAP;
    } else if (h <= above) {
      top = r.top - POP_GAP - h;
    } else if (isList) {
      // use the bigger side and let the list scroll
      const down = below >= above;
      h = Math.max(down ? below : above, Math.min(h, 160));
      top = down ? r.bottom + POP_GAP : r.top - POP_GAP - h;
    } else {
      // no room above or below: sit beside the field, never on top of it
      top = r.top + r.height / 2 - h / 2;
      if (r.left - POP_GAP - POP_EDGE >= w) side = r.left - POP_GAP - w;
      else if (vw - r.right - POP_GAP - POP_EDGE >= w) side = r.right + POP_GAP;
    }

    top = Math.max(POP_EDGE, Math.min(top, vh - POP_EDGE - h));

    const wanted = align === "right" ? r.right - w : r.left;
    const left = side ?? Math.max(POP_EDGE, Math.min(wanted, vw - w - POP_EDGE));

    setPos({ left, top, width: w, maxHeight: h });
  }, [anchorRef, popRef, width, minWidth, align]);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return undefined;
    }

    if (preferBelow && anchorRef.current && popRef.current) {
      makeRoomBelow(anchorRef.current, popRef.current, width);
    }

    place();

    // measure once more after the browser has finished laying out
    const frame = requestAnimationFrame(place);
    return () => cancelAnimationFrame(frame);
  }, [open, place, preferBelow, width, anchorRef, popRef]);

  useEffect(() => {
    if (!open) return undefined;

    const onDown = (e) => {
      if (
        anchorRef.current?.contains(e.target) ||
        popRef.current?.contains(e.target)
      ) {
        return;
      }
      close();
    };

    const onKey = (e) => {
      if (e.key === "Escape") close();
    };

    // ignore scrolling inside the popup itself
    const onScroll = (e) => {
      if (popRef.current?.contains(e.target)) return;
      place();
    };

    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", onScroll, true);

    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open, close, place, anchorRef, popRef]);

  return pos;
}

const popStyle = (pos) =>
  pos
    ? {
        left: pos.left,
        top: pos.top,
        width: pos.width,
        maxHeight: pos.maxHeight,
      }
    : { left: 0, top: 0, visibility: "hidden" };

/* =====================================================
   CUSTOM SELECT
   size: "md" (forms) · "compact" (toolbar) · "mini" (dense filters)
===================================================== */

function Select({
  id,
  value,
  onChange,
  options,
  placeholder = "Select",
  icon,
  avatar = true,
  size = "md",
  invalid = false,
  disabled = false,
  ariaLabel,
}) {
  const items = normOptions(options);

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const anchorRef = useRef(null);
  const popRef = useRef(null);
  const listId = useId();

  const close = useCallback(() => setOpen(false), []);

  const pos = usePopover(open, close, anchorRef, popRef, {
    minWidth: size === "md" ? 0 : 190,
  });

  const selected = items.find((i) => i.value === value);

  // Keep the highlighted option in view
  useEffect(() => {
    if (!open || !popRef.current) return;
    popRef.current
      .querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active, open, pos]);

  const openMenu = () => {
    if (disabled) return;
    setActive(Math.max(0, items.findIndex((i) => i.value === value)));
    setOpen(true);
  };

  const choose = (item) => {
    onChange(item.value);
    setOpen(false);
  };

  const handleKeyDown = (e) => {
    if (disabled) return;

    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i - 1 + items.length) % items.length);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (items[active]) choose(items[active]);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div className={`ux-select is-${size}`} ref={anchorRef}>
      <button
        id={id}
        type="button"
        className={`ux-trigger${open ? " is-open" : ""}${
          invalid ? " has-error" : ""
        }${icon ? "" : " no-icon"}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleKeyDown}
      >
        {icon && <span className="ux-icon">{icon}</span>}

        <span className={`ux-value${selected ? "" : " is-placeholder"}`}>
          {selected ? selected.title : placeholder}
        </span>

        <ChevronDown size={16} className="ux-chevron" aria-hidden="true" />
      </button>

      {open &&
        createPortal(
          <ul
            id={listId}
            ref={popRef}
            role="listbox"
            className={`ux-pop ux-menu is-${size}`}
            style={popStyle(pos)}
          >
            {items.map((item, index) => {
              const isSelected = item.value === value;

              return (
                <li
                  key={`${item.value}-${index}`}
                  role="option"
                  aria-selected={isSelected}
                  data-index={index}
                  className={`ux-option${isSelected ? " is-selected" : ""}${
                    index === active ? " is-active" : ""
                  }`}
                  onClick={() => choose(item)}
                  onMouseEnter={() => setActive(index)}
                >
                  {avatar && (
                    <span className={`ux-avatar tone-${item.tone}`}>
                      {initialsOf(item.title)}
                    </span>
                  )}

                  <span className="ux-option-text">
                    <strong>{item.title}</strong>
                    {item.sub && <small>{item.sub}</small>}
                  </span>

                  {isSelected && (
                    <Check size={16} strokeWidth={2.5} className="ux-check" />
                  )}
                </li>
              );
            })}
          </ul>,
          portalHost(anchorRef.current)
        )}
    </div>
  );
}

/* Time of day, every 30 minutes, in the same select style */
function TimeSelect({ value, onChange, disabled, ariaLabel }) {
  const options =
    value && !TIME_OPTIONS.some((o) => o.value === value)
      ? [...TIME_OPTIONS, { value, title: time12(value) }].sort((a, b) =>
          a.value.localeCompare(b.value)
        )
      : TIME_OPTIONS;

  return (
    <Select
      ariaLabel={ariaLabel}
      avatar={false}
      disabled={disabled}
      icon={<Clock size={15} />}
      onChange={onChange}
      options={options}
      placeholder="Time"
      value={value}
    />
  );
}

/* =====================================================
   DATE RANGE CALENDAR
===================================================== */

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

function DateRangePicker({
  id,
  start,
  end,
  onChange,
  placeholder = "Select dates",
  size = "md",
  invalid = false,
  ariaLabel,
  clearable = false,
  presets = false,
  align = "left",
}) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => monthOf(start || new Date()));

  const anchorRef = useRef(null);
  const popRef = useRef(null);

  const close = useCallback(() => setOpen(false), []);

  const pos = usePopover(open, close, anchorRef, popRef, {
    width: 300,
    align,
    preferBelow: true,
  });

  const today = startOfDay(new Date());

  const toggle = () => {
    if (!open) setView(monthOf(start || new Date()));
    setOpen((o) => !o);
  };

  const shiftMonth = (delta) =>
    setView((v) => new Date(v.getFullYear(), v.getMonth() + delta, 1));

  const pick = (day) => {
    if (!start || end || day < start) {
      onChange({ start: day, end: null });
      return;
    }

    onChange({ start, end: day });
    setOpen(false);
  };

  const applyPreset = (preset) => {
    const range = preset.range();
    onChange(range);
    setView(monthOf(range.start));
    setOpen(false);
  };

  const triggerText = start
    ? `${fmtDMY(start)} → ${end ? fmtDMY(end) : "…"}`
    : placeholder;

  const footer = !start
    ? "Pick a start date"
    : !end
    ? `${fmtShort(start)} – pick an end date`
    : sameDay(start, end)
    ? `${fmtShort(start)}, ${start.getFullYear()}`
    : `${fmtShort(start)} – ${fmtShort(end)}, ${end.getFullYear()}`;

  return (
    <div className={`ux-select is-${size}`} ref={anchorRef}>
      <button
        id={id}
        type="button"
        className={`ux-trigger${open ? " is-open" : ""}${
          invalid ? " has-error" : ""
        }`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={toggle}
      >
        <span className="ux-icon">
          <CalendarDays size={15} />
        </span>

        <span className={`ux-value${start ? "" : " is-placeholder"}`}>
          {triggerText}
        </span>

        <ChevronDown size={16} className="ux-chevron" aria-hidden="true" />
      </button>

      {open &&
        createPortal(
          <div
            ref={popRef}
            role="dialog"
            aria-label="Choose dates"
            className="ux-pop ux-cal"
            style={popStyle(pos)}
          >
            {presets && (
              <div className="ux-cal-presets" role="group" aria-label="Quick ranges">
                {DATE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className="ux-cal-preset"
                    onClick={() => applyPreset(preset)}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            )}

            <div className="ux-cal-nav">
              <button
                type="button"
                className="ux-cal-arrow"
                aria-label="Previous month"
                onClick={() => shiftMonth(-1)}
              >
                <ChevronLeft size={16} />
              </button>

              <strong aria-live="polite">{fmtMonth(view)}</strong>

              <button
                type="button"
                className="ux-cal-arrow"
                aria-label="Next month"
                onClick={() => shiftMonth(1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <div className="ux-cal-weekdays" aria-hidden="true">
              {WEEKDAYS.map((d, i) => (
                <span key={i}>{d}</span>
              ))}
            </div>

            <div className="ux-cal-grid">
              {buildGrid(view).map(({ date, outside }) => {
                const single = sameDay(start, end);
                const isStart = sameDay(date, start);
                const isEnd = !single && sameDay(date, end);
                const hasRange = Boolean(start && end) && !single;
                const inRange = hasRange && date > start && date < end;

                const cellClass = [
                  "ux-cal-cell",
                  inRange && "in-range",
                  hasRange && isStart && "range-start",
                  hasRange && isEnd && "range-end",
                ]
                  .filter(Boolean)
                  .join(" ");

                const dayClass = [
                  "ux-cal-day",
                  outside && "is-outside",
                  sameDay(date, today) && "is-today",
                  (isStart || (single && sameDay(date, start))) && "is-start",
                  isEnd && "is-end",
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <div className={cellClass} key={date.getTime()}>
                    <button
                      type="button"
                      className={dayClass}
                      aria-label={date.toDateString()}
                      aria-pressed={isStart || isEnd}
                      onClick={() => pick(date)}
                    >
                      {date.getDate()}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="ux-cal-footer">
              <span>{footer}</span>

              {clearable && start && (
                <button
                  type="button"
                  className="ux-cal-clear"
                  onClick={() => {
                    onChange({ start: null, end: null });
                    setOpen(false);
                  }}
                >
                  Clear
                </button>
              )}
            </div>
          </div>,
          portalHost(anchorRef.current)
        )}
    </div>
  );
}

/* A date range plus a start time and an end time.
   Keeps the "YYYY-MM-DDTHH:mm" strings the form already uses. */
function ScheduleRange({
  label,
  required,
  idBase,
  startValue,
  endValue,
  onChange,
  defaultStartTime,
  defaultEndTime,
  error,
}) {
  const s = splitDT(startValue);
  const e = splitDT(endValue);

  const setDates = ({ start, end }) =>
    onChange(
      start ? joinDT(start, s.time || defaultStartTime) : "",
      end ? joinDT(end, e.time || defaultEndTime) : ""
    );

  return (
    <Field
      label={label}
      required={required}
      htmlFor={`${idBase}-dates`}
      error={error}
    >
      <div className="ux-range-row">
        <div className="ux-range-cell ux-range-dates">
          <span className="ux-mini-label">Dates</span>

          <DateRangePicker
            id={`${idBase}-dates`}
            ariaLabel={`${label} dates`}
            invalid={!!error}
            start={s.date}
            end={e.date}
            onChange={setDates}
          />
        </div>

        <div className="ux-range-cell">
          <span className="ux-mini-label">Starts</span>

          <TimeSelect
            ariaLabel={`${label} start time`}
            disabled={!s.date}
            value={s.time}
            onChange={(t) => onChange(joinDT(s.date, t), endValue)}
          />
        </div>

        <div className="ux-range-cell">
          <span className="ux-mini-label">Ends</span>

          <TimeSelect
            ariaLabel={`${label} end time`}
            disabled={!e.date}
            value={e.time}
            onChange={(t) => onChange(startValue, joinDT(e.date, t))}
          />
        </div>
      </div>
    </Field>
  );
}

/* =====================================================
   SMALL FORM PIECES
===================================================== */

function Switch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`ae-switch${checked ? " is-on" : ""}`}
      onClick={() => onChange(!checked)}
    />
  );
}

function ToggleRow({ title, description, checked, onChange }) {
  return (
    <div className="ae-row">
      <div>
        <b>{title}</b>
        {description && <span>{description}</span>}
      </div>

      <Switch checked={checked} onChange={onChange} label={title} />
    </div>
  );
}

function Field({ label, required, optional, error, hint, htmlFor, children }) {
  return (
    <div className="ae-field">
      {label && (
        <label className="ae-label" htmlFor={htmlFor}>
          {label}
          {required && <i>*</i>}
          {optional && <em>Optional</em>}
        </label>
      )}

      {children}

      {error ? (
        <p className="ae-error">{error}</p>
      ) : (
        hint && <p className="ae-hint">{hint}</p>
      )}
    </div>
  );
}

function ChipGroup({ options, value, onToggle, label }) {
  return (
    <div className="ae-chips" role="group" aria-label={label}>
      {options.map((option) => {
        const on = value.includes(option);

        return (
          <button
            key={option}
            type="button"
            aria-pressed={on}
            className={`ae-chip${on ? " is-on" : ""}`}
            onClick={() => onToggle(option)}
          >
            {on && <Check size={13} />}
            {option}
          </button>
        );
      })}
    </div>
  );
}

function SectionCard({ id, number, title, subtitle, action, children }) {
  return (
    <section className="ae-card" id={id}>
      <div className="ae-card-head">
        <span className="ae-num">{number}</span>

        <div className="ae-card-title">
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>

        {action}
      </div>

      {children}
    </section>
  );
}

function ImageUpload({ image, onPick, onClear, label, hint, ratio }) {
  return (
    <div className="ae-upload">
      {image ? (
        <>
          <div className="ae-upload-preview" style={{ aspectRatio: ratio }}>
            <img src={image.preview} alt={`${label} preview`} />
          </div>

          <div className="ae-upload-actions">
            <label className="ae-btn ae-btn-sm">
              <ImagePlus size={14} />
              Change
              <input type="file" accept="image/*" hidden onChange={onPick} />
            </label>

            <button
              type="button"
              className="ae-btn ae-btn-sm ae-btn-danger"
              onClick={onClear}
            >
              <Trash2 size={14} />
              Delete
            </button>
          </div>
        </>
      ) : (
        <label className="ae-dropzone" style={{ aspectRatio: ratio }}>
          <ImagePlus size={26} />
          <b>{label}</b>
          <span>{hint}</span>
          <input type="file" accept="image/*" hidden onChange={onPick} />
        </label>
      )}
    </div>
  );
}

/* Text area with a working B / I / U / list toolbar */
function RichField({
  id,
  label,
  value,
  onChange,
  placeholder,
  error,
  hint,
  max = 2000,
}) {
  const ref = useRef(null);

  const format = (kind) => {
    const el = ref.current;
    if (!el) return;

    const start = el.selectionStart;
    const end = el.selectionEnd;
    const picked = value.slice(start, end) || "text";

    const wraps = {
      bold: ["**", "**"],
      italic: ["_", "_"],
      underline: ["<u>", "</u>"],
      list: ["- ", ""],
    };

    const [before, after] = wraps[kind];
    const next =
      value.slice(0, start) + before + picked + after + value.slice(end);

    onChange(next.slice(0, max));

    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(
        start + before.length,
        start + before.length + picked.length
      );
    });
  };

  return (
    <div className="ae-field">
      <label className="ae-label" htmlFor={id}>
        {label}
        <i>*</i>
      </label>

      <div className={`ae-editor${error ? " has-error" : ""}`}>
        <div className="ae-editor-bar" role="toolbar" aria-label="Formatting">
          <button type="button" aria-label="Bold" onClick={() => format("bold")}>
            <Bold size={15} />
          </button>
          <button
            type="button"
            aria-label="Italic"
            onClick={() => format("italic")}
          >
            <Italic size={15} />
          </button>
          <button
            type="button"
            aria-label="Underline"
            onClick={() => format("underline")}
          >
            <Underline size={15} />
          </button>
          <button
            type="button"
            aria-label="Bulleted list"
            onClick={() => format("list")}
          >
            <List size={15} />
          </button>
        </div>

        <textarea
          id={id}
          ref={ref}
          maxLength={max}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>

      <div className="ae-count-row">
        {error ? (
          <span className="ae-error">{error}</span>
        ) : (
          <span className="ae-hint">{hint}</span>
        )}

        <span className="ae-hint">
          {value.length}/{max}
        </span>
      </div>
    </div>
  );
}

/* Page header: title with a lilac accent word and a subtitle */
function PageTop({ title, accent, subtitle }) {
  return (
    <header className="rz-top">
      <div>
        <h1>
          {title} {accent && <em>{accent}</em>}
        </h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
    </header>
  );
}

/* =====================================================
   ADD EVENT FORM
===================================================== */

const EVENT_FORM_DATA = {
  SECTIONS, LANGUAGES, GENRES, CATEGORIES, ORGANISERS, CLUBS, EMPLOYEES,
  ARTIST_SUGGESTIONS, TICKET_TYPES, GST_OPTIONS, num, money, formatWhen,
  makeTicket, scrollToId,
};

const EVENT_FORM_UI = {
  PageTop, Select, ScheduleRange, Switch, ToggleRow, Field, ChipGroup,
  SectionCard, ImageUpload, RichField,
};


/* =====================================================
   EVENTS LIST · HELPERS
===================================================== */

const isPastStatus = (status) =>
  ["completed", "past", "ended", "cancelled"].includes(
    String(status || "").toLowerCase()
  );

const statusKey = (status) =>
  String(status || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-");

const hashOf = (value) => {
  let h = 0;
  for (const ch of String(value || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
};

const hasClock = (value) => /\d{1,2}:\d{2}/.test(String(value || ""));

const dayLabel = (d) =>
  `${d.toLocaleDateString(getLocale(), { weekday: "short" })} ${formatNumber(d.getDate())} ${d.toLocaleDateString(
    getLocale(),
    { month: "short" }
  )}`;

const clockLabel = (d) =>
  d.toLocaleTimeString(getLocale(), { hour: "numeric", minute: "2-digit" });

// Everything the "When" column needs, from either the form fields or the sample data
const whenOf = (item) => {
  const rawStart = item.eventStart || item.date;
  const start = parseLoose(rawStart);

  if (!start) return { fallback: rawStart ? String(rawStart) : "Date not set" };

  const end = parseLoose(item.eventEnd);
  const sameDate = !end || sameDay(startOfDay(start), startOfDay(end));

  let time = "";

  if (hasClock(rawStart)) {
    time = clockLabel(start);
    if (end && hasClock(item.eventEnd)) time += ` – ${clockLabel(end)}`;
  }

  return {
    month: start.toLocaleDateString(getLocale(), { month: "short" }),
    day: formatNumber(start.getDate()),
    range: sameDate ? dayLabel(start) : `${dayLabel(start)} - ${dayLabel(end)}`,
    time,
  };
};

// Sold / capacity / price range. Reads the form's ticketDetails first, then
// capacity-style fields. Adjust here if your data uses different names.
const ticketStats = (item) => {
  const list = Array.isArray(item.ticketDetails) ? item.ticketDetails : [];
  const sold = num(item.sold);

  let capacity = num(
    item.capacity ?? item.totalTickets ?? item.totalCapacity ?? item.ticketsTotal
  );

  let priceText = typeof item.tickets === "string" ? item.tickets : "";

  if (list.length) {
    capacity = capacity || list.reduce((sum, t) => sum + num(t.total), 0);

    const prices = list
      .filter((t) => t.price !== "" && t.price != null)
      .map((t) => num(t.price));

    if (prices.length) {
      const lo = Math.min(...prices);
      const hi = Math.max(...prices);
      priceText = lo === hi ? money(lo) : `${money(lo)} – ${money(hi)}`;
    }
  }

  const pct = capacity ? Math.min(100, (sold / capacity) * 100) : 0;

  return { sold, capacity, priceText, pct };
};

const artistsOf = (item) =>
  String(item.artist || "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);

/* Three-dot menu at the end of each row */
function RowMenu({ name, onView, onDelete }) {
  const [open, setOpen] = useState(false);

  const anchorRef = useRef(null);
  const popRef = useRef(null);

  const close = useCallback(() => setOpen(false), []);

  const pos = usePopover(open, close, anchorRef, popRef, {
    width: 184,
    align: "right",
  });

  const run = (fn) => {
    setOpen(false);
    fn();
  };

  // Clicks and keys here must not open the row's details page
  return (
    <div
      className="ev-menu"
      ref={anchorRef}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className={`ev-kebab${open ? " is-open" : ""}`}
        aria-label={`Actions for ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <MoreVertical size={17} />
      </button>

      {open &&
        createPortal(
          <div
            ref={popRef}
            role="menu"
            className="ux-pop ev-menu-pop"
            style={popStyle(pos)}
          >
            <button
              type="button"
              role="menuitem"
              className="ev-menu-item"
              onClick={() => run(onView)}
            >
              <Eye size={15} />
              View details
            </button>

            <button
              type="button"
              role="menuitem"
              className="ev-menu-item is-danger"
              onClick={() => run(onDelete)}
            >
              <Trash2 size={15} />
              Delete event
            </button>
          </div>,
          portalHost(anchorRef.current)
        )}
    </div>
  );
}

/* =====================================================
   EVENTS PAGE
===================================================== */

export default function EventsPage({ theme = "auto" }) {
  useLocaleChange();
  const rootRef = useRef(null);
  const searchRef = useRef(null);

  const dark = useDarkMode(theme, rootRef);

  const [tab, setTab] = useState("current");
  const [query, setQuery] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [eventList, setEventList] = useState(initialEvents);
  const [viewKey, setViewKey] = useState(null);

  /* key of the event being edited (Update event). null = not editing */
  const [editKey, setEditKey] = useState(null);

  const [artistFilter, setArtistFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateRange, setDateRange] = useState({ start: null, end: null });

  const selectedEvent =
    viewKey === null ? null : eventList.find((e) => keyOf(e) === viewKey);

  const editingEvent =
    editKey === null ? null : eventList.find((e) => keyOf(e) === editKey);

  // Re-run when the root element is swapped (list <-> details <-> add / edit form)
  useHostFlush(
    rootRef,
    `${showAdd}-${Boolean(selectedEvent)}-${Boolean(editingEvent)}`
  );

  // Press "/" anywhere on the list to jump to the search box
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;

      const t = e.target;
      const tag = t && t.tagName;

      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        (t && t.isContentEditable)
      ) {
        return;
      }

      if (!searchRef.current) return;

      e.preventDefault();
      searchRef.current.focus();
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const artistOptions = useMemo(() => {
    const fromData = eventList.flatMap((item) =>
      artistsOf(item).filter((name) => name !== "Not Assigned")
    );

    const names = Array.from(new Set([...ARTIST_SUGGESTIONS, ...fromData]));

    return [{ value: "", title: "All artists" }, ...names];
  }, [eventList]);

  const counts = useMemo(
    () => ({
      current: eventList.filter((e) => !isPastStatus(e.status)).length,
      past: eventList.filter((e) => isPastStatus(e.status)).length,
    }),
    [eventList]
  );

  const stats = useMemo(() => {
    const current = eventList.filter((e) => !isPastStatus(e.status));
    const is = (e, s) => String(e.status || "").toLowerCase() === s;

    return {
      live: current.filter((e) => is(e, "ongoing")).length,
      soon: current.filter((e) => is(e, "upcoming")).length,
      sold: current.reduce((sum, e) => sum + num(e.sold), 0),
      capacity: current.reduce((sum, e) => sum + ticketStats(e).capacity, 0),
    };
  }, [eventList]);

  const filteredEvents = useMemo(() => {
    const needle = query.trim().toLowerCase();

    return eventList.filter((item) => {
      const isPast = isPastStatus(item.status);

      const matchesTab = tab === "past" ? isPast : !isPast;

      const matchesSearch = `${item.name} ${item.artist} ${item.venue} ${item.number}`
        .toLowerCase()
        .includes(needle);

      const matchesArtist =
        !artistFilter ||
        String(item.artist || "")
          .toLowerCase()
          .includes(artistFilter.toLowerCase());

      const matchesStatus =
        !statusFilter ||
        String(item.status || "").toLowerCase() === statusFilter;

      let matchesDate = true;

      if (dateRange.start) {
        const d = parseLoose(item.eventStart || item.date);

        if (d) {
          const day = startOfDay(d);
          const to = dateRange.end || dateRange.start;
          matchesDate = day >= dateRange.start && day <= to;
        }
      }

      return (
        matchesTab &&
        matchesSearch &&
        matchesArtist &&
        matchesStatus &&
        matchesDate
      );
    });
  }, [eventList, tab, query, artistFilter, statusFilter, dateRange]);

  const handleSaveEvent = (newEvent) => {
    setEventList((prev) => [newEvent, ...prev]);
    setShowAdd(false);
    setTab("current");
    setStatusFilter("");
    setQuery("");
  };

  /* UPDATE EVENT
     The form returns the full saved event (the old event with the edits
     merged in, so id / number / sold are kept). Replace it in the list,
     then go back to the details page, which now shows the new data.
     If your backend is used here, await the API call first and then
     replace the event with the response. */
  const handleUpdateEvent = async (updated) => {
    const key = editKey;

    setEventList((prev) =>
      prev.map((e) => (keyOf(e) === key ? { ...e, ...updated } : e))
    );

    // the key can change only if the id changed; keep the details page open
    setViewKey(keyOf({ ...(editingEvent || {}), ...updated }));
    setEditKey(null);
  };

  const handleStatusChange = (status) => {
    setEventList((prev) =>
      prev.map((e) => (keyOf(e) === viewKey ? { ...e, status } : e))
    );
  };

  const deleteByKey = (key) => {
    setEventList((prev) => prev.filter((e) => keyOf(e) !== key));
  };

  const handleDelete = () => {
    deleteByKey(viewKey);
    setViewKey(null);
  };

  const switchTab = (next) => {
    setTab(next);
    setStatusFilter("");
  };

  const statusOptions = STATUS_CHIPS[tab].map((chip) => ({
    value: chip.value,
    title: chip.label,
  }));

  const activeFilters = [
    query.trim(),
    statusFilter,
    artistFilter,
    dateRange.start,
  ].filter(Boolean).length;

  const resetFilters = () => {
    setQuery("");
    setStatusFilter("");
    setArtistFilter("");
    setDateRange({ start: null, end: null });
  };

  /* ---------- UPDATE EVENT PAGE (Add Event form in edit mode) ---------- */

  if (editingEvent) {
    return (
      <AddEventForm
        key={`edit-${editKey}`}
        data={EVENT_FORM_DATA}
        ui={EVENT_FORM_UI}
        theme={theme}
        event={editingEvent}
        onBack={() => setEditKey(null)}
        onUpdate={handleUpdateEvent}
      />
    );
  }

  /* ---------- ADD EVENT PAGE ---------- */

  if (showAdd) {
    return (
      <AddEventForm
        data={EVENT_FORM_DATA}
        ui={EVENT_FORM_UI}
        theme={theme}
        onBack={() => setShowAdd(false)}
        onSave={handleSaveEvent}
      />
    );
  }

  /* ---------- EVENT DETAILS PAGE ---------- */

  if (selectedEvent) {
    return (
      <div
        ref={rootRef}
        className={`rz-page admin-events-page${dark ? " rz-dark is-dark" : ""}`}
      >
        <div className="rz-app">
          <EventDetails
            event={selectedEvent}
            onBack={() => setViewKey(null)}
            onDelete={handleDelete}
            onStatusChange={handleStatusChange}
            onEdit={(ev) => setEditKey(keyOf(ev))}
          />
        </div>
      </div>
    );
  }

  /* ---------- EVENTS LIST ---------- */

  return (
    <div
      ref={rootRef}
      className={`rz-page admin-events-page${dark ? " rz-dark is-dark" : ""}`}
    >
      <div className="rz-app">
        <PageTop
          title="Events"
          accent="List"
          subtitle={`${formatNumber(counts.current)} current · ${formatNumber(counts.past)} past events`}
        />

        <div className="ev-content">
          {/* SUMMARY */}

          <section className="ev-stats" aria-label="Events summary">
            <div className="ev-stat">
              <span className="ev-stat-label">Live now</span>
              <strong className="ev-stat-value">{stats.live}</strong>
            </div>

            <div className="ev-stat">
              <span className="ev-stat-label">Starting soon</span>
              <strong className="ev-stat-value">{stats.soon}</strong>
            </div>

            <div className="ev-stat">
              <span className="ev-stat-label">Tickets sold</span>
              <strong className="ev-stat-value">
                {formatNumber(stats.sold)}
                {stats.capacity > 0 && (
                  <small>of {formatNumber(stats.capacity)}</small>
                )}
              </strong>
            </div>
          </section>

          {/* TABS + ACTIONS */}

          <div className="ev-bar">
            <div className="ev-tabs" role="tablist">
              {[
                { id: "current", label: "Current" },
                { id: "past", label: "Past" },
              ].map((item) => (
                <button
                  key={item.id}
                  role="tab"
                  type="button"
                  aria-selected={tab === item.id}
                  className={`ev-tab${tab === item.id ? " is-active" : ""}`}
                  onClick={() => switchTab(item.id)}
                >
                  {item.label}
                  <span className="ev-tab-count">{formatNumber(counts[item.id])}</span>
                </button>
              ))}
            </div>

            <div className="ev-bar-actions">
              <button className="admin-secondary-button" type="button">
                <UsersRound size={16} />
                Clubs
              </button>

              <button
                className="admin-primary-button"
                onClick={() => setShowAdd(true)}
                type="button"
              >
                <Plus size={16} />
                Add event
              </button>
            </div>
          </div>

          {/* FILTERS */}

          <section className="ev-filters" aria-label="Filters">
            <div className="ev-filters-head">
              <h3>Filters</h3>
              <span>
                {activeFilters
                  ? `${activeFilters} ${activeFilters === 1 ? "filter" : "filters"} applied`
                  : "No filters applied"}
              </span>
            </div>

            <div className="ev-filter-grid">
              <div className="ev-field ev-field-search">
                <label className="ev-field-label" htmlFor="ev-search">
                  Search
                </label>

                <div className="admin-search-bar ev-search">
                  <Search size={17} />

                  <input
                    id="ev-search"
                    ref={searchRef}
                    placeholder="Event, artist, venue or ID"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />

                  {query ? (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => setQuery("")}
                    >
                      <X size={16} />
                    </button>
                  ) : (
                    <kbd className="ev-kbd" aria-hidden="true">
                      /
                    </kbd>
                  )}
                </div>
              </div>

              <div className="ev-field">
                <label className="ev-field-label" htmlFor="ev-status">
                  Status
                </label>

                <Select
                  id="ev-status"
                  avatar={false}
                  icon={<List size={15} />}
                  options={statusOptions}
                  placeholder="All"
                  value={statusFilter}
                  onChange={setStatusFilter}
                />
              </div>

              <div className="ev-field">
                <label className="ev-field-label" htmlFor="ev-artist">
                  Artist
                </label>

                <Select
                  id="ev-artist"
                  avatar={false}
                  icon={<User size={15} />}
                  options={artistOptions}
                  placeholder="All artists"
                  value={artistFilter}
                  onChange={setArtistFilter}
                />
              </div>

              <div className="ev-field">
                <label className="ev-field-label" htmlFor="ev-date">
                  Date range
                </label>

                <DateRangePicker
                  id="ev-date"
                  clearable
                  end={dateRange.end}
                  onChange={setDateRange}
                  placeholder="Any date"
                  start={dateRange.start}
                />
              </div>
            </div>

            <div className="ev-filters-foot">
              <div className="ev-quick" role="group" aria-label="Quick date ranges">
                {DATE_PRESETS.map((preset) => {
                  const r = preset.range();
                  const on =
                    sameDay(dateRange.start, r.start) &&
                    sameDay(dateRange.end, r.end);

                  return (
                    <button
                      key={preset.label}
                      type="button"
                      aria-pressed={on}
                      className={`ev-quick-pill${on ? " is-on" : ""}`}
                      onClick={() => setDateRange(on ? { start: null, end: null } : r)}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                className="ev-reset"
                disabled={!activeFilters}
                onClick={resetFilters}
              >
                Reset filters
              </button>
            </div>

            <p className="ev-note">
              Search matches event name, artist, venue or ID. Press / to jump to
              the search box.
            </p>
          </section>

          {/* EVENTS TABLE */}

          <div className="ev-table-card">
            <div className="ev-table-wrap">
              <table className="ev-table">
                <colgroup>
                  <col className="ev-col-event" />
                  <col className="ev-col-when" />
                  <col className="ev-col-artist" />
                  <col className="ev-col-tickets" />
                  <col className="ev-col-status" />
                  <col className="ev-col-menu" />
                </colgroup>

                <thead>
                  <tr>
                    <th>Event</th>
                    <th>When</th>
                    <th>Artist</th>
                    <th>Tickets</th>
                    <th>Status</th>
                    <th>
                      <span className="ev-sr">Actions</span>
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredEvents.map((item, index) => {
                    const when = whenOf(item);
                    const tix = ticketStats(item);
                    const artists = artistsOf(item);
                    const firstArtist = artists[0] || "Not Assigned";
                    const status = statusKey(item.status);

                    const idText = String(item.number ?? "").startsWith("EV-")
                      ? item.number
                      : `#${item.number}`;

                    const sub = [
                      item.number != null && `Event ${idText}`,
                      item.venue,
                    ]
                      .filter(Boolean)
                      .join(" · ");

                    return (
                      <tr
                        key={keyOf(item) ?? index}
                        className="is-clickable"
                        style={{ "--event-index": index }}
                        tabIndex={0}
                        aria-label={`View ${item.name}`}
                        onClick={() => setViewKey(keyOf(item))}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setViewKey(keyOf(item));
                          }
                        }}
                      >
                        <td>
                          <div className="ev-event">
                            <span
                              className={`ev-tile g${hashOf(item.name) % 5}`}
                              aria-hidden="true"
                            >
                              {item.image ? (
                                <img src={item.image} alt="" />
                              ) : (
                                String(item.name || "?")
                                  .trim()
                                  .charAt(0)
                                  .toUpperCase()
                              )}
                            </span>

                            <div className="ev-event-text">
                              <strong title={item.name}>{item.name}</strong>
                              <small title={sub}>{sub}</small>
                            </div>
                          </div>
                        </td>

                        <td>
                          {when.fallback ? (
                            <span className="ev-when-fallback">
                              {when.fallback}
                            </span>
                          ) : (
                            <div className="ev-when">
                              <span className="ev-date-badge">
                                <small>{when.month}</small>
                                <b>{when.day}</b>
                              </span>

                              <div className="ev-when-text">
                                <strong>{when.range}</strong>
                                {when.time && <small>{when.time}</small>}
                              </div>
                            </div>
                          )}
                        </td>

                        <td>
                          <div className="ev-artist">
                            <span
                              className={`ev-artist-avatar tone-${
                                TONES[hashOf(firstArtist) % TONES.length]
                              }`}
                              aria-hidden="true"
                            >
                              {initialsOf(firstArtist)}
                            </span>

                            <div className="ev-artist-text">
                              <strong title={artists.join(", ")}>
                                {firstArtist}
                                {artists.length > 1 && (
                                  <em>+{artists.length - 1}</em>
                                )}
                              </strong>
                              <small>{item.type}</small>
                            </div>
                          </div>
                        </td>

                        <td>
                          <div className="ev-tickets">
                            <span className="ev-sold">
                              <b>{formatNumber(tix.sold)}</b>
                              {tix.capacity > 0 && ` / ${formatNumber(tix.capacity)}`} sold
                            </span>

                            {tix.capacity > 0 && (
                              <div
                                className="ev-progress"
                                role="progressbar"
                                aria-label="Tickets sold"
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={Math.round(tix.pct)}
                              >
                                <i style={{ width: `${tix.pct}%` }} />
                              </div>
                            )}

                            {tix.priceText && (
                              <small className="ev-price">{tix.priceText}</small>
                            )}
                          </div>
                        </td>

                        <td>
                          <span className={`admin-status-pill ${status}`}>
                            <span className="admin-status-dot" />
                            {item.status}
                          </span>
                        </td>

                        <td className="ev-cell-menu">
                          <RowMenu
                            name={item.name}
                            onView={() => setViewKey(keyOf(item))}
                            onDelete={() => {
                              if (
                                window.confirm(
                                  `Delete "${item.name}"? This can't be undone.`
                                )
                              ) {
                                deleteByKey(keyOf(item));
                              }
                            }}
                          />
                        </td>
                      </tr>
                    );
                  })}

                  {filteredEvents.length === 0 && (
                    <tr>
                      <td className="ev-empty" colSpan={6}>
                        No {tab} events match these filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="ev-table-foot">
              Showing {formatNumber(filteredEvents.length)} of {formatNumber(counts[tab])} {tab} events
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
