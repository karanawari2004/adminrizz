import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft, Building2, CalendarDays, Check, MapPin, Percent,
  Plus, RotateCcw, Save, Ticket, Trash2, User, X,
} from "lucide-react";
import { formatNumber, useLocaleChange } from "../../locale";
import "./AddEvent.css";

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
   EDIT MODE  (Update Event)

   Shows
   - every field the Event Details page shows: all languages, genres,
     categories, artists, dates, venue, layout, about, terms, organiser,
     booking %, every ticket type (with how many are already sold),
     plus a read-only summary (ID, status, tickets sold).

   Saves
   - only the fields you changed are written onto the saved event.
     Everything else (id, number, sold, extra backend fields ...) stays
     exactly as it was.
   - onUpdate(updatedEvent, changes): `changes` holds just the changed
     fields (handy for a PATCH request).

   Validates
   - only the sections you edited can block saving, so an older event
     with an empty optional-looking section can still be updated.
     Publishing a draft still needs every required section.
===================================================== */

const BLANK_FORM = {
  title: "",
  location: "",
  eventStart: "",
  eventEnd: "",
  bookingStart: "",
  bookingEnd: "",
  language: [],
  genres: [],
  organiser: "",
  club: "None / Platform-Wide",
  employees: [],
  artists: [],
  categories: [],
  description: "",
  terms: "",
  bookingPercentage: "",
  fixedTableFee: "200",
  venueAnnouncement: false,
  sponsored: false,
  eighteenthEvent: false,
  clubTableBooking: false,
  layoutDescription: "",
};

const TICKET_KEYS = [
  "ticketDetails",
  "tickets",
  "ticketTypes",
  "ticket_types",
  "ticketCategories",
];

const TBA_VENUE = "Venue to be announced";

/* Which form fields belong to which section */
const SECTION_FIELDS = {
  "ae-basics": ["title", "language", "genres", "categories", "artists"],
  "ae-schedule": ["eventStart", "eventEnd", "bookingStart", "bookingEnd"],
  "ae-venue": ["location", "venueAnnouncement", "layoutDescription"],
  "ae-details": ["description", "terms"],
  "ae-team": ["organiser", "club", "employees"],
  "ae-fees": ["sponsored", "eighteenthEvent", "bookingPercentage", "fixedTableFee"],
  "ae-table": ["clubTableBooking"],
};

const FIELD_LABELS = {
  title: "Title",
  language: "Language",
  genres: "Genres",
  categories: "Categories",
  artists: "Artists",
  eventStart: "Event start",
  eventEnd: "Event end",
  bookingStart: "Booking opens",
  bookingEnd: "Booking closes",
  location: "Location",
  venueAnnouncement: "Venue to be announced",
  layoutDescription: "Layout description",
  description: "About",
  terms: "Terms",
  organiser: "Organiser",
  club: "Club",
  employees: "Employees",
  sponsored: "Sponsored",
  eighteenthEvent: "18+ event",
  bookingPercentage: "Booking %",
  fixedTableFee: "Table booking fee",
  clubTableBooking: "Club table booking",
};

/* "a, b" | ["a", { name: "b" }] -> ["a", "b"] */
const listOf = (...values) => {
  const name = (x) =>
    typeof x === "object" && x
      ? String(x.name || x.title || x.label || x.value || "")
      : String(x ?? "");

  for (const v of values) {
    if (Array.isArray(v) && v.length) {
      const list = v.map(name).map((x) => x.trim()).filter(Boolean);
      if (list.length) return list;
    }

    if (typeof v === "string" && v.trim()) {
      return v
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);
    }
  }

  return [];
};

/* Option strings of a list (options can be strings or { value }) */
const optionValues = (options) =>
  (options || []).map((o) => (typeof o === "object" && o ? o.value : o));

/* Use the option's own spelling when the value matches it (any case) */
const canon = (options, value) => {
  const text = String(value ?? "").trim();
  if (!text) return "";

  const hit = optionValues(options).find(
    (o) => String(o).toLowerCase() === text.toLowerCase()
  );

  return hit !== undefined ? String(hit) : text;
};

/* Preset options + any extra values from the event that are not in them */
const withExtras = (options, extras) => {
  const base = options || [];
  const have = optionValues(base).map((o) => String(o).toLowerCase());
  const add = [];

  extras.filter(Boolean).forEach((x) => {
    const key = String(x).toLowerCase();

    if (!have.includes(key)) {
      have.push(key);
      add.push(String(x));
    }
  });

  return add.length ? [...base, ...add] : base;
};

const pad2 = (n) => String(n).padStart(2, "0");

const localInput = (d) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(
    d.getHours()
  )}:${pad2(d.getMinutes())}`;

/* Value for the schedule pickers, always "YYYY-MM-DDTHH:mm".
   - values saved by this form are kept as they are
   - "2026-12-08" gets midnight as the time
   - UTC / offset values ("...Z", "+05:30") become local time
   - any other readable text ("Dec 8, 2026 8 PM") is parsed */
const whenOf = (value) => {
  if (!value) return "";

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "" : localInput(value);
  }

  const text = String(value).trim();

  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return `${text}T00:00`;

  const hasZone = /(Z|[+-]\d\d:?\d\d)$/.test(text);

  if (!hasZone && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(text)) {
    return text.slice(0, 16);
  }

  const d = new Date(text);

  return Number.isNaN(d.getTime()) ? "" : localInput(d);
};

/* Some events store the range in eventStart ("14 Nov, 7 PM to 21 Nov, 11 PM") */
const rangeOf = (event) => {
  const start = event.eventStart || event.date || "";
  const end = event.eventEnd || "";

  if (!end && typeof start === "string" && / to /i.test(start)) {
    const [a, ...rest] = start.split(/ to /i);
    return { start: a.trim(), end: rest.join(" to ").trim() };
  }

  return { start, end };
};

const textOf = (v) => (v === undefined || v === null ? "" : String(v));

const dedupe = (list) => Array.from(new Set(list));

const buildSeed = (event, makeTicket, data) => {
  if (!event) {
    return {
      form: { ...BLANK_FORM },
      tickets: [makeTicket()],
      eventImage: null,
      layoutImage: null,
    };
  }

  const range = rangeOf(event);

  const rawArtists = Array.isArray(event.artists)
    ? event.artists
    : Array.isArray(event.artist)
    ? event.artist
    : listOf(event.artists, event.artist);

  const artists = rawArtists
    .map((a) =>
      typeof a === "object" && a ? String(a.name || a.title || "") : String(a || "")
    )
    .map((a) => a.trim())
    .filter((a) => a && a !== "Not Assigned");

  const venueRaw = textOf(event.venue).trim();
  const isTba = !!event.venueAnnouncement || venueRaw === TBA_VENUE;
  const venueText = venueRaw && venueRaw !== TBA_VENUE ? venueRaw : "";

  const clubRaw = textOf(
    typeof event.club === "object" && event.club ? event.club.name : event.club
  ).trim();

  const form = {
    ...BLANK_FORM,
    title: textOf(event.name ?? event.title),
    location: textOf(event.location || venueText),
    eventStart: whenOf(range.start),
    eventEnd: whenOf(range.end),
    bookingStart: whenOf(event.bookingStart),
    bookingEnd: whenOf(event.bookingEnd),
    language: dedupe(
      listOf(event.language).map((l) => canon(data.LANGUAGES, l))
    ),
    genres: dedupe(
      listOf(event.genres, event.genre, event.type).map((g) =>
        canon(data.GENRES, g)
      )
    ),
    organiser: canon(data.ORGANISERS, textOf(event.organiser)),
    club: clubRaw ? canon(data.CLUBS, clubRaw) : BLANK_FORM.club,
    employees: dedupe(
      listOf(event.employees).map((x) => canon(data.EMPLOYEES, x))
    ),
    artists: dedupe(artists),
    categories: dedupe(
      listOf(event.categories, event.category).map((c) =>
        canon(data.CATEGORIES, c)
      )
    ),
    description: textOf(event.description),
    terms: textOf(event.terms),
    bookingPercentage: textOf(event.bookingPercentage),
    fixedTableFee:
      event.fixedTableFee === undefined || event.fixedTableFee === null
        ? BLANK_FORM.fixedTableFee
        : String(event.fixedTableFee),
    venueAnnouncement: isTba,
    sponsored: !!event.sponsored,
    eighteenthEvent: !!event.eighteenthEvent,
    clubTableBooking: !!event.clubTableBooking,
    layoutDescription: textOf(event.layoutDescription),
  };

  const key = TICKET_KEYS.find((k) => Array.isArray(event[k]) && event[k].length);

  const tickets = (key ? event[key] : [])
    .filter((t) => t && typeof t === "object")
    .map((t, i) => {
      const blank = makeTicket();

      return {
        ...blank,
        ...t,
        id: t.id ?? t._id ?? `${blank.id}-${i}`,
        type: canon(
          data.TICKET_TYPES,
          t.type ?? t.name ?? t.ticketType ?? t.category ?? ""
        ),
        gst: String(t.gst ?? blank.gst).replace("%", "").trim(),
        price: t.price ?? "",
        total:
          t.total ?? t.totalTickets ?? t.quantity ?? t.totalQuantity ?? t.capacity ?? "",
        passes: t.passes ?? blank.passes,
        cover: t.cover ?? blank.cover,
        CatagoryDescription:
          t.CatagoryDescription ?? t.description ?? t.ticketDescription ?? "",
        online: t.online ?? blank.online,
        offline: t.offline ?? blank.offline,
      };
    });

  return {
    form,
    tickets: tickets.length ? tickets : [makeTicket()],
    eventImage: event.image ? { file: null, preview: String(event.image) } : null,
    layoutImage: event.layoutImage
      ? { file: null, preview: String(event.layoutImage) }
      : null,
  };
};

const signatureOf = (form, tickets, eventImage, layoutImage) =>
  JSON.stringify({
    form,
    tickets,
    a: eventImage?.preview || "",
    b: layoutImage?.preview || "",
  });

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const previewOf = (img) => img?.preview || "";


/* Props
     onBack, onSave(event)   - create flow (unchanged)
     event                   - pass an event to open the page in EDIT mode
     onUpdate(event, changes)- called when the edit is saved (async is fine).
                               `event` is the saved event with only the changed
                               fields applied, `changes` holds just those fields.
                               Falls back to onSave when not passed.
     theme, data, ui         - unchanged */
export default function AddEventForm({
  onBack,
  onSave,
  onUpdate,
  event,
  theme = "auto",
  data,
  ui,
}) {
  useLocaleChange();
  const {
    SECTIONS, LANGUAGES, GENRES, CATEGORIES, ORGANISERS, CLUBS, EMPLOYEES,
    ARTIST_SUGGESTIONS, TICKET_TYPES, GST_OPTIONS, num, money, formatWhen,
    makeTicket, scrollToId,
  } = data;
  const {
    PageTop, Select, ScheduleRange, Switch, ToggleRow, Field, ChipGroup,
    SectionCard, ImageUpload, RichField,
  } = ui;
  const rootRef = useRef(null);
  const dark = useDarkMode(theme, rootRef);

  useHostFlush(rootRef);

  const isEdit = !!event;
  const isDraftEvent = isEdit && String(event.status || "").toLowerCase() === "draft";

  /* Update mode: only the sections you edited can block saving.
     Create mode and "Publish draft": every required section counts. */
  const scoped = isEdit && !isDraftEvent;

  const seed = useRef(null);
  if (!seed.current) seed.current = buildSeed(event, makeTicket, data);

  const [form, setForm] = useState(seed.current.form);
  const [artistDraft, setArtistDraft] = useState("");
  const [eventImage, setEventImage] = useState(seed.current.eventImage);
  const [layoutImage, setLayoutImage] = useState(seed.current.layoutImage);
  const [tickets, setTickets] = useState(seed.current.tickets);
  const [tried, setTried] = useState(false);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  /* Options = presets + whatever the event already uses, so every saved
     value shows as selected even when it is not in the preset lists. */
  const loaded = seed.current;

  const languageOptions = withExtras(LANGUAGES, [
    ...loaded.form.language,
    ...form.language,
  ]);
  const genreOptions = withExtras(GENRES, [...loaded.form.genres, ...form.genres]);
  const categoryOptions = withExtras(CATEGORIES, [
    ...loaded.form.categories,
    ...form.categories,
  ]);
  const organiserOptions = withExtras(ORGANISERS, [loaded.form.organiser, form.organiser]);
  const clubOptions = withExtras(CLUBS, [loaded.form.club, form.club]);
  const employeeOptions = withExtras(EMPLOYEES, [
    ...loaded.form.employees,
    ...form.employees,
  ]);
  const ticketTypeOptions = withExtras(TICKET_TYPES, [
    ...loaded.tickets.map((t) => t.type),
    ...tickets.map((t) => t.type),
  ]);

  /* what the form looked like when it opened, to detect unsaved changes */
  const baseline = useRef(
    signatureOf(
      seed.current.form,
      seed.current.tickets,
      seed.current.eventImage,
      seed.current.layoutImage
    )
  );

  const dirty =
    signatureOf(form, tickets, eventImage, layoutImage) !== baseline.current;

  /* a different event arrives (for example it loaded late): fill the form again */
  const eventKey = event ? String(event._id ?? event.id ?? event.number ?? "") : "";
  const lastKey = useRef(eventKey);

  useEffect(() => {
    if (lastKey.current === eventKey) return;
    lastKey.current = eventKey;

    const next = buildSeed(event, makeTicket, data);

    seed.current = next;

    setForm(next.form);
    setTickets(next.tickets);
    setEventImage(next.eventImage);
    setLayoutImage(next.layoutImage);
    setArtistDraft("");
    setTried(false);

    baseline.current = signatureOf(
      next.form,
      next.tickets,
      next.eventImage,
      next.layoutImage
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventKey]);

  /* warn before closing the tab with unsaved edits */
  useEffect(() => {
    if (!isEdit || !dirty) return undefined;

    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };

    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isEdit, dirty]);

  /* ---------- updaters ---------- */

  const updateField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const updateFields = (patch) => {
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const toggleIn = (name, value) => {
    setForm((prev) => ({
      ...prev,
      [name]: prev[name].includes(value)
        ? prev[name].filter((x) => x !== value)
        : [...prev[name], value],
    }));
  };

  const addArtist = () => {
    const value = artistDraft.trim();

    if (value && !form.artists.includes(value)) {
      updateField("artists", [...form.artists, value]);
    }

    setArtistDraft("");
  };

  const handleTicketChange = (id, field, value) => {
    setTickets((prev) =>
      prev.map((ticket) =>
        ticket.id === id ? { ...ticket, [field]: value } : ticket
      )
    );
  };

  const addTicket = () => setTickets((prev) => [...prev, makeTicket()]);

  const removeTicket = (id) =>
    setTickets((prev) => prev.filter((ticket) => ticket.id !== id));

  const handleImage = (e, setter) => {
    const file = e.target.files?.[0];

    if (file) {
      setter({ file, preview: URL.createObjectURL(file) });
    }

    e.target.value = "";
  };

  /* put every field back to how the event was when the page opened */
  const undoAll = () => {
    const first = seed.current;

    setForm(first.form);
    setTickets(first.tickets);
    setEventImage(first.eventImage);
    setLayoutImage(first.layoutImage);
    setArtistDraft("");
    setTried(false);
  };

  /* ---------- what changed (update mode) ---------- */

  const was = seed.current;

  const fieldChanged = (k) => !same(form[k], was.form[k]);

  const imageChanged = previewOf(eventImage) !== previewOf(was.eventImage);
  const layoutImageChanged = previewOf(layoutImage) !== previewOf(was.layoutImage);
  const ticketsChanged = !same(tickets, was.tickets);

  const changed = {
    "ae-basics":
      SECTION_FIELDS["ae-basics"].some(fieldChanged) || imageChanged,
    "ae-schedule": SECTION_FIELDS["ae-schedule"].some(fieldChanged),
    "ae-venue":
      SECTION_FIELDS["ae-venue"].some(fieldChanged) || layoutImageChanged,
    "ae-details": SECTION_FIELDS["ae-details"].some(fieldChanged),
    "ae-team": SECTION_FIELDS["ae-team"].some(fieldChanged),
    "ae-fees": SECTION_FIELDS["ae-fees"].some(fieldChanged),
    "ae-tickets": ticketsChanged,
    "ae-table": SECTION_FIELDS["ae-table"].some(fieldChanged),
  };

  const changeLabels = [
    ...Object.keys(FIELD_LABELS)
      .filter(fieldChanged)
      .map((k) => FIELD_LABELS[k]),
    ...(imageChanged ? ["Cover image"] : []),
    ...(layoutImageChanged ? ["Layout image"] : []),
    ...(ticketsChanged ? ["Tickets"] : []),
  ];

  /* an error or a blocking check only counts for sections you edited */
  const on = (id) => !scoped || changed[id];

  /* ---------- validation ---------- */

  const start = new Date(form.eventStart);
  const end = new Date(form.eventEnd);
  const bookingOpen = new Date(form.bookingStart);
  const bookingClose = new Date(form.bookingEnd);

  const endBad =
    !Number.isNaN(end.getTime()) &&
    !Number.isNaN(start.getTime()) &&
    end <= start;

  const bookingBad =
    !Number.isNaN(bookingClose.getTime()) &&
    !Number.isNaN(end.getTime()) &&
    bookingClose > end;

  const belowSold = (t) => num(t.sold) > 0 && num(t.total) < num(t.sold);

  const ticketsValid =
    tickets.length > 0 &&
    tickets.every(
      (t) =>
        t.type &&
        t.price !== "" &&
        num(t.total) > 0 &&
        num(t.passes) > 0 &&
        !belowSold(t)
    );

  const done = {
    "ae-basics": !!(
      form.title.trim() &&
      form.language.length &&
      form.genres.length &&
      form.categories.length &&
      form.artists.length
    ),
    "ae-schedule": !!(
      form.eventStart &&
      form.eventEnd &&
      form.bookingStart &&
      form.bookingEnd &&
      !endBad &&
      !bookingBad
    ),
    "ae-venue": form.venueAnnouncement || !!form.location.trim(),
    "ae-details": !!(form.description.trim() && form.terms.trim()),
    "ae-team": !!form.organiser,
    "ae-fees": form.bookingPercentage !== "" && form.fixedTableFee !== "",
    "ae-tickets": ticketsValid,
  };

  const requiredIds = Object.keys(done);
  const doneCount = requiredIds.filter((id) => done[id]).length;
  const progress = Math.round((doneCount / requiredIds.length) * 100);

  /* sections that stop the save */
  const blocking = requiredIds.filter((id) => !done[id] && on(id));
  const missing = blocking.length;

  const show = (id, condition) => tried && on(id) && condition;

  const err = {
    title: show("ae-basics", !form.title.trim()) && "Enter an event title.",
    language:
      show("ae-basics", !form.language.length) && "Choose at least one language.",
    genres: show("ae-basics", !form.genres.length) && "Choose at least one genre.",
    categories:
      show("ae-basics", !form.categories.length) && "Choose at least one category.",
    artists: show("ae-basics", !form.artists.length) && "Add at least one artist.",
    eventDates:
      (show("ae-schedule", !form.eventStart || !form.eventEnd) &&
        "Choose the event start and end dates.") ||
      (on("ae-schedule") && endBad && "End time must be after the start."),
    bookingDates:
      (show("ae-schedule", !form.bookingStart || !form.bookingEnd) &&
        "Choose when booking opens and closes.") ||
      (on("ae-schedule") && bookingBad && "Booking must close before the event ends."),
    location:
      show("ae-venue", !form.venueAnnouncement && !form.location.trim()) &&
      "Enter the location, or mark the venue as to be announced.",
    description:
      show("ae-details", !form.description.trim()) && "This field is required.",
    terms: show("ae-details", !form.terms.trim()) && "This field is required.",
    organiser: show("ae-team", !form.organiser) && "Select an organiser.",
    bookingPercentage:
      show("ae-fees", form.bookingPercentage === "") && "Enter a booking percentage.",
    fixedTableFee:
      show("ae-fees", form.fixedTableFee === "") && "Enter the fixed fee.",
  };

  /* ---------- derived values ---------- */

  const hours =
    end > start && !Number.isNaN(end.getTime()) && !Number.isNaN(start.getTime())
      ? (end - start) / 36e5
      : 0;

  const windowDays =
    bookingClose > bookingOpen &&
    !Number.isNaN(bookingClose.getTime()) &&
    !Number.isNaN(bookingOpen.getTime())
      ? Math.round((bookingClose - bookingOpen) / 864e5)
      : 0;

  const capacity = tickets.reduce((sum, t) => sum + num(t.total), 0);

  const potentialRevenue = tickets.reduce(
    (sum, t) => sum + num(t.total) * num(t.price),
    0
  );

  const prices = tickets.filter((t) => t.price !== "").map((t) => num(t.price));
  const fromPrice = prices.length ? money(Math.min(...prices)) : "—";

  /* read-only summary (same facts the details page shows) */
  const idText = isEdit
    ? String(event.number ?? "").startsWith("EV-")
      ? event.number
      : `#${event.number ?? event.id ?? "—"}`
    : "";

  const mongoId = isEdit && typeof event._id === "string" ? event._id : "";

  const soldTotal = isEdit
    ? event.sold != null
      ? num(event.sold)
      : was.tickets.reduce((sum, t) => sum + num(t.sold), 0)
    : 0;

  /* ---------- save ---------- */

  /* CREATE: a brand new event with every field */
  const buildEvent = (status) => {
    const artistText = form.artists.join(", ");
    const genreText = form.genres.join(", ");

    return {
      id: Date.now(),
      number: `EV-${Date.now()}`,
      sold: 0,
      name: form.title,
      artist: artistText || "Not Assigned",
      venue: form.venueAnnouncement ? TBA_VENUE : form.location,
      type: genreText || "General",
      date: form.eventStart,
      tickets: tickets.length,
      status,
      ...form,
      genre: genreText,
      ticketDetails: tickets,
      image: eventImage?.preview || null,
      layoutImage: layoutImage?.preview || null,
      // newly picked files, so the parent can upload them
      imageFile: eventImage?.file || null,
      layoutImageFile: layoutImage?.file || null,
    };
  };

  /* UPDATE: start from the saved event and write ONLY the fields that were
     changed. Returns the updated event and `changes` (just those fields). */
  const buildUpdate = (status) => {
    const patch = {};

    Object.keys(form).forEach((k) => {
      if (!same(form[k], was.form[k])) patch[k] = form[k];
    });

    const next = { ...event };
    const changes = { ...patch };

    Object.keys(patch).forEach((k) => {
      switch (k) {
        case "title":
          next.name = patch.title;
          break;

        case "artists": {
          // keep artist objects ({ name, image }) of the saved event
          const known = new Map(
            (Array.isArray(event.artists) ? event.artists : [])
              .filter((a) => a && typeof a === "object")
              .map((a) => [String(a.name || a.title || ""), a])
          );

          next.artists = patch.artists.map((name) => known.get(name) || name);
          next.artist = patch.artists.join(", ") || "Not Assigned";
          break;
        }

        case "genres":
          next.genres = patch.genres;
          next.genre = patch.genres.join(", ");
          next.type = patch.genres.join(", ") || "General";
          break;

        case "eventStart":
          next.eventStart = patch.eventStart;
          next.date = patch.eventStart;
          break;

        case "location":
        case "venueAnnouncement":
          next[k] = patch[k];
          next.venue = form.venueAnnouncement ? TBA_VENUE : form.location;
          break;

        default:
          next[k] = patch[k];
      }
    });

    if (ticketsChanged) {
      next.ticketDetails = tickets;
      changes.ticketDetails = tickets;
    }

    if (imageChanged) {
      next.image = eventImage?.preview || null;
      next.imageFile = eventImage?.file || null;
      changes.image = next.image;
    }

    if (layoutImageChanged) {
      next.layoutImage = layoutImage?.preview || null;
      next.layoutImageFile = layoutImage?.file || null;
      changes.layoutImage = next.layoutImage;
    }

    if (status !== event.status) {
      next.status = status;
      changes.status = status;
    }

    return { next, changes };
  };

  const flash = (message) => {
    setNotice(message);
    setTimeout(() => setNotice(""), 2600);
  };

  const commit = async (payload, changes) => {
    if (saving) return;

    setSaving(true);

    try {
      await (isEdit ? onUpdate || onSave : onSave)?.(payload, changes);

      // saved: this is the new starting point
      baseline.current = signatureOf(form, tickets, eventImage, layoutImage);
      seed.current = {
        form: { ...form },
        tickets: tickets.map((t) => ({ ...t })),
        eventImage,
        layoutImage,
      };
    } catch (error) {
      flash(error?.message || "Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleBack = () => {
    if (isEdit && dirty && !window.confirm("Discard your changes?")) return;
    onBack?.();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setTried(true);

    if (missing > 0) {
      scrollToId(blocking[0]);
      flash(
        `${missing} ${scoped ? "edited " : ""}${
          missing === 1 ? "section needs" : "sections need"
        } attention`
      );
      return;
    }

    if (isEdit && !dirty && !isDraftEvent) {
      flash("No changes to save");
      return;
    }

    if (isEdit) {
      // publishing a draft -> Upcoming; editing keeps the status
      const status = isDraftEvent ? "Upcoming" : event.status;
      const { next, changes } = buildUpdate(status);
      commit(next, changes);
      return;
    }

    commit(buildEvent("Upcoming"));
  };

  const handleDraft = () => {
    if (!form.title.trim()) {
      setTried(true);
      scrollToId("ae-basics");
      flash("Add an event title to save a draft");
      return;
    }

    if (isEdit) {
      const { next, changes } = buildUpdate("Draft");
      commit(next, changes);
      return;
    }

    commit(buildEvent("Draft"));
  };

  /* ---------- status line in the action bar ---------- */

  const statusText =
    missing > 0
      ? scoped
        ? `${missing} edited ${missing === 1 ? "section needs" : "sections need"} attention`
        : `${missing} required ${missing === 1 ? "section" : "sections"} left`
      : isEdit
      ? isDraftEvent
        ? "Everything required is filled in. Ready to publish."
        : changeLabels.length
        ? `${changeLabels.length} ${
            changeLabels.length === 1 ? "change" : "changes"
          } ready to save.`
        : "No changes yet."
      : "Everything required is filled in. Ready to create.";

  /* ---------- render ---------- */

  return (
    <div
      ref={rootRef}
      className={`rz-page add-event-page${dark ? " rz-dark is-dark" : ""}`}
    >
      <div className="rz-app">
        {/* HEADER */}

        <PageTop
          title={isEdit ? "Update" : "Add"}
          accent="Event"
          subtitle={
            isEdit
              ? "Change only what you need, then save. Everything else stays as it is"
              : "Fill in the required sections, then create the event"
          }
        />

        <div className="add-event-header">
          <button type="button" className="event-back-button" onClick={handleBack}>
            <ArrowLeft size={15} />
            Back
          </button>

          <span
            className={`ae-draft-pill${isEdit && !isDraftEvent ? " is-live" : ""}`}
          >
            {isEdit ? event.status || "Event" : "Draft"}
          </span>

          <div className="event-breadcrumb">
            Events <span>/</span> Events List <span>/</span>{" "}
            {isEdit ? "Update Event" : "Add Event"}
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="ae-layout">
            {/* PROGRESS RAIL */}

            <nav className="ae-card ae-rail ae-sticky" aria-label="Form sections">
              <div className="ae-rail-head">
                <div>
                  <b>Progress</b>
                  <span>
                    {doneCount} of {requiredIds.length}
                  </span>
                </div>

                <div className="ae-progress">
                  <i style={{ width: `${progress}%` }} />
                </div>
              </div>

              {SECTIONS.map((section, index) => {
                const isDone = !!done[section.id];
                const edited = isEdit && changed[section.id];

                return (
                  <button
                    key={section.id}
                    type="button"
                    className={`ae-step${edited ? " is-changed" : ""}`}
                    onClick={() => scrollToId(section.id)}
                  >
                    <span className={`ae-dot${isDone ? " is-done" : ""}`}>
                      {isDone ? <Check size={12} strokeWidth={3} /> : index + 1}
                    </span>

                    <span className="ae-step-label">{section.label}</span>

                    {edited && (
                      <span className="ae-step-edited" title="Edited">
                        Edited
                      </span>
                    )}

                    {!edited && section.optional && (
                      <span className="ae-step-optional">Optional</span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* MAIN FORM */}

            <div className="ae-main">
              {/* EVENT SUMMARY + CHANGES (update mode only) */}

              {isEdit && (
                <>
                  <section className="ae-card ae-info" aria-label="Event summary">
                    <div className="ae-info-grid">
                      <div className="ae-info-item">
                        <small>Event ID</small>
                        <strong>{idText}</strong>
                      </div>

                      <div className="ae-info-item">
                        <small>Status</small>
                        <strong>{event.status || "—"}</strong>
                      </div>

                      <div className="ae-info-item">
                        <small>Tickets sold</small>
                        <strong>
                          {formatNumber(soldTotal)}
                          {capacity > 0 && ` / ${formatNumber(capacity)}`}
                        </strong>
                      </div>

                      {mongoId && (
                        <div className="ae-info-item is-wide">
                          <small>Record ID</small>
                          <code>{mongoId}</code>
                        </div>
                      )}
                    </div>
                  </section>

                  <div
                    className={`ae-changes${changeLabels.length ? " has-changes" : ""}`}
                    role="status"
                  >
                    <div className="ae-changes-text">
                      <b>
                        {changeLabels.length
                          ? `${changeLabels.length} ${
                              changeLabels.length === 1 ? "change" : "changes"
                            } to save`
                          : "Nothing changed yet"}
                      </b>

                      <span>
                        {changeLabels.length
                          ? "Only these fields will be updated."
                          : "Only the fields you edit will be updated."}
                      </span>

                      {changeLabels.length > 0 && (
                        <div className="ae-changes-list">
                          {changeLabels.map((label) => (
                            <span key={label}>{label}</span>
                          ))}
                        </div>
                      )}
                    </div>

                    {changeLabels.length > 0 && (
                      <button
                        type="button"
                        className="ae-btn ae-btn-sm"
                        onClick={undoAll}
                        disabled={saving}
                      >
                        <RotateCcw size={14} />
                        Undo all
                      </button>
                    )}
                  </div>
                </>
              )}

              {/* 1 BASICS */}

              <SectionCard
                id="ae-basics"
                number="1"
                title="Event basics"
                subtitle="The first things guests see on the event page."
              >
                <div className="ae-basics-top">
                  <div className="ae-poster">
                    <span className="ae-label">Cover image</span>

                    <ImageUpload
                      image={eventImage}
                      label="Upload Image"
                      hint="JPG or PNG, 4:5"
                      ratio="4 / 5"
                      onPick={(e) => handleImage(e, setEventImage)}
                      onClear={() => setEventImage(null)}
                    />
                  </div>

                  <div className="ae-stack">
                    <Field
                      label="Title"
                      required
                      htmlFor="ae-title"
                      error={err.title}
                    >
                      <input
                        id="ae-title"
                        className={`ae-input${err.title ? " has-error" : ""}`}
                        placeholder="Enter Event Title"
                        value={form.title}
                        onChange={(e) => updateField("title", e.target.value)}
                      />
                    </Field>

                    <Field label="Language" required error={err.language}>
                      <ChipGroup
                        label="Languages"
                        options={languageOptions}
                        value={form.language}
                        onToggle={(v) => toggleIn("language", v)}
                      />
                    </Field>

                    <Field label="Genres" required error={err.genres}>
                      <ChipGroup
                        label="Genres"
                        options={genreOptions}
                        value={form.genres}
                        onToggle={(v) => toggleIn("genres", v)}
                      />
                    </Field>
                  </div>
                </div>

                <div className="ae-stack ae-gap-top">
                  <Field label="Categories" required error={err.categories}>
                    <ChipGroup
                      label="Categories"
                      options={categoryOptions}
                      value={form.categories}
                      onToggle={(v) => toggleIn("categories", v)}
                    />
                  </Field>

                  <Field
                    label="Artist/s"
                    required
                    htmlFor="ae-artist"
                    error={err.artists}
                    hint="Type a name and press Enter."
                  >
                    <div className="ae-inline">
                      <input
                        id="ae-artist"
                        list="ae-artist-list"
                        className={`ae-input${err.artists ? " has-error" : ""}`}
                        placeholder="Add artist"
                        value={artistDraft}
                        onChange={(e) => setArtistDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addArtist();
                          }
                        }}
                      />

                      <datalist id="ae-artist-list">
                        {ARTIST_SUGGESTIONS.map((item) => (
                          <option key={item} value={item} />
                        ))}
                      </datalist>

                      <button type="button" className="ae-btn" onClick={addArtist}>
                        Add
                      </button>
                    </div>

                    {form.artists.length > 0 && (
                      <div className="ae-chips ae-chips-gap">
                        {form.artists.map((artist) => (
                          <button
                            key={artist}
                            type="button"
                            className="ae-chip is-removable"
                            aria-label={`Remove ${artist}`}
                            onClick={() =>
                              updateField(
                                "artists",
                                form.artists.filter((x) => x !== artist)
                              )
                            }
                          >
                            {artist}
                            <X size={13} />
                          </button>
                        ))}
                      </div>
                    )}
                  </Field>
                </div>
              </SectionCard>

              {/* 2 SCHEDULE */}

              <SectionCard
                id="ae-schedule"
                number="2"
                title="Date & time"
                subtitle="When the event runs and when guests can book."
              >
                <div className="ae-stack ae-stack-lg">
                  <ScheduleRange
                    label="Event Dates & Timings"
                    required
                    idBase="ae-event"
                    startValue={form.eventStart}
                    endValue={form.eventEnd}
                    defaultStartTime="20:00"
                    defaultEndTime="23:00"
                    error={err.eventDates}
                    onChange={(s, e) =>
                      updateFields({ eventStart: s, eventEnd: e })
                    }
                  />

                  <ScheduleRange
                    label="Booking Window"
                    required
                    idBase="ae-booking"
                    startValue={form.bookingStart}
                    endValue={form.bookingEnd}
                    defaultStartTime="10:00"
                    defaultEndTime="18:00"
                    error={err.bookingDates}
                    onChange={(s, e) =>
                      updateFields({ bookingStart: s, bookingEnd: e })
                    }
                  />
                </div>

                <div className="ae-pills">
                  <div className="ae-pill">
                    <b>{hours ? `${+hours.toFixed(1)} h` : "—"}</b>
                    event length
                  </div>

                  <div className="ae-pill">
                    <b>{windowDays ? `${windowDays} days` : "—"}</b>
                    booking window
                  </div>
                </div>
              </SectionCard>

              {/* 3 VENUE */}

              <SectionCard
                id="ae-venue"
                number="3"
                title="Venue"
                subtitle="Where it happens, and the floor layout guests will see."
              >
                <ToggleRow
                  title="Venue To Be Announced?"
                  description="Hide the address on the event page until you confirm it."
                  checked={form.venueAnnouncement}
                  onChange={(v) => updateField("venueAnnouncement", v)}
                />

                <Field
                  label="Location"
                  required
                  htmlFor="ae-location"
                  error={err.location}
                >
                  <div className="ae-prefix">
                    <MapPin size={16} />

                    <input
                      id="ae-location"
                      className={`ae-input${err.location ? " has-error" : ""}`}
                      placeholder="Enter Event Location"
                      value={form.location}
                      disabled={form.venueAnnouncement}
                      onChange={(e) => updateField("location", e.target.value)}
                    />
                  </div>
                </Field>

                <div className="ae-layout-row">
                  <div className="ae-poster">
                    <span className="ae-label">Layout image</span>

                    <ImageUpload
                      image={layoutImage}
                      label="Upload Layout"
                      hint="Optional"
                      ratio="4 / 3"
                      onPick={(e) => handleImage(e, setLayoutImage)}
                      onClear={() => setLayoutImage(null)}
                    />
                  </div>

                  <Field label="Layout Description" htmlFor="ae-layout-desc">
                    <textarea
                      id="ae-layout-desc"
                      className="ae-input ae-textarea"
                      placeholder="Layout Description"
                      value={form.layoutDescription}
                      onChange={(e) =>
                        updateField("layoutDescription", e.target.value)
                      }
                    />
                  </Field>
                </div>
              </SectionCard>

              {/* 4 DETAILS */}

              <SectionCard
                id="ae-details"
                number="4"
                title="About & terms"
                subtitle="What guests read before they buy."
              >
                <div className="ae-stack ae-stack-lg">
                  <RichField
                    id="ae-about"
                    label="About"
                    placeholder="Write Description..."
                    hint="Shown on the event page."
                    value={form.description}
                    error={err.description}
                    onChange={(v) => updateField("description", v)}
                  />

                  <RichField
                    id="ae-terms"
                    label="Terms"
                    placeholder="Write Terms..."
                    hint="Guests accept these at checkout."
                    value={form.terms}
                    error={err.terms}
                    onChange={(v) => updateField("terms", v)}
                  />
                </div>
              </SectionCard>

              {/* 5 TEAM */}

              <SectionCard
                id="ae-team"
                number="5"
                title="Organiser & team"
                subtitle="Who runs the event and who can sell tickets for it."
              >
                <div className="ae-grid-2">
                  <Field
                    label="Assign Organiser"
                    required
                    htmlFor="ae-organiser"
                    error={err.organiser}
                  >
                    <Select
                      id="ae-organiser"
                      icon={<User size={15} />}
                      invalid={!!err.organiser}
                      options={organiserOptions}
                      placeholder="Select organiser"
                      value={form.organiser}
                      onChange={(v) => updateField("organiser", v)}
                    />
                  </Field>

                  <Field label="Club" optional htmlFor="ae-club">
                    <Select
                      id="ae-club"
                      icon={<Building2 size={15} />}
                      options={clubOptions}
                      value={form.club}
                      onChange={(v) => updateField("club", v)}
                    />
                  </Field>
                </div>

                <div className="ae-gap-top">
                  <Field label="Assign Employees And Operators" optional>
                    <ChipGroup
                      label="Employees and operators"
                      options={employeeOptions}
                      value={form.employees}
                      onToggle={(v) => toggleIn("employees", v)}
                    />
                  </Field>
                </div>
              </SectionCard>

              {/* 6 SETTINGS & FEES */}

              <SectionCard
                id="ae-fees"
                number="6"
                title="Settings & fees"
                subtitle="Audience rules and platform fees."
              >
                <ToggleRow
                  title="Sponsored Event?"
                  description="Mark the event as sponsored on the listing."
                  checked={form.sponsored}
                  onChange={(v) => updateField("sponsored", v)}
                />

                <ToggleRow
                  title="18+ Event"
                  description="Guests must show a valid ID at the door."
                  checked={form.eighteenthEvent}
                  onChange={(v) => updateField("eighteenthEvent", v)}
                />

                <div className="ae-grid-2 ae-gap-top">
                  <Field
                    label="Booking %"
                    required
                    htmlFor="ae-booking-pct"
                    error={err.bookingPercentage}
                  >
                    <div className="ae-suffix">
                      <input
                        id="ae-booking-pct"
                        type="number"
                        min="0"
                        max="100"
                        className={`ae-input${
                          err.bookingPercentage ? " has-error" : ""
                        }`}
                        placeholder="Enter Booking %"
                        value={form.bookingPercentage}
                        onChange={(e) =>
                          updateField("bookingPercentage", e.target.value)
                        }
                      />
                      <span>%</span>
                    </div>
                  </Field>

                  <Field
                    label="Fixed Table Booking Fee (₹)"
                    required
                    htmlFor="ae-table-fee"
                    error={err.fixedTableFee}
                  >
                    <div className="ae-prefix">
                      <span className="ae-prefix-text">₹</span>

                      <input
                        id="ae-table-fee"
                        type="number"
                        min="0"
                        className={`ae-input${
                          err.fixedTableFee ? " has-error" : ""
                        }`}
                        value={form.fixedTableFee}
                        onChange={(e) =>
                          updateField("fixedTableFee", e.target.value)
                        }
                      />
                    </div>
                  </Field>
                </div>
              </SectionCard>

              {/* 7 TICKETS */}

              <SectionCard
                id="ae-tickets"
                number="7"
                title="Add Ticket"
                subtitle="Add each ticket type with its price, GST and quantity."
                action={
                  <button
                    type="button"
                    className="ae-btn ae-btn-primary"
                    onClick={addTicket}
                  >
                    <Plus size={15} />
                    Add Ticket
                  </button>
                }
              >
                <div className="ae-pills">
                  <div className="ae-pill">
                    <b>{tickets.length}</b>
                    ticket types
                  </div>

                  <div className="ae-pill">
                    <b>{formatNumber(capacity)}</b>
                    total tickets
                  </div>

                  <div className="ae-pill">
                    <b>{money(potentialRevenue)}</b>
                    potential revenue
                  </div>
                </div>

                {tickets.map((ticket, index) => {
                  const price = num(ticket.price);
                  const gst = num(ticket.gst);
                  const gstAmount = Math.round((price * gst) / (100 + gst));
                  const sold = num(ticket.sold);
                  const hasSold = ticket.sold !== undefined && ticket.sold !== null;

                  const bad = (condition) =>
                    tried && on("ae-tickets") && condition ? " has-error" : "";

                  const totalError = belowSold(ticket)
                    ? `Can't be below the ${formatNumber(sold)} already sold.`
                    : undefined;

                  return (
                    <div className="ae-ticket" key={ticket.id}>
                      <div className="ae-ticket-head">
                        <span className="ae-num ae-num-plain">{index + 1}</span>

                        <h4>{ticket.type || "New ticket"}</h4>

                        <button
                          type="button"
                          className="ae-btn ae-btn-sm ae-btn-danger"
                          onClick={() => removeTicket(ticket.id)}
                          disabled={tickets.length === 1 || sold > 0}
                          title={
                            sold > 0
                              ? "This ticket type already has sales"
                              : undefined
                          }
                        >
                          <Trash2 size={14} />
                          Remove
                        </button>
                      </div>

                      <div className="ae-grid-4">
                        <Field label="Ticket Type" required>
                          <Select
                            ariaLabel="Ticket type"
                            icon={<Ticket size={15} />}
                            invalid={tried && on("ae-tickets") && !ticket.type}
                            options={ticketTypeOptions}
                            placeholder="Select type"
                            value={ticket.type}
                            onChange={(v) =>
                              handleTicketChange(ticket.id, "type", v)
                            }
                          />
                        </Field>

                        <Field label="GST (All Inc)">
                          <Select
                            ariaLabel="GST percentage"
                            avatar={false}
                            icon={<Percent size={15} />}
                            options={GST_OPTIONS}
                            value={ticket.gst}
                            onChange={(v) =>
                              handleTicketChange(ticket.id, "gst", v)
                            }
                          />
                        </Field>

                        <Field label="Ticket Price" required>
                          <div className="ae-prefix">
                            <span className="ae-prefix-text">₹</span>

                            <input
                              type="number"
                              min="0"
                              aria-label="Ticket price"
                              className={`ae-input${bad(ticket.price === "")}`}
                              placeholder="0.00"
                              value={ticket.price}
                              onChange={(e) =>
                                handleTicketChange(
                                  ticket.id,
                                  "price",
                                  e.target.value
                                )
                              }
                            />
                          </div>
                        </Field>

                        <Field label="Total Tickets" required error={totalError}>
                          <input
                            type="number"
                            min={sold || 0}
                            aria-label="Total number of tickets"
                            className={`ae-input${
                              totalError ? " has-error" : bad(num(ticket.total) <= 0)
                            }`}
                            placeholder="Enter Total"
                            value={ticket.total}
                            onChange={(e) =>
                              handleTicketChange(ticket.id, "total", e.target.value)
                            }
                          />
                        </Field>

                        <Field label="Passes Per Ticket" required>
                          <input
                            type="number"
                            min="1"
                            aria-label="Passes per ticket"
                            className={`ae-input${bad(num(ticket.passes) <= 0)}`}
                            value={ticket.passes}
                            onChange={(e) =>
                              handleTicketChange(
                                ticket.id,
                                "passes",
                                e.target.value
                              )
                            }
                          />
                        </Field>

                        <Field label="Cover Amount (₹)">
                          <div className="ae-prefix">
                            <span className="ae-prefix-text">₹</span>

                            <input
                              type="number"
                              min="0"
                              aria-label="Cover amount"
                              className="ae-input"
                              value={ticket.cover}
                              onChange={(e) =>
                                handleTicketChange(
                                  ticket.id,
                                  "cover",
                                  e.target.value
                                )
                              }
                            />
                          </div>
                        </Field>

                        <div className="ae-span-2">
                          <Field label="Category Description">
                            <input
                              aria-label="Category description"
                              className="ae-input"
                              placeholder="Category Description"
                              value={ticket.CatagoryDescription}
                              onChange={(e) =>
                                handleTicketChange(
                                  ticket.id,
                                  "CatagoryDescription",
                                  e.target.value
                                )
                              }
                            />
                          </Field>
                        </div>
                      </div>

                      <p className="ae-hint ae-gst-note">
                        {price > 0
                          ? `Guests pay ${money(price)} · includes ${gst}% GST (${money(gstAmount)})`
                          : "Enter a price to see the GST included."}
                      </p>

                      {isEdit && hasSold && (
                        <p className="ae-sold-note">
                          <b>{formatNumber(sold)}</b> sold
                          {num(ticket.total) > 0 && (
                            <>
                              {" "}
                              · <b>{formatNumber(Math.max(num(ticket.total) - sold, 0))}</b>{" "}
                              left
                            </>
                          )}
                        </p>
                      )}

                      <div className="ae-ticket-switches">
                        <label className="ae-inline-switch">
                          <Switch
                            checked={ticket.online}
                            label="Online and queue sold out"
                            onChange={(v) =>
                              handleTicketChange(ticket.id, "online", v)
                            }
                          />
                          Online / Queue Sold Out
                        </label>

                        <label className="ae-inline-switch">
                          <Switch
                            checked={ticket.offline}
                            label="Offline sold out"
                            onChange={(v) =>
                              handleTicketChange(ticket.id, "offline", v)
                            }
                          />
                          Offline Sold Out
                        </label>
                      </div>
                    </div>
                  );
                })}
              </SectionCard>

              {/* 8 TABLE BOOKING */}

              <section className="ae-card" id="ae-table">
                <div className="ae-card-head ae-card-head-row">
                  <span className="ae-num">8</span>

                  <div className="ae-card-title">
                    <h3>
                      Club Table Booking <em>Optional</em>
                    </h3>
                    <p>Let guests reserve tables for this event.</p>
                  </div>

                  <Switch
                    checked={form.clubTableBooking}
                    label="Enable club table booking"
                    onChange={(v) => updateField("clubTableBooking", v)}
                  />
                </div>

                {form.clubTableBooking && (
                  <div className="ae-callout">
                    Table booking is on. A fixed fee of{" "}
                    {money(form.fixedTableFee)} applies to each table booking.
                  </div>
                )}
              </section>
            </div>

            {/* LIVE PREVIEW */}

            <aside className="ae-preview ae-sticky" aria-label="Live preview">
              <span className="ae-preview-label">Live preview</span>

              <div className="ae-card ae-preview-card">
                <div
                  className="ae-preview-poster"
                  style={
                    eventImage
                      ? { backgroundImage: `url(${eventImage.preview})` }
                      : undefined
                  }
                >
                  <div className="ae-preview-badges">
                    {form.eighteenthEvent && <span>18+</span>}
                    {form.sponsored && <span>Sponsored</span>}
                  </div>

                  <div className="ae-preview-title">
                    {!eventImage && <small>No cover image yet</small>}
                    {form.title.trim() || "Untitled event"}
                  </div>
                </div>

                <div className="ae-preview-body">
                  <div className="ae-meta">
                    <span className="ae-meta-icon">
                      <CalendarDays size={15} />
                    </span>
                    <span>{formatWhen(form.eventStart)}</span>
                  </div>

                  <div className="ae-meta">
                    <span className="ae-meta-icon">
                      <MapPin size={15} />
                    </span>
                    <span>
                      {form.venueAnnouncement
                        ? TBA_VENUE
                        : form.location.trim() || "Location not set"}
                    </span>
                  </div>

                  <div className="ae-meta">
                    <span className="ae-meta-icon">
                      <User size={15} />
                    </span>
                    <span>
                      {form.artists.length
                        ? form.artists.join(", ")
                        : "No artists yet"}
                    </span>
                  </div>

                  {form.genres.length > 0 && (
                    <div className="ae-chips">
                      {form.genres.map((genre) => (
                        <span className="ae-tag" key={genre}>
                          {genre}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="ae-preview-foot">
                    <div>
                      <small>Tickets from</small>
                      <strong>{fromPrice}</strong>
                    </div>

                    <span className="ae-btn ae-btn-primary ae-btn-static">
                      Book now
                    </span>
                  </div>
                </div>
              </div>

              <p className="ae-hint ae-preview-hint">
                Updates as you type. This is how the event card looks to guests.
              </p>
            </aside>
          </div>

          {/* ACTION BAR */}

          {notice && (
            <div className="ae-toast" role="status">
              {notice}
            </div>
          )}

          <div className="ae-actionbar">
            <div className="ae-actionbar-inner">
              <div className="ae-status">
                <span className={`ae-dot${missing === 0 ? " is-done" : ""}`}>
                  {missing === 0 ? <Check size={12} strokeWidth={3} /> : missing}
                </span>

                {statusText}
              </div>

              <div className="add-event-actions">
                <button
                  type="button"
                  className="event-cancel-button"
                  onClick={handleBack}
                  disabled={saving}
                >
                  Cancel
                </button>

                {(!isEdit || isDraftEvent) && (
                  <button
                    type="button"
                    className="event-cancel-button"
                    onClick={handleDraft}
                    disabled={saving}
                  >
                    <Save size={15} />
                    Save Draft
                  </button>
                )}

                <button type="submit" className="event-save-button" disabled={saving}>
                  {isEdit ? <Save size={16} /> : <Plus size={16} />}
                  {saving
                    ? "Saving…"
                    : isEdit
                    ? isDraftEvent
                      ? "Publish Event"
                      : "Save Changes"
                    : "Create Event"}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
