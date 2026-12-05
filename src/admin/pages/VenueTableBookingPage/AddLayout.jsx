import { useEffect } from "react";
import "./AddLayout.css";

const TIMEZONE = "Asia/Kolkata";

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
  updateArea,
  updateSlot,
}) {
  /* keep the saved value fixed to Asia/Kolkata */
  useEffect(() => {
    if (form.timezone !== TIMEZONE) setField("timezone", TIMEZONE);
  }, [form.timezone, setField]);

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
              <div>
                <span className="vt-dd-label">Timezone (IANA)</span>
                <input className="vt-input" value={TIMEZONE} readOnly />
              </div>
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