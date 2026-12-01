import { useEffect, useId, useMemo, useRef, useState } from "react";
import AdminHeading from "../../AdminHeading";
import "./EventPhasesPage.css";

/* =========================================================
   DEMO DATA  (replace with your API data)
========================================================= */

const CLUBS = [
  {
    id: "maushi",
    name: "Maushi",
    tone: "mint",
    events: [
      { id: "starly", name: "Starly", note: "Fri, 20 Nov" },
      { id: "after-dark", name: "After Dark", note: "Sat, 21 Nov" },
    ],
  },
  {
    id: "nesco",
    name: "Nesco",
    tone: "amber",
    events: [{ id: "after-dark-nesco", name: "After Dark", note: "Sat, 28 Nov" }],
  },
  {
    id: "sunburn",
    name: "Sunburn",
    tone: "lavender",
    events: [{ id: "starly-sunburn", name: "Starly", note: "Fri, 4 Dec" }],
  },
];

const SECTIONS = [
  { id: "dance", name: "Dance Floor Area", price: 20000, tables: ["D1", "D2", "D3", "D4", "D5", "D6", "D7"], sold: ["D3"] },
  { id: "cubana", name: "Cubana Section", price: 5000, tables: ["C1", "C2", "C3", "C4"], sold: ["C2"] },
  { id: "vip", name: "VIP Lounge", price: 12000, tables: ["V1", "V2", "V3"], sold: ["V1"] },
];

const TABS = [
  { id: "phases", label: "Phases", icon: <LayersIcon /> },
  { id: "hike", label: "Table Hike", icon: <TrendIcon /> },
  { id: "tiers", label: "Auto Tiers", icon: null },
];

const HIKE_TYPES = [
  { value: "percent", title: "Percent", sub: "% of the live price" },
  { value: "fixed", title: "Fixed amount", sub: "₹ added per step" },
];

/* =========================================================
   HELPERS
========================================================= */

const pad = (n) => String(n).padStart(2, "0");
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const sameDay = (a, b) => Boolean(a && b) && a.getTime() === b.getTime();
const formatInput = (d) => `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
const formatShort = (d) =>
  d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const formatMonth = (d) => d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
const initials = (name) =>
  name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
const money = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;

// Always 6 weeks (42 cells), weeks start on Monday.
function buildGrid(view) {
  const year = view.getFullYear();
  const month = view.getMonth();
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(year, month, 1 - offset + i);
    return { date, outside: date.getMonth() !== month };
  });
}

function useClickOutside(ref, handler) {
  useEffect(() => {
    const listener = (e) => {
      if (ref.current && !ref.current.contains(e.target)) handler();
    };
    document.addEventListener("mousedown", listener);
    document.addEventListener("touchstart", listener);
    return () => {
      document.removeEventListener("mousedown", listener);
      document.removeEventListener("touchstart", listener);
    };
  }, [ref, handler]);
}

// price after the manual (one-shot) table hike
function applyHike(price, type, value) {
  const v = Number(value) || 0;
  return type === "percent" ? price * (1 + v / 100) : price + v;
}

/* =========================================================
   ICONS
========================================================= */

const iconProps = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

function ClubIcon() {
  return (
    <svg {...iconProps}>
      <path d="M3 21h18" />
      <path d="M5 21V7l7-4 7 4v14" />
      <path d="M9 21v-6h6v6" />
      <path d="M9 10h.01M15 10h.01" />
    </svg>
  );
}
function EventIcon() {
  return (
    <svg {...iconProps}>
      <path d="M12 3l2.4 5.6L20 9.3l-4.4 3.8 1.3 5.9L12 15.9 7.1 19l1.3-5.9L4 9.3l5.6-.7z" />
    </svg>
  );
}
function CalendarIcon() {
  return (
    <svg {...iconProps}>
      <rect x="3" y="4.5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 2.5v4M16 2.5v4" />
    </svg>
  );
}
function LayersIcon() {
  return (
    <svg {...iconProps}>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m3 13 9 5 9-5" />
    </svg>
  );
}
function TrendIcon() {
  return (
    <svg {...iconProps}>
      <path d="m3 17 6-6 4 4 8-8" />
      <path d="M15 7h6v6" />
    </svg>
  );
}
function PercentIcon() {
  return (
    <svg {...iconProps}>
      <path d="M19 5 5 19" />
      <circle cx="7" cy="7" r="2.5" />
      <circle cx="17" cy="17" r="2.5" />
    </svg>
  );
}
function PlusIcon() {
  return (
    <svg {...iconProps}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
function TrashIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </svg>
  );
}
function ChevronIcon({ direction = "down" }) {
  const rotate =
    direction === "up" ? "rotate(180deg)"
    : direction === "left" ? "rotate(90deg)"
    : direction === "right" ? "rotate(-90deg)"
    : undefined;
  return (
    <svg {...iconProps} style={{ transition: "transform 0.25s ease", transform: rotate }}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
function CheckIcon() {
  return (
    <svg {...iconProps} width={15} height={15} strokeWidth={2.4}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

/* =========================================================
   SWITCH
========================================================= */

function Switch({ checked, onChange, label }) {
  return (
    <button
      aria-checked={checked}
      aria-label={label}
      className={`admin-switch ${checked ? "is-on" : ""}`}
      onClick={() => onChange(!checked)}
      role="switch"
      type="button"
    >
      <span className="admin-switch-thumb" />
    </button>
  );
}

/* =========================================================
   CUSTOM SELECT
========================================================= */

function Select({ label, icon, options, value, onChange, placeholder, disabled }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef(null);
  const listRef = useRef(null);
  const uid = useId();

  useClickOutside(rootRef, () => setOpen(false));

  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open || !listRef.current) return;
    listRef.current
      .querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const openMenu = () => {
    if (disabled) return;
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  const choose = (option) => {
    onChange(option.value);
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
    if (e.key === "Escape") setOpen(false);
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % options.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i - 1 + options.length) % options.length);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (options[active]) choose(options[active]);
    } else if (e.key === "Tab") setOpen(false);
  };

  return (
    <div className="admin-field">
      <span className="admin-field-label" id={`${uid}-label`}>{label}</span>

      <div className="admin-select" ref={rootRef}>
        <button
          aria-controls={`${uid}-list`}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-labelledby={`${uid}-label`}
          className={`admin-select-trigger ${open ? "is-open" : ""}`}
          disabled={disabled}
          onClick={() => (open ? setOpen(false) : openMenu())}
          onKeyDown={handleKeyDown}
          type="button"
        >
          <span className="admin-select-icon">{icon}</span>
          <span className={`admin-select-value ${selected ? "" : "is-placeholder"}`}>
            {selected ? selected.title : placeholder}
          </span>
          <span className="admin-select-chevron">
            <ChevronIcon direction={open ? "up" : "down"} />
          </span>
        </button>

        {open && (
          <ul
            aria-labelledby={`${uid}-label`}
            className="admin-select-menu"
            id={`${uid}-list`}
            ref={listRef}
            role="listbox"
          >
            {options.map((option, index) => {
              const isSelected = option.value === value;
              return (
                <li
                  aria-selected={isSelected}
                  className={`admin-select-option ${isSelected ? "is-selected" : ""} ${
                    index === active ? "is-active" : ""
                  }`}
                  data-index={index}
                  key={option.value}
                  onClick={() => choose(option)}
                  onMouseEnter={() => setActive(index)}
                  role="option"
                >
                  {option.tone && (
                    <span className={`admin-avatar tone-${option.tone}`}>
                      {initials(option.title)}
                    </span>
                  )}
                  <span className="admin-option-text">
                    <strong>{option.title}</strong>
                    <small>{option.sub}</small>
                  </span>
                  {isSelected && (
                    <span className="admin-option-check"><CheckIcon /></span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

/* =========================================================
   DATE RANGE PICKER
========================================================= */

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

function DateRangePicker({ label, start, end, onChange }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => {
    const base = start || new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const rootRef = useRef(null);
  const uid = useId();
  const today = startOfDay(new Date());

  useClickOutside(rootRef, () => setOpen(false));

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

  const triggerText = start
    ? `${formatInput(start)} → ${end ? formatInput(end) : "…"}`
    : "Select dates";

  const footer = !start
    ? "Pick a start date"
    : !end
    ? `${formatShort(start)}, ${start.getFullYear()} – pick an end date`
    : `${formatShort(start)} – ${formatShort(end)}, ${end.getFullYear()}`;

  return (
    <div className="admin-field">
      <span className="admin-field-label" id={`${uid}-label`}>{label}</span>

      <div
        className="admin-select"
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        ref={rootRef}
      >
        <button
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-labelledby={`${uid}-label`}
          className={`admin-select-trigger ${open ? "is-open" : ""}`}
          onClick={() => setOpen((o) => !o)}
          type="button"
        >
          <span className="admin-select-icon"><CalendarIcon /></span>
          <span className={`admin-select-value ${start ? "" : "is-placeholder"}`}>
            {triggerText}
          </span>
          <span className="admin-select-chevron">
            <ChevronIcon direction={open ? "up" : "down"} />
          </span>
        </button>

        {open && (
          <div aria-label="Choose sale dates" className="admin-calendar" role="dialog">
            <p className="admin-calendar-eyebrow">Select dates</p>

            <div className="admin-calendar-nav">
              <button
                aria-label="Previous month"
                className="admin-calendar-arrow"
                onClick={() => shiftMonth(-1)}
                type="button"
              >
                <ChevronIcon direction="left" />
              </button>
              <strong aria-live="polite">{formatMonth(view)}</strong>
              <button
                aria-label="Next month"
                className="admin-calendar-arrow"
                onClick={() => shiftMonth(1)}
                type="button"
              >
                <ChevronIcon direction="right" />
              </button>
            </div>

            <div className="admin-calendar-weekdays" aria-hidden="true">
              {WEEKDAYS.map((d, i) => (
                <span key={i}>{d}</span>
              ))}
            </div>

            <div className="admin-calendar-grid">
              {buildGrid(view).map(({ date, outside }) => {
                const isStart = sameDay(date, start);
                const isEnd = sameDay(date, end);
                const hasRange = start && end && !sameDay(start, end);
                const inRange = hasRange && date > start && date < end;

                const cellClass = [
                  "admin-calendar-cell",
                  inRange && "in-range",
                  hasRange && isStart && "range-start",
                  hasRange && isEnd && "range-end",
                ].filter(Boolean).join(" ");

                const dayClass = [
                  "admin-calendar-day",
                  outside && "is-outside",
                  sameDay(date, today) && "is-today",
                  isStart && "is-start",
                  isEnd && "is-end",
                ].filter(Boolean).join(" ");

                return (
                  <div className={cellClass} key={date.getTime()}>
                    <button
                      aria-label={date.toDateString()}
                      aria-pressed={isStart || isEnd}
                      className={dayClass}
                      onClick={() => pick(date)}
                      type="button"
                    >
                      {date.getDate()}
                    </button>
                  </div>
                );
              })}
            </div>

            <p className="admin-calendar-footer">{footer}</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* =========================================================
   TAB: PHASES
========================================================= */

function PhasesTab({ onDirty }) {
  const [form, setForm] = useState({ name: "", price: "", qty: "", from: "18:00", to: "23:59" });
  const [range, setRange] = useState({ start: null, end: null });
  const [phases, setPhases] = useState([]);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    onDirty();
  };

  const canAdd = form.name.trim() && Number(form.price) > 0 && Number(form.qty) > 0 && range.end;

  const addPhase = () => {
    if (!canAdd) return;
    setPhases((list) => [...list, { id: Date.now(), ...form, ...range }]);
    setForm({ name: "", price: "", qty: "", from: "18:00", to: "23:59" });
    setRange({ start: null, end: null });
    onDirty();
  };

  return (
    <div className="admin-card">
      <div className="admin-card-head">
        <div>
          <h3>Ticket Sale Phases</h3>
          <p>Each phase sells a set quantity at its own price between the dates you choose.</p>
        </div>
      </div>

      <div className="admin-grid-2">
        <label className="admin-field">
          <span className="admin-field-label">Phase Name</span>
          <input onChange={set("name")} placeholder="Early Bird" value={form.name} />
        </label>

        <label className="admin-field">
          <span className="admin-field-label">Ticket Price</span>
          <input min="0" onChange={set("price")} placeholder="500" type="number" value={form.price} />
        </label>

        <label className="admin-field">
          <span className="admin-field-label">Ticket Quantity</span>
          <input min="1" onChange={set("qty")} placeholder="100" type="number" value={form.qty} />
        </label>

        <DateRangePicker
          end={range.end}
          label="Sale Dates"
          onChange={(next) => {
            setRange(next);
            onDirty();
          }}
          start={range.start}
        />

        <label className="admin-field">
          <span className="admin-field-label">Starts At</span>
          <input onChange={set("from")} type="time" value={form.from} />
        </label>

        <label className="admin-field">
          <span className="admin-field-label">Ends At</span>
          <input onChange={set("to")} type="time" value={form.to} />
        </label>
      </div>

      <div className="admin-card-actions">
        <button className="admin-primary-button" disabled={!canAdd} onClick={addPhase} type="button">
          <PlusIcon /> Add phase
        </button>
      </div>

      {phases.length > 0 && (
        <ul className="admin-phase-list">
          {phases.map((p, i) => (
            <li className="admin-phase-item" key={p.id}>
              <span className="admin-phase-index">{i + 1}</span>
              <div className="admin-phase-meta">
                <strong>{p.name}</strong>
                <small>
                  {money(p.price)} · {p.qty} tickets · {formatInput(p.start)} → {formatInput(p.end)} ·{" "}
                  {p.from}–{p.to}
                </small>
              </div>
              <button
                aria-label={`Remove ${p.name}`}
                className="admin-icon-button"
                onClick={() => setPhases((l) => l.filter((x) => x.id !== p.id))}
                type="button"
              >
                <TrashIcon />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* =========================================================
   TAB: TABLE HIKE
========================================================= */

function HikeTab({ hike, setHike }) {
  return (
    <div className="admin-card">
      <div className="admin-card-head">
        <div>
          <h3>Use Increased Price</h3>
          <p>Applies to remaining bookable tables in scope. Sold tables stay unsellable.</p>
          <p>Base layout / event override prices stay in effect.</p>
        </div>
        <Switch
          checked={hike.on}
          label="Use increased price"
          onChange={(on) => setHike((h) => ({ ...h, on }))}
        />
      </div>

      {hike.on && (
        <div className="admin-grid-2 admin-reveal">
          <Select
            icon={<PercentIcon />}
            label="Hike Type"
            onChange={(type) => setHike((h) => ({ ...h, type }))}
            options={HIKE_TYPES}
            value={hike.type}
          />

          <label className="admin-field">
            <span className="admin-field-label">
              Hike Value {hike.type === "percent" ? "(%)" : "(₹)"}
            </span>
            <input
              min="0"
              onChange={(e) => setHike((h) => ({ ...h, value: e.target.value }))}
              placeholder="0"
              type="number"
              value={hike.value}
            />
          </label>
        </div>
      )}
    </div>
  );
}

/* =========================================================
   TAB: AUTO TIERS
========================================================= */

function TiersTab({ tiers, setTiers, hike }) {
  const toggleSection = (id) =>
    setTiers((t) => ({
      ...t,
      sections: t.sections.includes(id) ? t.sections.filter((s) => s !== id) : [...t.sections, id],
    }));

  const n = Number(tiers.every);
  const validEvery = Number.isFinite(n) && n >= 1;

  const scoped = useMemo(
    () =>
      tiers.scope === "whole" || tiers.sections.length === 0
        ? SECTIONS
        : SECTIONS.filter((s) => tiers.sections.includes(s.id)),
    [tiers.scope, tiers.sections]
  );

  const reference = scoped[0] ?? SECTIONS[0];
  const manualBase = hike.on ? applyHike(reference.price, hike.type, hike.value) : reference.price;

  const ladder = Array.from({ length: 4 }, (_, i) => {
    const price = tiers.type === "percent"
      ? manualBase * Math.pow(1 + (Number(tiers.value) || 0) / 100, i)
      : manualBase + i * (Number(tiers.value) || 0);
    return {
      label: `Tier ${i} · Bookings ${i * (validEvery ? n : 1)}–${(i + 1) * (validEvery ? n : 1) - 1}`,
      price,
    };
  });

  return (
    <div className="admin-card">
      <div className="admin-card-head">
        <div>
          <h3>Automatic Table Price Tiers</h3>
          <p>After every N new bookings, stack this hike on the live price. Sold tables keep what they paid.</p>
          <p>
            {tiers.on
              ? "Manual hike applies first, then these tiers stack. Existing bookings are unchanged."
              : "New bookings stay at the layout price plus any one-shot hike."}
          </p>
        </div>
        <Switch
          checked={tiers.on}
          label="Enable automatic tiers"
          onChange={(on) => setTiers((t) => ({ ...t, on }))}
        />
      </div>

      {tiers.on && (
        <div className="admin-reveal">
          <div className="admin-chip-row" role="group" aria-label="Tier scope">
            {[
              { id: "whole", label: "Whole Layout" },
              { id: "sections", label: "Sections" },
            ].map((c) => (
              <button
                aria-pressed={tiers.scope === c.id}
                className={`admin-chip ${tiers.scope === c.id ? "is-active" : ""}`}
                key={c.id}
                onClick={() => setTiers((t) => ({ ...t, scope: c.id }))}
                type="button"
              >
                {c.label}
              </button>
            ))}
          </div>

          {tiers.scope === "sections" && (
            <div className="admin-chip-row admin-chip-row--sub">
              {SECTIONS.map((s) => {
                const on = tiers.sections.includes(s.id);
                return (
                  <button
                    aria-pressed={on}
                    className={`admin-chip admin-chip--small ${on ? "is-active" : ""}`}
                    key={s.id}
                    onClick={() => toggleSection(s.id)}
                    type="button"
                  >
                    {on && <CheckIcon />} {s.name}
                  </button>
                );
              })}
            </div>
          )}

          <div className="admin-grid-3">
            <label className="admin-field">
              <span className="admin-field-label">Bookings per tier</span>
              <input
                min="1"
                onChange={(e) => setTiers((t) => ({ ...t, every: e.target.value }))}
                type="number"
                value={tiers.every}
              />
            </label>

            <Select
              icon={<PercentIcon />}
              label="Hike type"
              onChange={(type) => setTiers((t) => ({ ...t, type }))}
              options={HIKE_TYPES}
              value={tiers.type}
            />

            <label className="admin-field">
              <span className="admin-field-label">Hike value</span>
              <input
                min="0"
                onChange={(e) => setTiers((t) => ({ ...t, value: e.target.value }))}
                type="number"
                value={tiers.value}
              />
            </label>
          </div>

          <p className={`admin-hint ${validEvery ? "" : "is-error"}`}>
            Must be 1 or more. Example: every 10 bookings, the next 10 pay one stacked hike more.
          </p>

          <div className="admin-split">
            <div>
              <h4 className="admin-subheading">Preview Ladder</h4>
              <ul className="admin-ladder">
                {ladder.map((row) => (
                  <li className="admin-ladder-row" key={row.label}>
                    <span>{row.label}</span>
                    <strong>{money(row.price)}</strong>
                  </li>
                ))}
              </ul>
              <p className="admin-hint">
                Based on {reference.name} at {money(reference.price)}
                {hike.on ? " with the table hike applied first." : "."}
              </p>
            </div>

            <div>
              <h4 className="admin-subheading">Live From API</h4>
              <div className="admin-live-box">
                API has not sent live tier counts yet. Floor table below still shows available / sold from the sheet.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================================================
   FLOOR PRICES TABLE
========================================================= */

function FloorPrices({ hike }) {
  const rows = SECTIONS.flatMap((s) =>
    s.tables.map((t) => ({
      section: s.name,
      table: t,
      sold: s.sold.includes(t),
      price: hike.on && !s.sold.includes(t) ? applyHike(s.price, hike.type, hike.value) : s.price,
    }))
  );

  return (
    <div className="admin-card">
      <div className="admin-card-head">
        <div>
          <h3>Floor Prices</h3>
          <p>Current price per person for every table on the layout.</p>
        </div>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Section</th>
              <th>Table</th>
              <th>Status</th>
              <th>Price / person</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.section}-${r.table}`}>
                <td>{r.section}</td>
                <td>{r.table}</td>
                <td>
                  <span className={`admin-badge ${r.sold ? "is-sold" : "is-available"}`}>
                    {r.sold ? "Sold" : "Available"}
                  </span>
                </td>
                <td>{money(r.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* =========================================================
   PAGE
========================================================= */

export default function EventPhasesPage() {
  const [clubId, setClubId] = useState("");
  const [eventId, setEventId] = useState("");
  const [tab, setTab] = useState("phases");
  const [saved, setSaved] = useState(false);

  const [hike, setHike] = useState({ on: false, type: "percent", value: "0" });
  const [tiers, setTiers] = useState({
    on: false,
    scope: "whole",
    sections: [],
    every: "10",
    type: "percent",
    value: "0",
  });

  const club = CLUBS.find((c) => c.id === clubId);

  const clubOptions = CLUBS.map((c) => ({
    value: c.id,
    title: c.name,
    sub: `${c.events.length} ${c.events.length === 1 ? "event" : "events"}`,
    tone: c.tone,
  }));

  const eventOptions = (club ? club.events : []).map((e) => ({
    value: e.id,
    title: e.name,
    sub: e.note,
    tone: club.tone,
  }));

  const markDirty = () => setSaved(false);

  // picking a club also picks its first event so the config shows straight away
  const chooseClub = (value) => {
    const next = CLUBS.find((c) => c.id === value);
    setClubId(value);
    setEventId(next?.events[0]?.id ?? "");
    setTab("phases");
    setSaved(false);
  };

  const setHikeDirty = (fn) => { setHike(fn); markDirty(); };
  const setTiersDirty = (fn) => { setTiers(fn); markDirty(); };

  return (
    <div className="admin-event-phases-page">
      <AdminHeading title="Event Phases" />

      <section className="admin-phases-panel">
        {/* PRICING BANNER */}
        <div className="admin-pricing-banner">
          <div>
            <span>DOOR PRICING</span>
            <h2>Event Pricing</h2>
            <p>
              Set ticket sale phases, a one-shot table hike, and automatic
              table price tiers. Customers and POS only see the live price.
            </p>
          </div>

          <button
            className="admin-primary-button"
            disabled={!eventId}
            onClick={() => setSaved(true)}
            type="button"
          >
            Save Pricing
          </button>
        </div>

        {saved && (
          <p className="admin-report-feedback" role="status">
            Pricing saved for this demo.
          </p>
        )}

        {/* CLUB AND EVENT SELECT */}
        <div className="admin-phase-selects">
          <Select
            icon={<ClubIcon />}
            label="Club"
            onChange={chooseClub}
            options={clubOptions}
            placeholder="Select a club"
            value={clubId}
          />

          <Select
            disabled={!club}
            icon={<EventIcon />}
            label="Event"
            onChange={(value) => {
              setEventId(value);
              markDirty();
            }}
            options={eventOptions}
            placeholder={club ? "Select an event" : "Select a club first"}
            value={eventId}
          />
        </div>

        {/* EVENT CONFIGURATION */}
        {eventId ? (
          <div className="admin-phase-config">
            <div className="admin-tabs" role="tablist" aria-label="Pricing sections">
              {TABS.map((t) => (
                <button
                  aria-selected={tab === t.id}
                  className={`admin-tab ${tab === t.id ? "is-active" : ""}`}
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  role="tab"
                  type="button"
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>

            <div className="admin-tab-panel" key={tab} role="tabpanel">
              {tab === "phases" && <PhasesTab onDirty={markDirty} />}
              {tab === "hike" && <HikeTab hike={hike} setHike={setHikeDirty} />}
              {tab === "tiers" && <TiersTab hike={hike} setTiers={setTiersDirty} tiers={tiers} />}
            </div>

            {tab !== "phases" && <FloorPrices hike={hike} />}
          </div>
        ) : (
          <div className="admin-pick-night">
            <div className="admin-pick-icon">✦</div>
            <h3>Pick A Night</h3>
            <p>Choose a club to configure ticket phases, table hike, and auto tiers.</p>
          </div>
        )}
      </section>
    </div>
  );
}
