import { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft, Building2, CalendarDays, Check, Languages, MapPin, Percent,
  Plus, Save, Ticket, Trash2, User, X,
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


export default function AddEventForm({ onBack, onSave, theme = "auto", data, ui }) {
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

  const [form, setForm] = useState({
    title: "",
    location: "",
    eventStart: "",
    eventEnd: "",
    bookingStart: "",
    bookingEnd: "",
    language: "",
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
  });

  const [artistDraft, setArtistDraft] = useState("");
  const [eventImage, setEventImage] = useState(null);
  const [layoutImage, setLayoutImage] = useState(null);
  const [tickets, setTickets] = useState([makeTicket()]);
  const [tried, setTried] = useState(false);
  const [notice, setNotice] = useState("");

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

  const ticketsValid =
    tickets.length > 0 &&
    tickets.every(
      (t) => t.type && t.price !== "" && num(t.total) > 0 && num(t.passes) > 0
    );

  const done = {
    "ae-basics": !!(
      form.title.trim() &&
      form.language &&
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
  const missing = requiredIds.length - doneCount;
  const progress = Math.round((doneCount / requiredIds.length) * 100);

  const show = (condition) => tried && condition;

  const err = {
    title: show(!form.title.trim()) && "Enter an event title.",
    language: show(!form.language) && "Select a language.",
    genres: show(!form.genres.length) && "Choose at least one genre.",
    categories: show(!form.categories.length) && "Choose at least one category.",
    artists: show(!form.artists.length) && "Add at least one artist.",
    eventDates:
      (show(!form.eventStart || !form.eventEnd) &&
        "Choose the event start and end dates.") ||
      (endBad && "End time must be after the start."),
    bookingDates:
      (show(!form.bookingStart || !form.bookingEnd) &&
        "Choose when booking opens and closes.") ||
      (bookingBad && "Booking must close before the event ends."),
    location:
      show(!form.venueAnnouncement && !form.location.trim()) &&
      "Enter the location, or mark the venue as to be announced.",
    description: show(!form.description.trim()) && "This field is required.",
    terms: show(!form.terms.trim()) && "This field is required.",
    organiser: show(!form.organiser) && "Select an organiser.",
    bookingPercentage:
      show(form.bookingPercentage === "") && "Enter a booking percentage.",
    fixedTableFee:
      show(form.fixedTableFee === "") && "Enter the fixed fee.",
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

  /* ---------- save ---------- */

  const buildEvent = (status) => {
    const artistText = form.artists.join(", ");
    const genreText = form.genres.join(", ");

    return {
      id: Date.now(),
      number: `EV-${Date.now()}`,
      name: form.title,
      artist: artistText || "Not Assigned",
      venue: form.venueAnnouncement
        ? "Venue to be announced"
        : form.location,
      type: genreText || "General",
      date: form.eventStart,
      tickets: tickets.length,
      sold: 0,
      status,
      ...form,
      genre: genreText,
      ticketDetails: tickets,
      image: eventImage?.preview || null,
      layoutImage: layoutImage?.preview || null,
    };
  };

  const flash = (message) => {
    setNotice(message);
    setTimeout(() => setNotice(""), 2600);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setTried(true);

    if (missing > 0) {
      const first = requiredIds.find((id) => !done[id]);
      scrollToId(first);
      flash(
        `${missing} required ${missing === 1 ? "section needs" : "sections need"} attention`
      );
      return;
    }

    onSave(buildEvent("Upcoming"));
  };

  const handleDraft = () => {
    if (!form.title.trim()) {
      setTried(true);
      scrollToId("ae-basics");
      flash("Add an event title to save a draft");
      return;
    }

    onSave(buildEvent("Draft"));
  };

  /* ---------- render ---------- */

  return (
    <div
      ref={rootRef}
      className={`rz-page add-event-page${dark ? " rz-dark is-dark" : ""}`}
    >
      <div className="rz-app">
        {/* HEADER */}

        <PageTop
          title="Add"
          accent="Event"
          subtitle="Fill in the required sections, then create the event"
        />

        <div className="add-event-header">
          <button type="button" className="event-back-button" onClick={onBack}>
            <ArrowLeft size={15} />
            Back
          </button>

          <span className="ae-draft-pill">Draft</span>

          <div className="event-breadcrumb">
            Events <span>/</span> Events List <span>/</span> Add Event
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

                return (
                  <button
                    key={section.id}
                    type="button"
                    className="ae-step"
                    onClick={() => scrollToId(section.id)}
                  >
                    <span className={`ae-dot${isDone ? " is-done" : ""}`}>
                      {isDone ? <Check size={12} strokeWidth={3} /> : index + 1}
                    </span>

                    <span className="ae-step-label">{section.label}</span>

                    {section.optional && (
                      <span className="ae-step-optional">Optional</span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* MAIN FORM */}

            <div className="ae-main">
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

                    <Field
                      label="Language"
                      required
                      htmlFor="ae-language"
                      error={err.language}
                    >
                      <Select
                        id="ae-language"
                        icon={<Languages size={15} />}
                        invalid={!!err.language}
                        options={LANGUAGES}
                        placeholder="Select language"
                        value={form.language}
                        onChange={(v) => updateField("language", v)}
                      />
                    </Field>

                    <Field label="Genres" required error={err.genres}>
                      <ChipGroup
                        label="Genres"
                        options={GENRES}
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
                      options={CATEGORIES}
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
                      options={ORGANISERS}
                      placeholder="Select organiser"
                      value={form.organiser}
                      onChange={(v) => updateField("organiser", v)}
                    />
                  </Field>

                  <Field label="Club" optional htmlFor="ae-club">
                    <Select
                      id="ae-club"
                      icon={<Building2 size={15} />}
                      options={CLUBS}
                      value={form.club}
                      onChange={(v) => updateField("club", v)}
                    />
                  </Field>
                </div>

                <div className="ae-gap-top">
                  <Field label="Assign Employees And Operators" optional>
                    <ChipGroup
                      label="Employees and operators"
                      options={EMPLOYEES}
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

                  const bad = (condition) =>
                    tried && condition ? " has-error" : "";

                  return (
                    <div className="ae-ticket" key={ticket.id}>
                      <div className="ae-ticket-head">
                        <span className="ae-num ae-num-plain">{index + 1}</span>

                        <h4>{ticket.type || "New ticket"}</h4>

                        <button
                          type="button"
                          className="ae-btn ae-btn-sm ae-btn-danger"
                          onClick={() => removeTicket(ticket.id)}
                          disabled={tickets.length === 1}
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
                            invalid={tried && !ticket.type}
                            options={TICKET_TYPES}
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

                        <Field label="Total Tickets" required>
                          <input
                            type="number"
                            min="0"
                            aria-label="Total number of tickets"
                            className={`ae-input${bad(num(ticket.total) <= 0)}`}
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
                        ? "Venue to be announced"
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

                {missing === 0
                  ? "Everything required is filled in. Ready to create."
                  : `${missing} required ${missing === 1 ? "section" : "sections"} left`}
              </div>

              <div className="add-event-actions">
                <button
                  type="button"
                  className="event-cancel-button"
                  onClick={onBack}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="event-cancel-button"
                  onClick={handleDraft}
                >
                  <Save size={15} />
                  Save Draft
                </button>

                <button type="submit" className="event-save-button">
                  <Plus size={16} />
                  Create Event
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
