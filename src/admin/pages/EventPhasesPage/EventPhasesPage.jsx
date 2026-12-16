import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import AdminHeading from "../../AdminHeading";
import { formatCurrency, formatNumber, useLocaleChange } from "../../locale";
import useAnchoredPopover from "../../useAnchoredPopover";
import "./EventPhasesPage.css";

/* ===================== DEMO DATA (replace with API) ===================== */
const CLUBS = [
  { id: "thalaasa", name: "Thalaasa", tone: "mint", events: [
    { id: "263", name: "#263 · DJ night", note: "Demo event", ticket: { name: "Choose On Spot", sold: 20,
      phases: [{ id: "p1", name: "Phase 1", qty: "120", price: "0" }] } },
    { id: "254", name: "#254 · GENDER TABLE COMBOS 5 DEC", note: "Sat, 5 Dec", ticket: null },
  ] },
  { id: "goa-club", name: "Goa Club", tone: "amber", events: [{ id: "230", name: "#230 · SUNSET SESSIONS 12 DEC", note: "Sat, 12 Dec", ticket: null }] },
  { id: "rizztixx", name: "Rizztixx", tone: "lavender", events: [{ id: "218", name: "#218 · AFTER DARK 19 DEC", note: "Sat, 19 Dec", ticket: null }] },
];

const makeSection = (id, name, price, prefix, count, soldCount) => ({
  id, name, price,
  tables: Array.from({ length: count }, (_, i) => ({ id: `${prefix}${i + 1}`, sold: i < soldCount })),
});
const SECTIONS = [
  makeSection("dance", "Dance Floor Area", 50000, "H", 10, 7),
  makeSection("cubana", "Cubana Section", 5000, "C", 4, 1),
  makeSection("family", "Family Section", 8000, "F", 4, 0),
  makeSection("sunset", "Sunset Section", 12000, "S", 3, 0),
];
const TABLES = SECTIONS.flatMap((s) =>
  s.tables.map((t) => ({ ...t, sectionId: s.id, section: s.name, price: s.price }))
);

// TODO: connect your API here. Throw an error if the request fails.
async function savePricing(eventId, payload) {
  console.log("savePricing", eventId, payload);
}

const HIKE_TYPES = [
  { value: "percent", title: "Percent", sub: "% of the live price" },
  { value: "fixed", title: "Fixed amount", sub: "₹ added per step" },
];

const newConfig = (event) => ({
  phased: true,
  phases: event?.ticket?.phases ?? [],
  hike: { on: false, scope: "whole", sections: [], tables: [], type: "percent", value: "0" },
  tiers: { on: false, scope: "whole", sections: [], every: "10", type: "percent", value: "0" },
});

/* ===================== HELPERS ===================== */
const money = (n) => formatCurrency(Math.round(n), { maximumFractionDigits: 0 });
const initials = (name) => name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
const raise = (price, type, value, steps = 1) => {
  const v = Number(value) || 0;
  return type === "percent" ? price * (1 + v / 100) ** steps : price + v * steps;
};
const toggle = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
const inHike = (t, h) =>
  !t.sold && (h.scope === "whole" || (h.scope === "section" ? h.sections.includes(t.sectionId) : h.tables.includes(t.id)));
const livePrice = (t, h) => (h.on && inHike(t, h) ? raise(t.price, h.type, h.value) : t.price);

// sold tickets fill the phases in order
function withSales(phases, sold) {
  let left = sold;
  return phases.map((p) => {
    const used = Math.min(left, Number(p.qty) || 0);
    left -= used;
    return { ...p, used };
  });
}

function validate(config, ticket) {
  if (ticket && config.phased) {
    const total = config.phases.reduce((a, p) => a + (Number(p.qty) || 0), 0);
    if (total < ticket.sold) return "Total phase quantity cannot be less than tickets already sold.";
    if (config.phases.some((p) => !p.name.trim() || !(Number(p.qty) >= 1) || p.price === "" || Number(p.price) < 0))
      return "Every phase needs a name, a quantity of 1 or more and a price.";
  }
  const { hike, tiers } = config;
  if (hike.on) {
    if (Number(hike.value) < 0) return "Table hike value cannot be negative.";
    if (!TABLES.some((t) => inHike(t, hike))) return "Table Hike: select at least one available section or table.";
  }
  if (tiers.on) {
    if (!(Number(tiers.every) >= 1)) return "Bookings per tier must be 1 or more.";
    if (Number(tiers.value) < 0) return "Auto tier hike value cannot be negative.";
    if (tiers.scope === "sections" && !tiers.sections.length) return "Auto Tiers: select at least one section.";
  }
  return "";
}

/* ===================== SMALL COMPONENTS ===================== */
function Icon({ d, size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
const ICONS = {
  club: "M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6",
  event: "M12 3l2.4 5.6L20 9.3l-4.4 3.8 1.3 5.9L12 15.9 7.1 19l1.3-5.9L4 9.3l5.6-.7z",
  layers: "m12 3 9 5-9 5-9-5 9-5ZM3 13l9 5 9-5",
  trend: "m3 17 6-6 4 4 8-8M15 7h6v6",
  percent: "M19 5 5 19M7 7h.01M17 17h.01",
  down: "m6 9 6 6 6-6",
  up: "m18 15-6-6-6 6",
  check: "M20 6 9 17l-5-5",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14",
};

function Select({ label, icon, options, value, onChange, placeholder }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const uid = useId();
  const close = useCallback(() => setOpen(false), []);
  const popoverStyle = useAnchoredPopover(open, close, triggerRef, listRef);
  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (open) listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const openMenu = () => {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const choose = (o) => {
    onChange(o.value);
    setOpen(false);
  };
  const onKeyDown = (e) => {
    if (e.key === "Escape" || e.key === "Tab") return setOpen(false);
    if (!["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) return;
    e.preventDefault();
    if (!open) openMenu();
    else if (e.key === "ArrowDown") setActive((i) => (i + 1) % options.length);
    else if (e.key === "ArrowUp") setActive((i) => (i - 1 + options.length) % options.length);
    else if (options[active]) choose(options[active]);
  };

  return (
    <div className="admin-field">
      <span className="admin-field-label" id={`${uid}-label`}>{label}</span>
      <div className="admin-select">
        <button ref={triggerRef} type="button" className={`admin-select-trigger ${open ? "is-open" : ""}`}
          aria-haspopup="listbox" aria-expanded={open} aria-labelledby={`${uid}-label`}
          onClick={() => (open ? close() : openMenu())} onKeyDown={onKeyDown}>
          <span className="admin-select-icon"><Icon d={icon} /></span>
          <span className={`admin-select-value ${selected ? "" : "is-placeholder"}`}>{selected?.title ?? placeholder}</span>
          <span className="admin-select-chevron"><Icon d={open ? ICONS.up : ICONS.down} /></span>
        </button>
        {open && createPortal(
          <ul ref={listRef} role="listbox" className="admin-select-menu" style={popoverStyle} aria-labelledby={`${uid}-label`}>
            {options.map((o, i) => (
              <li key={o.value} data-index={i} role="option" aria-selected={o.value === value}
                className={`admin-select-option ${o.value === value ? "is-selected" : ""} ${i === active ? "is-active" : ""}`}
                onClick={() => choose(o)} onMouseEnter={() => setActive(i)}>
                {o.tone && <span className={`admin-avatar tone-${o.tone}`}>{o.badge ?? initials(o.title)}</span>}
                <span className="admin-option-text"><strong>{o.title}</strong><small>{o.sub}</small></span>
                {o.value === value && <span className="admin-option-check"><Icon d={ICONS.check} /></span>}
              </li>
            ))}
          </ul>,
          document.body
        )}
      </div>
    </div>
  );
}

function CardHead({ title, text, checked, onChange }) {
  return (
    <div className="admin-card-head">
      <div><h3>{title}</h3><p>{text}</p></div>
      <button type="button" role="switch" aria-checked={checked} aria-label={title}
        className={`admin-switch ${checked ? "is-on" : ""}`} onClick={() => onChange(!checked)}>
        <span className="admin-switch-thumb" />
      </button>
    </div>
  );
}

function Chips({ items, isOn, onPick }) {
  return (
    <div className="admin-chip-row">
      {items.map((c) => (
        <button key={c.id} type="button" aria-pressed={isOn(c.id)}
          className={`admin-chip ${isOn(c.id) ? "is-active" : ""}`} onClick={() => onPick(c.id)}>
          {c.name}
        </button>
      ))}
    </div>
  );
}

function Field({ label, error, ...props }) {
  return (
    <label className="admin-field">
      <span className="admin-field-label">{label}</span>
      <input aria-invalid={Boolean(error)} {...props} />
      {error && <small className="admin-field-error">{error}</small>}
    </label>
  );
}

function FloorPrices({ hike, onToggleTable }) {
  return (
    <div className="admin-floor">
      <h4 className="admin-subheading">Floor map</h4>
      <p className="admin-hint">{onToggleTable ? "Tap a table to add or remove it from the hike." : "Live price per person on every table."}</p>
      {SECTIONS.map((s) => (
        <div className="admin-zone" key={s.id}>
          <div className="admin-zone-head">
            <strong>{s.name}</strong>
            <span>{s.tables.filter((t) => !t.sold).length} of {s.tables.length} available</span>
          </div>
          <div className="admin-zone-grid">
            {TABLES.filter((t) => t.sectionId === s.id).map((t) => {
              const price = livePrice(t, hike);
              const Tag = onToggleTable && !t.sold ? "button" : "div";
              const picked = onToggleTable && hike.tables.includes(t.id);
              return (
                <Tag key={t.id} type={Tag === "button" ? "button" : undefined}
                  aria-pressed={Tag === "button" ? picked : undefined}
                  onClick={Tag === "button" ? () => onToggleTable(t.id) : undefined}
                  className={`admin-spot ${t.sold ? "is-sold" : ""} ${price !== t.price ? "is-hiked" : ""} ${picked ? "is-picked" : ""}`}>
                  <b>{t.id}</b>
                  {t.sold ? <span>Sold</span> : <span>{money(price)}</span>}
                  {price !== t.price && <del>{money(t.price)}</del>}
                </Tag>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ===================== TAB: PHASES ===================== */
function PhasesTab({ ticket, config, update, goHike }) {
  const [removed, setRemoved] = useState(null);
  if (!ticket) {
    return (
      <div className="admin-empty">
        <p>This event has no ticket tiers yet.<br />You can still set table pricing.</p>
        <button type="button" className="admin-add-button" onClick={goHike}>Go to Table Hike</button>
      </div>
    );
  }
  const rows = withSales(config.phases, ticket.sold);
  const liveIndex = rows.findIndex((p) => p.used < (Number(p.qty) || 0));
  const live = rows[liveIndex];
  const total = rows.reduce((a, p) => a + (Number(p.qty) || 0), 0);
  const setPhases = (phases) => update({ phases });
  const edit = (id, key, value) => setPhases(config.phases.map((p) => (p.id === id ? { ...p, [key]: value } : p)));
  const move = (i, step) => {
    const next = [...config.phases];
    [next[i], next[i + step]] = [next[i + step], next[i]];
    setPhases(next);
  };

  return (
    <>
      <div className="admin-sec">
        <h3 className="admin-ticket-title">
          {ticket.name} <span className="admin-count">{formatNumber(ticket.sold)} / {formatNumber(total)} Sold</span>
        </h3>
        <CardHead title="Enable Phased Pricing" text="Sell tickets in steps, each with its own price."
          checked={config.phased} onChange={(phased) => update({ phased })} />
      </div>

      {config.phased && (
        <>
          <div className="admin-sec">
            <p className="admin-notice">Sales have started. Sold-out phases are locked so inventory and price history stay honest.</p>
            <div className="admin-stats">
              {[
                ["Sold", `${ticket.sold}/${total}`],
                ["Remaining", Math.max(0, total - ticket.sold)],
                ["Live Phase", live?.name ?? "Sold out"],
                ["Door Price", live ? money(Number(live.price)) : "—"],
              ].map(([label, value]) => (
                <div className="admin-stat" key={label}><span>{label}</span><strong>{value}</strong></div>
              ))}
            </div>
            <div className="admin-pbar" role="img" aria-label={`${ticket.sold} of ${total} tickets sold`}>
              {rows.map((p, i) => {
                const q = Number(p.qty) || 0;
                return (
                  <div key={p.id} className={`admin-seg ${i === liveIndex ? "is-live" : ""}`} style={{ flex: Math.max(q, 1) }}>
                    <i style={{ width: `${q ? Math.round((p.used / q) * 100) : 0}%` }} />
                  </div>
                );
              })}
            </div>
            {live && <p className="admin-hint">{Number(live.qty) - live.used} left in this phase. A purchase cannot cross into the next phase.</p>}
            {live && Number(live.price) === 0 && <p className="admin-notice is-warn">The live price is ₹0, so tickets are free right now.</p>}
          </div>

          <div className="admin-sec">
            <div className="admin-rows">
              {rows.map((p, i) => {
                const soldOut = liveIndex === -1 || i < liveIndex;
                const upcoming = liveIndex !== -1 && i > liveIndex;
                return (
                  <div className={`admin-row ${i === liveIndex ? "is-live" : ""}`} key={p.id}>
                    <span className={`admin-row-status ${i === liveIndex ? "is-live" : ""}`}>
                      {soldOut ? "Sold out" : upcoming ? "Next" : "Live"}
                    </span>
                    <Field label="Phase Name" error={!p.name.trim() && "Enter a name"} disabled={soldOut} value={p.name} onChange={(e) => edit(p.id, "name", e.target.value)} />
                    <Field label="Qty" error={!(Number(p.qty) >= Math.max(1, p.used)) && `At least ${Math.max(1, p.used)}`} type="number" min={Math.max(1, p.used)} disabled={soldOut} value={p.qty} onChange={(e) => edit(p.id, "qty", e.target.value)} />
                    <Field label="Price (₹)" error={(p.price === "" || Number(p.price) < 0) && "Enter a price"} type="number" min="0" disabled={soldOut} value={p.price} onChange={(e) => edit(p.id, "price", e.target.value)} />
                    <div className="admin-row-actions">
                      <button type="button" className="admin-icon-button" aria-label="Move up"
                        disabled={!upcoming || i <= liveIndex + 1} onClick={() => move(i, -1)}><Icon d={ICONS.up} /></button>
                      <button type="button" className="admin-icon-button" aria-label="Move down"
                        disabled={!upcoming || i === rows.length - 1} onClick={() => move(i, 1)}><Icon d={ICONS.down} /></button>
                      <button type="button" className="admin-icon-button" aria-label="Delete phase"
                        disabled={p.used > 0 || rows.length === 1}
                        onClick={() => {
                          setRemoved({ phases: config.phases, name: p.name });
                          setPhases(config.phases.filter((x) => x.id !== p.id));
                        }}><Icon d={ICONS.trash} /></button>
                    </div>
                  </div>
                );
              })}
            </div>
            <button type="button" className="admin-add-button"
              onClick={() => setPhases([...config.phases, { id: `p${Date.now()}`, name: `Phase ${config.phases.length + 1}`, qty: "50", price: config.phases.at(-1)?.price ?? "0" }])}>
              + Add Phase
            </button>
            {removed && (
              <p className="admin-notice admin-undo" role="status">
                {removed.name} removed.
                <button type="button" className="admin-chip" onClick={() => { setPhases(removed.phases); setRemoved(null); }}>Undo</button>
              </p>
            )}
          </div>
        </>
      )}
    </>
  );
}

/* ===================== TAB: TABLE HIKE ===================== */
function HikeTab({ hike, update }) {
  const set = (patch) => update({ hike: { ...hike, ...patch } });
  return (
    <>
      <div className="admin-sec">
        <CardHead title="Use Increased Price" text="Applies to remaining bookable tables in scope. Sold tables stay unsellable."
          checked={hike.on} onChange={(on) => set({ on })} />
      </div>
      {hike.on && (
        <>
          <div className="admin-sec">
            <Chips items={[{ id: "whole", name: "Whole Layout" }, { id: "section", name: "Section" }, { id: "tables", name: "Selected Tables" }]}
              isOn={(id) => hike.scope === id} onPick={(scope) => set({ scope })} />
            {hike.scope === "section" && (
              <Chips items={SECTIONS} isOn={(id) => hike.sections.includes(id)}
                onPick={(id) => set({ sections: toggle(hike.sections, id) })} />
            )}
            <div className="admin-grid-3">
              <Select label="Hike Type" icon={ICONS.percent} options={HIKE_TYPES} value={hike.type} onChange={(type) => set({ type })} />
              <Field label={`Hike Value ${hike.type === "percent" ? "(%)" : "(₹)"}`} type="number" min="0"
                value={hike.value} onChange={(e) => set({ value: e.target.value })} />
              <p className="admin-scope-count">{TABLES.filter((t) => inHike(t, hike)).length} remaining tables in scope</p>
            </div>
          </div>
          <div className="admin-sec">
            <FloorPrices hike={hike} onToggleTable={hike.scope === "tables" ? (id) => set({ tables: toggle(hike.tables, id) }) : undefined} />
          </div>
        </>
      )}
    </>
  );
}

/* ===================== TAB: AUTO TIERS ===================== */
function TiersTab({ tiers, hike, update }) {
  const set = (patch) => update({ tiers: { ...tiers, ...patch } });
  const step = Math.max(1, Math.floor(Number(tiers.every)) || 1);
  const example = TABLES.find((t) => !t.sold && (tiers.scope === "whole" || tiers.sections.includes(t.sectionId)));

  return (
    <>
      <div className="admin-sec">
        <CardHead title="Automatic Table Price Tiers"
          text="After every N new bookings, stack this hike on the live price. Sold tables keep what they paid. Manual hike applies first."
          checked={tiers.on} onChange={(on) => set({ on })} />
      </div>
      {tiers.on && (
        <>
          <div className="admin-sec">
            <Chips items={[{ id: "whole", name: "Whole Layout" }, { id: "sections", name: "Sections" }]}
              isOn={(id) => tiers.scope === id} onPick={(scope) => set({ scope })} />
            {tiers.scope === "sections" && (
              <Chips items={SECTIONS} isOn={(id) => tiers.sections.includes(id)}
                onPick={(id) => set({ sections: toggle(tiers.sections, id) })} />
            )}
            <div className="admin-grid-3">
              <Field label="Bookings Per Tier" type="number" min="1" value={tiers.every} onChange={(e) => set({ every: e.target.value })} />
              <Select label="Hike Type" icon={ICONS.percent} options={HIKE_TYPES} value={tiers.type} onChange={(type) => set({ type })} />
              <Field label="Hike Value" type="number" min="0" value={tiers.value} onChange={(e) => set({ value: e.target.value })} />
            </div>
            <p className="admin-hint">Must be 1 or more. Example: every 10 bookings, the next 10 pay one stacked hike more.</p>
          </div>
          <div className="admin-sec">
            <div className="admin-split">
              <div>
                <h4 className="admin-subheading">Preview Ladder {example && `(table ${example.id})`}</h4>
                <ul className="admin-stairs">
                  {example && [0, 1, 2, 3].map((i) => (
                    <li key={i} style={{ "--step": i }}>
                      <strong>{money(raise(livePrice(example, hike), tiers.type, tiers.value, i))}</strong>
                      <i />
                      <span>Bookings {i * step}–{(i + 1) * step - 1}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="admin-subheading">Live From API</h4>
                <div className="admin-live-box">API has not sent live tier counts yet. Floor table below still shows available / sold from the sheet.</div>
              </div>
            </div>
          </div>
          <div className="admin-sec">
            <FloorPrices hike={hike} />
          </div>
        </>
      )}
    </>
  );
}

/* ===================== PAGE ===================== */
const TABS = [
  { id: "phases", label: "Phases", icon: ICONS.layers },
  { id: "hike", label: "Table Hike", icon: ICONS.trend },
  { id: "tiers", label: "Auto Tiers" },
];

export default function EventPhasesPage() {
  useLocaleChange();
  const [clubId, setClubId] = useState(CLUBS[0].id);
  const [eventId, setEventId] = useState(CLUBS[0].events[0].id);
  const [tab, setTab] = useState("phases");
  const [configs, setConfigs] = useState({}); // settings are kept per event
  const [status, setStatus] = useState(null);
  const [saved, setSaved] = useState({});
  const [saving, setSaving] = useState(false);

  const club = CLUBS.find((c) => c.id === clubId);
  const event = club?.events.find((e) => e.id === eventId);
  const config = configs[eventId] ?? newConfig(event);

  const update = (patch) => {
    setConfigs((all) => ({ ...all, [eventId]: { ...(all[eventId] ?? newConfig(event)), ...patch } }));
    setStatus(null);
  };

  const save = async () => {
    const error = validate(config, event.ticket);
    if (error) return setStatus({ text: error, error: true });
    setSaving(true);
    try {
      await savePricing(eventId, config);
      setSaved((all) => ({ ...all, [eventId]: config }));
      setStatus({ text: "Pricing saved." });
    } catch {
      setStatus({ text: "Could not save pricing. Please try again.", error: true });
    } finally {
      setSaving(false);
    }
  };

  const base = saved[eventId] ?? newConfig(event);
  const dirty = JSON.stringify(config) !== JSON.stringify(base);
  const badges = { phases: event?.ticket && config.phased, hike: config.hike.on, tiers: config.tiers.on };

  return (
    <div className="admin-event-phases-page">
      <AdminHeading title="Event Phases" />
      <section className="admin-phases-panel">
        <header className="admin-pricing-banner">
          <div>
            <span className="admin-pricing-tag">DOOR PRICING</span>
            <h2>Event Pricing</h2>
            <p>Set ticket sale phases, a one-shot table hike, and automatic table price tiers. Customers and POS only see the live price.</p>
          </div>
        </header>

        <div className="admin-phase-selects">
          <Select label="Clubs" icon={ICONS.club} value={clubId} placeholder="Select a club"
            options={CLUBS.map((c) => ({ value: c.id, title: c.name, tone: c.tone, sub: `${formatNumber(c.events.length)} ${c.events.length === 1 ? "event" : "events"}` }))}
            onChange={(id) => {
              setClubId(id);
              setEventId(CLUBS.find((c) => c.id === id).events[0]?.id ?? "");
              setTab("phases");
              setStatus(null);
            }} />
          <Select label="Event" icon={ICONS.event} value={eventId} placeholder="Select an event"
            options={(club?.events ?? []).map((e) => ({ value: e.id, title: e.name, sub: e.note, tone: club.tone, badge: e.id }))}
            onChange={(id) => {
              setEventId(id);
              setStatus(null);
            }} />
        </div>

        {event ? (
          <div className="admin-phase-config">
            <div className="admin-tabs" role="tablist" aria-label="Pricing sections">
              {TABS.map((t) => (
                <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
                  className={`admin-tab ${tab === t.id ? "is-active" : ""}`} onClick={() => setTab(t.id)}>
                  {t.icon && <Icon d={t.icon} />}
                  {t.label}
                  <em className={badges[t.id] ? "is-on" : ""}>{badges[t.id] ? "On" : "Off"}</em>
                </button>
              ))}
            </div>
            <div className="admin-panel" role="tabpanel" key={`${eventId}-${tab}`}>
              {tab === "phases" && <PhasesTab ticket={event.ticket} config={config} update={update} goHike={() => setTab("hike")} />}
              {tab === "hike" && <HikeTab hike={config.hike} update={update} />}
              {tab === "tiers" && <TiersTab tiers={config.tiers} hike={config.hike} update={update} />}
            </div>
          </div>
        ) : (
          <div className="admin-panel admin-pick-night"><h3>Pick an event</h3><p>Choose a club and an event to set pricing.</p></div>
        )}
        {event && (
          <div className={`admin-savebar ${dirty ? "is-dirty" : ""}`}>
            <p role="status" className={status?.error ? "is-error" : ""}>
              {status?.text ?? (dirty ? "You have unsaved changes." : "No changes to save.")}
            </p>
            <button type="button" className="admin-chip" disabled={!dirty}
              onClick={() => { setConfigs((all) => ({ ...all, [eventId]: base })); setStatus(null); }}>
              Discard
            </button>
            <button type="button" className="admin-primary-button" disabled={!dirty || saving} onClick={save}>
              {saving ? "Saving..." : "Save Pricing"}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
