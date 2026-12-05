import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./AddLayout.css";

/* Accepts options as strings or { value, label } objects */
const normalizeOption = (option) =>
  typeof option === "object" && option !== null
    ? { value: option.value ?? option.v, label: option.label ?? option.l ?? String(option.value) }
    : { value: option, label: String(option) };

function SelectDropdown({ label, icon, value, options = [], onChange, Icon }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const items = options.map(normalizeOption);
  const current = items.find((item) => item.value === value);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const gap = 6;
    const edge = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const width = Math.min(Math.max(rect.width, 200), vw - edge * 2);
    let left = rect.left;
    if (left + width > vw - edge) left = vw - edge - width;
    if (left < edge) left = edge;

    const spaceBelow = vh - rect.bottom - gap - edge;
    const spaceAbove = rect.top - gap - edge;
    const openUp = spaceBelow < 200 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(280, openUp ? spaceAbove : spaceBelow));

    setPos({
      left,
      width,
      maxHeight,
      ...(openUp
        ? { bottom: vh - rect.top + gap, top: "auto" }
        : { top: rect.bottom + gap, bottom: "auto" }),
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return undefined;
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (event) => {
      if (
        triggerRef.current?.contains(event.target) ||
        menuRef.current?.contains(event.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  /* scroll the selected option into view when opened */
  useEffect(() => {
    if (!open || !pos) return;
    menuRef.current?.querySelector(".vt-dd-opt.on")?.scrollIntoView({ block: "nearest" });
  }, [open, pos]);

  /* render inside .vt-page so the theme CSS variables still apply */
  const portalTarget =
    (triggerRef.current && triggerRef.current.closest(".vt-page")) || document.body;

  return (
    <div className="vt-dd">
      {label && <span className="vt-dd-label">{label}</span>}
      <button
        ref={triggerRef}
        type="button"
        className={`vt-dd-btn${open ? " open" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((isOpen) => !isOpen)}
      >
        {icon && Icon && <Icon name={icon} size={16} sw={2} />}
        <span className="vt-dd-value">{current ? current.label : "Select..."}</span>
        <i className="vt-dd-caret" />
      </button>

      {open &&
        pos &&
        createPortal(
          <ul
            ref={menuRef}
            role="listbox"
            className="vt-dd-menu"
            style={{
              top: pos.top,
              bottom: pos.bottom,
              left: pos.left,
              width: pos.width,
              maxHeight: pos.maxHeight,
            }}
          >
            {items.map((item) => (
              <li
                key={String(item.value)}
                role="option"
                aria-selected={item.value === value}
                tabIndex={0}
                className={`vt-dd-opt${item.value === value ? " on" : ""}`}
                onClick={() => {
                  onChange(item.value);
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onChange(item.value);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }
                }}
              >
                {item.label}
              </li>
            ))}
          </ul>,
          portalTarget
        )}
    </div>
  );
}

export default function AddLayout({
  AVAILABILITY,
  Icon,
  addArea,
  addSlot,
  deleteSlot,
  error,
  form,
  isEditing,
  removeArea,
  saveLayout,
  selectedArea,
  selectedAreaId,
  setField,
  setSelectedAreaId,
  setShowSchedule,
  setView,
  showSchedule,
  statusColor,
  TIMEZONES,
  updateArea,
  updateSlot,
}) {
  return (
    <>
      <section className="vt-glass vt-pad vt-flat" style={{ "--d": ".1s" }}>
        <div className="vt-g-title vt-nomb">
          <div>
            <h3>{isEditing ? "Edit Layout" : "New Layout"}</h3>
            <span className="vt-muted vt-sm">
              {isEditing ? "Update the areas and schedule" : "Set up the areas and schedule"}
            </span>
          </div>
          <div className="vt-pills">
            <button
              className="vt-pill sm ol"
              type="button"
              onClick={() => setView("layouts")}
            >
              <Icon name="left" size={14} sw={2} /> Back To Layouts
            </button>
            <button
              className="vt-pill sm ol"
              type="button"
              onClick={() => setShowSchedule((visible) => !visible)}
            >
              {showSchedule ? "Hide Layout & Schedule" : "Show Layout & Schedule"}
            </button>
            <button className="vt-cta sm" type="button" onClick={saveLayout}>
              {isEditing ? "Update" : "Save"} <Icon name="check" size={15} sw={2.4} />
            </button>
          </div>
        </div>
        {error && <div className="vt-error">{error}</div>}
      </section>

      {showSchedule && (
        <>
          <section className="vt-glass vt-pad vt-raise vt-flat" style={{ "--d": ".14s" }}>
            <div className="vt-g-title">
              <h3>Layout &amp; Schedule</h3>
            </div>
            <div className="vt-grid4">
              <div>
                <span className="vt-dd-label">View key (slug, unique per club)</span>
                <input
                  className="vt-input"
                  placeholder="e.g. main-floor"
                  value={form.viewKey}
                  onChange={(event) => setField("viewKey", event.target.value)}
                />
              </div>
              <div>
                <span className="vt-dd-label">Title</span>
                <input
                  className="vt-input"
                  placeholder="e.g. Main Floor"
                  value={form.title}
                  onChange={(event) => setField("title", event.target.value)}
                />
              </div>
              <SelectDropdown
                Icon={Icon}
                label="Timezone (IANA)"
                icon="clock"
                value={form.timezone}
                options={TIMEZONES}
                onChange={(value) => setField("timezone", value)}
              />
              <div>
                <span className="vt-dd-label">Sort order</span>
                <input
                  type="number"
                  className="vt-input"
                  value={form.sort}
                  onChange={(event) => setField("sort", event.target.value)}
                />
              </div>
            </div>
          </section>

          <section className="vt-glass vt-pad vt-flat" style={{ "--d": ".18s" }}>
            <div className="vt-g-title">
              <h3>Time Slots</h3>
              <button className="vt-pill sm ol" type="button" onClick={addSlot}>
                <Icon name="plus" size={14} sw={2.2} /> Add Slot
              </button>
            </div>
            <div className="vt-tbl">
              <table className="vt-slot-table">
                <thead>
                  <tr>
                    <th>Key</th>
                    <th>Label</th>
                    <th>Start (HH:mm)</th>
                    <th>End (HH:mm)</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {form.slots.map((slot) => (
                    <tr key={slot.uid}>
                      <td>
                        <input
                          className="vt-input sm"
                          value={slot.key}
                          onChange={(event) =>
                            updateSlot(slot.uid, "key", event.target.value)
                          }
                        />
                      </td>
                      <td>
                        <input
                          className="vt-input sm"
                          placeholder="e.g. Dinner"
                          value={slot.label}
                          onChange={(event) =>
                            updateSlot(slot.uid, "label", event.target.value)
                          }
                        />
                      </td>
                      <td>
                        <input
                          className="vt-input sm"
                          value={slot.start}
                          onChange={(event) =>
                            updateSlot(slot.uid, "start", event.target.value)
                          }
                        />
                      </td>
                      <td>
                        <input
                          className="vt-input sm"
                          value={slot.end}
                          onChange={(event) =>
                            updateSlot(slot.uid, "end", event.target.value)
                          }
                        />
                      </td>
                      <td>
                        <button
                          className="vt-btn-o danger"
                          type="button"
                          onClick={() => deleteSlot(slot.uid)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {form.slots.length === 0 && (
                    <tr>
                      <td colSpan={5} className="vt-none">
                        No slots yet. Click Add Slot.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <div className="vt-legend">
        {AVAILABILITY.map((availability) => (
          <span key={availability.v}>
            <i style={{ "--c": statusColor(availability.v) }} /> {availability.l}
          </span>
        ))}
      </div>

      <div className="vt-workspace">
        <section className="vt-glass vt-pad vt-flat" style={{ "--d": ".22s" }}>
          <div className="vt-g-title">
            <h3>Areas</h3>
            <span className="vt-muted vt-sm">{form.areas.length}</span>
          </div>

          <button className="vt-pill sm ol vt-block" type="button" onClick={addArea}>
            <Icon name="plus" size={14} sw={2.2} /> Add Party Area
          </button>

          <div className="vt-areas">
            {form.areas.map((area) => (
              <div
                key={area.id}
                role="button"
                tabIndex={0}
                className={`vt-area${area.id === selectedAreaId ? " on" : ""}`}
                style={{ "--c": statusColor(area.availability) }}
                onClick={() => setSelectedAreaId(area.id)}
                onKeyDown={(event) =>
                  event.key === "Enter" && setSelectedAreaId(area.id)
                }
              >
                <span className="vt-area-dot" />
                <div className="vt-area-txt">
                  <b>{area.label || "Untitled"}</b>
                  <small>
                    INR / pax · {area.minGuests}-{area.maxGuests} guests
                  </small>
                </div>
                <span className="vt-status">
                  <i />
                  Auto
                </span>
                <button
                  className="vt-x"
                  type="button"
                  aria-label="Remove area"
                  onClick={(event) => {
                    event.stopPropagation();
                    removeArea(area.id);
                  }}
                >
                  <Icon name="x" size={14} sw={2.2} />
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="vt-glass vt-pad vt-flat" style={{ "--d": ".26s" }}>
          <div className="vt-g-title">
            <h3>Area Details</h3>
          </div>

          <div className="vt-info">
            Guest checkout: if this zone has nested tables, pass the table document _id as areaId. If
            the zone has no tables, pass the zone document _id.
          </div>

          {selectedArea ? (
            <div className="vt-details">
              <div className="vt-grid2">
                <div>
                  <span className="vt-dd-label">
                    Label <em className="vt-req">*</em>
                  </span>
                  <input
                    className="vt-input"
                    value={selectedArea.label}
                    onChange={(event) =>
                      updateArea(selectedArea.id, { label: event.target.value })
                    }
                  />
                </div>

                <div>
                  <span className="vt-dd-label">Code (optional)</span>
                  <input
                    className="vt-input"
                    value={selectedArea.code}
                    onChange={(event) =>
                      updateArea(selectedArea.id, { code: event.target.value })
                    }
                  />
                </div>
              </div>

              <div className="vt-grid3">
                <div>
                  <span className="vt-dd-label">Price / pax</span>
                  <input
                    type="number"
                    className="vt-input"
                    value={selectedArea.price}
                    onChange={(event) =>
                      updateArea(selectedArea.id, { price: event.target.value })
                    }
                  />
                </div>
                <div>
                  <span className="vt-dd-label">Min guests</span>
                  <input
                    type="number"
                    className="vt-input"
                    value={selectedArea.minGuests}
                    onChange={(event) =>
                      updateArea(selectedArea.id, {
                        minGuests: Number(event.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <span className="vt-dd-label">Max guests</span>
                  <input
                    type="number"
                    className="vt-input"
                    value={selectedArea.maxGuests}
                    onChange={(event) =>
                      updateArea(selectedArea.id, {
                        maxGuests: Number(event.target.value),
                      })
                    }
                  />
                </div>
              </div>

              <div>
                <span className="vt-dd-label">Manual availability</span>
                <div className="vt-pills">
                  {AVAILABILITY.map((availability) => (
                    <button
                      key={availability.v}
                      type="button"
                      className={`vt-pill sm${
                        selectedArea.availability === availability.v ? " on" : " ol"
                      }`}
                      onClick={() =>
                        updateArea(selectedArea.id, {
                          availability: availability.v,
                        })
                      }
                    >
                      {availability.l}
                    </button>
                  ))}
                </div>
              </div>

              <div className="vt-toggle">
                <div>
                  <b>Online Sold Out</b>
                  <small>
                    Guests cannot book this table online. Staff POS can still sell it.
                  </small>
                </div>
                <label className="vt-switch">
                  <input
                    type="checkbox"
                    checked={selectedArea.onlineSoldOut}
                    onChange={(event) =>
                      updateArea(selectedArea.id, {
                        onlineSoldOut: event.target.checked,
                      })
                    }
                  />
                  <span />
                </label>
              </div>

              <div className="vt-toggle">
                <div>
                  <b>Offline Sold Out</b>
                  <small>Hide this table from staff POS sales.</small>
                </div>
                <label className="vt-switch">
                  <input
                    type="checkbox"
                    checked={selectedArea.offlineSoldOut}
                    onChange={(event) =>
                      updateArea(selectedArea.id, {
                        offlineSoldOut: event.target.checked,
                      })
                    }
                  />
                  <span />
                </label>
              </div>
            </div>
          ) : (
            <p className="vt-none">Select an area to edit its details.</p>
          )}
        </section>
      </div>
    </>
  );
}