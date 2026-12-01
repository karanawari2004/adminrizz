import { useEffect, useId, useMemo, useRef, useState } from "react";
import AdminHeading from "../../AdminHeading";
import "./EventPhasesPage.css";

/* =========================================================
   DEMO DATA  (replace with your API data)
   - an event with `tiers: []` shows the empty state
========================================================= */

const CLUBS = [
  {
    id: "thalaasa",
    name: "Thalaasa",
    tone: "mint",
    events: [
      { id: "254", name: "#254 · GENDER TABLE COMBOS 5 DEC", note: "Sat, 5 Dec", tiers: [] },
      {
        id: "251",
        name: "#251 · SATURDAY NIGHT LIVE 28 NOV",
        note: "Sat, 28 Nov",
        tiers: [
          { id: 1, name: "Early Bird", price: 500, qty: 100 },
          { id: 2, name: "Regular", price: 800, qty: 200 },
        ],
      },
    ],
  },
  {
    id: "goa-club",
    name: "Goa Club",
    tone: "amber",
    events: [{ id: "230", name: "#230 · SUNSET SESSIONS 12 DEC", note: "Sat, 12 Dec", tiers: [] }],
  },
  {
    id: "rizztixx",
    name: "Rizztixx",
    tone: "lavender",
    events: [{ id: "218", name: "#218 · AFTER DARK 19 DEC", note: "Sat, 19 Dec", tiers: [] }],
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

const initials = (name) =>
  name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

const money = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;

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
function ChevronIcon({ direction = "down" }) {
  return (
    <svg
      {...iconProps}
      style={{
        transition: "transform 0.25s ease",
        transform: direction === "up" ? "rotate(180deg)" : undefined,
      }}
    >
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
                      {option.badge ?? initials(option.title)}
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
   FLOOR PRICES (shown inside Table Hike / Auto Tiers when on)
========================================================= */

function FloorPrices({ hike }) {
  const rows = SECTIONS.flatMap((s) =>
    s.tables.map((t) => {
      const sold = s.sold.includes(t);
      return {
        section: s.name,
        table: t,
        sold,
        price: hike.on && !sold ? applyHike(s.price, hike.type, hike.value) : s.price,
      };
    })
  );

  return (
    <div className="admin-floor">
      <h4 className="admin-subheading">Floor Prices</h4>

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
   TAB: PHASES
========================================================= */

function PhasesTab({ tiers }) {
  if (tiers.length === 0) {
    return (
      <div className="admin-card admin-empty-card">
        <p>This event has no ticket tiers yet.</p>
      </div>
    );
  }

  return (
    <div className="admin-card">
      <div className="admin-card-head">
        <div>
          <h3>Ticket Tiers</h3>
          <p>Ticket phases configured for this event.</p>
        </div>
      </div>

      <ul className="admin-phase-list">
        {tiers.map((t, i) => (
          <li className="admin-phase-item" key={t.id}>
            <span className="admin-phase-index">{i + 1}</span>
            <div className="admin-phase-meta">
              <strong>{t.name}</strong>
              <small>
                {money(t.price)} · {t.qty} tickets
              </small>
            </div>
          </li>
        ))}
      </ul>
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
        <div className="admin-reveal">
          <div className="admin-grid-2">
            <Select
              icon={<PercentIcon />}
              label="Hike type"
              onChange={(type) => setHike((h) => ({ ...h, type }))}
              options={HIKE_TYPES}
              value={hike.type}
            />

            <label className="admin-field">
              <span className="admin-field-label">
                Hike value {hike.type === "percent" ? "(%)" : "(₹)"}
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

          <FloorPrices hike={hike} />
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
  const step = validEvery ? n : 1;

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
    const price =
      tiers.type === "percent"
        ? manualBase * Math.pow(1 + (Number(tiers.value) || 0) / 100, i)
        : manualBase + i * (Number(tiers.value) || 0);
    return {
      label: `Tier ${i} · Bookings ${i * step}–${(i + 1) * step - 1}`,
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
            </div>

            <div>
              <h4 className="admin-subheading">Live From API</h4>
              <div className="admin-live-box">
                API has not sent live tier counts yet. Floor table below still shows available / sold from the sheet.
              </div>
            </div>
          </div>

          <FloorPrices hike={hike} />
        </div>
      )}
    </div>
  );
}

/* =========================================================
   PAGE
========================================================= */

export default function EventPhasesPage() {
  const [clubId, setClubId] = useState(CLUBS[0].id);
  const [eventId, setEventId] = useState(CLUBS[0].events[0].id);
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
  const event = club?.events.find((e) => e.id === eventId);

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
    badge: e.id,
  }));

  const markDirty = () => setSaved(false);

  // picking a club also picks its first event so the config shows straight away
  const chooseClub = (value) => {
    const next = CLUBS.find((c) => c.id === value);
    setClubId(value);
    setEventId(next?.events[0]?.id ?? "");
    setTab("phases");
    markDirty();
  };

  const setHikeDirty = (fn) => {
    setHike(fn);
    markDirty();
  };
  const setTiersDirty = (fn) => {
    setTiers(fn);
    markDirty();
  };

  return (
    <div className="admin-event-phases-page">
      <AdminHeading title="Event Phases" />

      <section className="admin-phases-panel">
        {/* PRICING BANNER */}
        <div className="admin-pricing-banner">
          <div>
            <span className="admin-pricing-tag">DOOR PRICING</span>
            <h2>Event Pricing</h2>
            <p>
              Set ticket sale phases, a one-shot table hike, and automatic table
              price tiers. Customers and POS only see the live price.
            </p>
          </div>

          <button
            className="admin-primary-button"
            disabled={!event}
            onClick={() => setSaved(true)}
            type="button"
          >
            Save Pricing
          </button>
        </div>

        {saved && (
          <p className="admin-report-feedback" role="status">
            Pricing saved.
          </p>
        )}

        {/* CLUBS AND EVENT SELECT */}
        <div className="admin-phase-selects">
          <Select
            icon={<ClubIcon />}
            label="Clubs"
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
        {event ? (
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
              {tab === "phases" && <PhasesTab tiers={event.tiers} />}
              {tab === "hike" && <HikeTab hike={hike} setHike={setHikeDirty} />}
              {tab === "tiers" && <TiersTab hike={hike} setTiers={setTiersDirty} tiers={tiers} />}
            </div>
          </div>
        ) : (
          <div className="admin-pick-night">
            <div className="admin-pick-icon">✦</div>
            <h3>Pick an event</h3>
            <p>Choose a club and an event to configure ticket phases, table hike, and auto tiers.</p>
          </div>
        )}
      </section>
    </div>
  );
}