import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./AddLayout.css";

const TIMEZONE = "Asia/Kolkata";

// MAP IMAGE: change this link to change the default map
const MAP_URL =
  "https://res.cloudinary.com/dpki3q2cc/image/upload/v1794935452/ms2ejlwkb2lftmctssiw.jpg";

/* ------------------------------------------------------------------ */
/* Preset areas. These positions were measured on the DEFAULT map only */
/* (465 x 330 px), so they are used only while MAP_URL is the map.     */
/* Every table has the same price as its area.                         */
/* ------------------------------------------------------------------ */
const pts = (text) =>
  text.split(" ").map((pair) => {
    const [x, y] = pair.split(",").map(Number);
    return { x: (x / 465) * 100, y: (y / 330) * 100 };
  });

const preset = (id, label, price, minGuests, maxGuests, pin, outline, tables) => ({
  id, label, price, priceType: "person", minGuests, maxGuests, code: "", availability: "available",
  onlineSoldOut: false, offlineSoldOut: false, ...pts(pin)[0], points: pts(outline),
  tables: pts(tables).map((p, i) => ({ id: `${id}_t${i + 1}`, label: "", price, priceType: "person", ...p })),
});

const PRESET_AREAS = [
  preset("dance", "DANCE FLOOR AREA", 20000, 10, 10, "274,139",
    "129,106 194,104 195,146 224,145 295,146 292,105 345,104 353,214 298,214 300,261 224,261 130,259 127,165",
    "172,130 171,151 170,167 139,172 139,186 139,202 139,220 139,234 169,248 171,203 214,166 214,184 215,204 215,236 305,157 307,178 308,198 340,169 341,187 343,206"),
  preset("cubana", "CUBANA SECTION", 10000, 1, 10, "397,149",
    "359,38 361,23 385,26 416,26 431,44 457,214 446,226 419,226 412,239 445,241 448,262 310,264 309,217 353,210 366,221 338,42",
    "353,53 368,50 387,43 406,56 356,67 371,69 356,80 408,89 356,93 375,111 396,112 425,120 360,121 375,125 398,126 361,137 375,141 362,154 376,159 430,161 364,172 378,174 403,174 365,188 379,190 405,190 364,204 381,206 406,207 433,204 368,221 382,222 410,222 375,242 377,255 319,263 331,264 343,264 356,265 370,265"),
  preset("family", "FAMILY SECTION", 5000, 10, 10, "238,57",
    "94,20 168,19 168,8 223,8 222,16 305,18 305,10 358,8 358,37 338,40 339,58 345,94 314,94 282,95 94,92",
    "149,39 149,53 149,66 149,80 149,94 176,53 176,66 176,80 176,94 196,37 219,53 219,69 219,83 237,33 237,77 237,90 257,38 257,53 257,68 257,85 276,39 276,54 276,68 276,85 294,39 294,54 294,69 294,86 314,54 314,69 314,82 314,94 332,36"),
  preset("sunset", "SUNSET SECTION", 12000, 5, 5, "43,55",
    "8,20 91,20 91,92 1,92",
    "18,37 33,36 48,36 63,37 78,37 18,52 64,51 78,53 82,67 83,81"),
];

/* ------------------------------------------------------------------ */
/* Map placement helpers                                               */
/* An area's "placement" = pin (x, y) + outline (points) + tables.     */
/* It only makes sense on the map it was drawn on, so every map keeps  */
/* its own placement (see placementsRef in AddLayout).                 */
/* ------------------------------------------------------------------ */
const hasPlacement = (a) => a.x !== undefined || !!a.points?.length || !!a.tables?.length;

// keep everything about the area (name, price, guests, availability...) except where it is on the map
const clearPlacement = (area) => {
  const { x, y, points, tables, ...details } = area;
  return details;
};

// only the "where it is on the map" part of an area
const pickPlacement = ({ x, y, points, tables }) => ({ x, y, points, tables });

const HINTS = {
  select: "Click an area to select it. Scroll or use + / − to zoom, drag to move the map.",
  place: "Click on the map to place the pin for the selected area.",
  pin: "Click on the map where the new area should go. A box opens to set its name and price.",
  table: "Click on the map to add a table. It gets the same price as the area.",
  outline: "Click to add corners. Drag a corner to move it, double-click to remove it.",
};

const TOOLS = [
  ["select", "Select"],
  ["pin", "+ Pin New Area On Map"],
  ["table", "+ Add Table"],
  ["outline", "Draw Outline"],
];

const TOOL_ICONS = {
  select: "M5 3l14 8-6 2-3 6z",
  pin: "M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11zM12 7v6M9 10h6",
  table: "M4 8h16M6 8l-1 11M18 8l1 11M12 8v11",
  outline: "M5 7l9-3 5 9-6 7-8-4z",
  settings: "M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4",
  full: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
};

const ToolIcon = ({ name }) => (
  <svg className="vt-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={TOOL_ICONS[name]} />
  </svg>
);

/* ------------------------------------------------------------------ */
/* Camera (zoom + pan)                                                 */
/* fx, fy = point on the map (0-1); px, py = where to keep it in the   */
/* view in pixels (null = centre)                                      */
/* ------------------------------------------------------------------ */
const MAX_ZOOM = 6;
const FULL_VIEW = { zoom: 1, fx: 0.5, fy: 0.5, px: null, py: null };
const clampZoom = (z) => Math.min(MAX_ZOOM, Math.max(1, z));

// box around an area's outline and tables (or its pin if it has neither)
const areaBounds = (area) => {
  if (!area) return null;
  const all = [...(area.points || []), ...(area.tables || [])];
  if (!all.length && area.x !== undefined) all.push(area);
  if (!all.length) return null;
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  const l = Math.min(...xs);
  const r = Math.max(...xs);
  const t = Math.min(...ys);
  const b = Math.max(...ys);
  return { w: r - l, h: b - t, fx: (l + r) / 200, fy: (t + b) / 200 };
};

/* ================================================================== */
/* Add Party Area popup (glass dialog)                                 */
/* Opens when a pin is dropped on the map (hasPin) or from the         */
/* "Add Party Area" button. Rendered in <body> so nothing clips it.    */
/* ================================================================== */
function AddAreaModal({ defaultLabel, hasPin, themeClass, onClose, onSubmit }) {
  const [f, setF] = useState({ label: defaultLabel, code: "", price: "", priceType: "person" });
  const [err, setErr] = useState("");
  const firstRef = useRef(null);

  const set = (patch) => {
    setErr("");
    setF((v) => ({ ...v, ...patch }));
  };

  useEffect(() => {
    firstRef.current?.focus();
    firstRef.current?.select();

    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);

    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const submit = (e) => {
    e.preventDefault();

    if (!f.label.trim()) return setErr("Label is required.");
    if (f.price === "" || Number.isNaN(Number(f.price)) || Number(f.price) < 0) {
      return setErr("Enter a valid price (0 or more).");
    }

    onSubmit({ ...f, label: f.label.trim(), code: f.code.trim(), price: String(f.price) });
  };

  return createPortal(
    <div className={`${themeClass} vt-modal-root`}>
      <div className="vt-modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <form className="vt-modal" role="dialog" aria-modal="true" aria-labelledby="vt-modal-title" onSubmit={submit}>
          <header className="vt-modal-head">
            <div>
              <h3 id="vt-modal-title">Add Party Area</h3>
              <p>Name the area and set the price. Its tables use the same price.</p>
            </div>

            <button type="button" className="vt-modal-x" aria-label="Close" onClick={onClose}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </header>

          <div className="vt-modal-body">
            <div className="vt-mnote">
              {hasPin
                ? "Pin placed on the map. You can drag it afterwards."
                : "No pin yet. After adding, click the map to place it."}
            </div>

            <label className="vt-mf">
              <span>Label <b>*</b></span>
              <input ref={firstRef} className="vt-mi" value={f.label}
                onChange={(e) => set({ label: e.target.value })} placeholder="e.g. VIP Deck" />
            </label>

            <label className="vt-mf">
              <span>Code <em>(optional)</em></span>
              <input className="vt-mi" value={f.code}
                onChange={(e) => set({ code: e.target.value })} placeholder="e.g. VIP-1" />
            </label>

            <div className="vt-mf">
              <span>Price <b>*</b> <em>(same for every table in this area)</em></span>

              <div className="vt-price">
                <input className="vt-mi" type="number" min="0" inputMode="decimal" aria-label="Price"
                  value={f.price} onChange={(e) => set({ price: e.target.value })}
                  placeholder={f.priceType === "person" ? "Price per person" : "Fixed price"} />

                <div className="vt-mseg" role="radiogroup" aria-label="Price type">
                  {[["person", "Per Person"], ["fixed", "Fixed Price"]].map(([v, l]) => (
                    <button key={v} type="button" role="radio" aria-checked={f.priceType === v}
                      className={f.priceType === v ? "on" : ""} onClick={() => set({ priceType: v })}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>

              <small>
                {f.priceType === "person"
                  ? "The amount is multiplied by the number of guests."
                  : "One flat price for the whole booking, whatever the guest count."}
              </small>
            </div>

            {err && <div className="vt-merr" role="alert">{err}</div>}
          </div>

          <footer className="vt-modal-foot">
            <button type="button" className="vt-mbtn ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="vt-mbtn solid">Add Area</button>
          </footer>
        </form>
      </div>
    </div>,
    document.body
  );
}

/* ================================================================== */
/* Map panel                                                           */
/* ================================================================== */
function MapPanel({
  url, onChange, hasSaved, form, updateArea, onPinRequest,
  selectedAreaId, setSelectedAreaId, statusColor, legend,
}) {
  const [mode, setMode] = useState("select"); // select | pin | table | outline
  const [tableId, setTableId] = useState(null);
  const [show, setShow] = useState({ Labels: true, Prices: true, Availability: true, Radius: true, "Areas First": true });
  const [cam, setCam] = useState(FULL_VIEW);
  const [ratio, setRatio] = useState(465 / 330);
  const [failed, setFailed] = useState(false);
  const [settings, setSettings] = useState(false);
  const [full, setFull] = useState(false);
  const [draft, setDraft] = useState(url); // URL being typed; applied on Enter / leaving the field
  const [notice, setNotice] = useState("");

  const panelRef = useRef(null);
  const stageRef = useRef(null);
  const viewRef = useRef(null);
  const fileRef = useRef(null);
  const zoomRef = useRef(1);
  const panRef = useRef(null);
  const draggedRef = useRef(false);
  const lastAreaRef = useRef(selectedAreaId);

  const zoom = cam.zoom;
  const selected = form.areas.find((a) => a.id === selectedAreaId);
  const tables = selected?.tables || [];
  const table = tables.find((t) => t.id === tableId);

  useEffect(() => setDraft(url), [url]);

  /* ---------- change the map ---------- */
  const change = (next) => {
    if (!next || next === url) return;
    const hadPlacement = form.areas.some(hasPlacement);
    setFailed(false);
    setMode("select");
    setTableId(null);
    setCam({ ...FULL_VIEW });
    setNotice(
      hadPlacement && !hasSaved(next) && next !== MAP_URL
        ? "New map. Pins, outlines and tables are saved per map, so place them on this one. Your other map keeps its own."
        : ""
    );
    onChange(next);
  };

  const applyUrl = () => change(draft.trim());

  const chooseFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => change(reader.result);
    reader.readAsDataURL(file);
  };

  /* ---------- clicks on the map ---------- */
  const point = (e) => {
    const r = stageRef.current.getBoundingClientRect();
    const pct = (n) => Math.min(100, Math.max(0, n * 100));
    return { x: pct((e.clientX - r.left) / r.width), y: pct((e.clientY - r.top) / r.height) };
  };

  const setTable = (areaId, list, id, patch) =>
    updateArea(areaId, { tables: list.map((t) => (t.id === id ? { ...t, ...patch } : t)) });

  const onMapClick = (e) => {
    if (draggedRef.current) return; // that was a drag to pan, not a click
    const p = point(e);
    setNotice("");

    // new area: open the popup at this spot
    if (mode === "pin") {
      onPinRequest(p);
      setMode("select");
      return;
    }
    if (!selected) return;

    if (mode === "table") {
      // a table always uses the price of its area
      const t = {
        id: `table_${Date.now()}`,
        label: `T${tables.length + 1}`,
        price: selected.price ?? "",
        priceType: selected.priceType || "person",
        ...p,
      };
      updateArea(selected.id, { tables: [...tables, t] });
      setTableId(t.id);
    } else if (mode === "outline") {
      updateArea(selected.id, { points: [...(selected.points || []), p] });
    } else if (selected.x === undefined) {
      updateArea(selected.id, p); // place the pin of an area that has none yet
    }
  };

  // drag to move, click to select
  const handlers = (move, select) => ({
    onPointerDown: (e) => e.currentTarget.setPointerCapture(e.pointerId),
    onPointerMove: (e) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) move(point(e));
    },
    onClick: (e) => {
      e.stopPropagation();
      select?.();
    },
  });

  /* ---------- zoom ---------- */
  const zoomBy = (factor) => {
    const v = viewRef.current;
    const box = areaBounds(selected);
    const fx = box ? box.fx : (v.scrollLeft + v.clientWidth / 2) / v.scrollWidth;
    const fy = box ? box.fy : (v.scrollTop + v.clientHeight / 2) / v.scrollHeight;
    setCam((c) => ({ zoom: clampZoom(c.zoom * factor), fx, fy, px: null, py: null }));
  };
  const showAll = () => setCam({ ...FULL_VIEW });

  const focusArea = () => {
    const box = areaBounds(selected);
    if (!box) return;
    const fit = 90 / Math.max(box.w, box.h, 1);
    setCam({ zoom: Math.min(4, Math.max(1, fit)), fx: box.fx, fy: box.fy, px: null, py: null });
  };

  // another area chosen while zoomed in: move to it (full map stays full)
  useEffect(() => {
    if (lastAreaRef.current === selectedAreaId) return;
    lastAreaRef.current = selectedAreaId;
    setTableId(null);
    const box = areaBounds(selected);
    if (box) setCam((c) => (c.zoom > 1 ? { ...c, fx: box.fx, fy: box.fy, px: null, py: null } : c));
  }, [selectedAreaId]); // eslint-disable-line react-hooks/exhaustive-deps

  // apply the camera to the scroll position
  useLayoutEffect(() => {
    const v = viewRef.current;
    zoomRef.current = cam.zoom;
    v.scrollLeft = cam.fx * v.scrollWidth - (cam.px ?? v.clientWidth / 2);
    v.scrollTop = cam.fy * v.scrollHeight - (cam.py ?? v.clientHeight / 2);
  }, [cam, ratio]);

  /* ---------- full screen ---------- */
  const toggleFull = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else panelRef.current.requestFullscreen?.();
  };

  useEffect(() => {
    const onFs = () => {
      setFull(document.fullscreenElement === panelRef.current);
      requestAnimationFrame(() => setCam((c) => ({ ...c, px: null, py: null })));
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  /* ---------- mouse wheel zooms toward the cursor ---------- */
  useEffect(() => {
    const el = viewRef.current;
    const onWheel = (e) => {
      const stage = stageRef.current;
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      if (!stage || !delta) return;
      const current = zoomRef.current;
      const atLimit = delta > 0 ? current <= 1 : current >= MAX_ZOOM;
      if (atLimit && !e.ctrlKey) return; // let the page scroll
      e.preventDefault();
      const s = stage.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const next = clampZoom(current * Math.exp(-delta * 0.0015));
      zoomRef.current = next;
      setCam({
        zoom: next,
        fx: (e.clientX - s.left) / s.width,
        fy: (e.clientY - s.top) / s.height,
        px: e.clientX - r.left,
        py: e.clientY - r.top,
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  /* ---------- drag the map with the mouse to pan ---------- */
  const startPan = (e) => {
    draggedRef.current = false;
    if (e.pointerType !== "mouse" || e.button !== 0 || e.target.closest(".vt-mark, .vt-vertex")) return;
    const v = viewRef.current;
    panRef.current = { x: e.clientX, y: e.clientY, left: v.scrollLeft, top: v.scrollTop };
  };
  const movePan = (e) => {
    const start = panRef.current;
    if (!start) return;
    if (!(e.buttons & 1)) {
      panRef.current = null;
      return;
    }
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!draggedRef.current && Math.hypot(dx, dy) < 5) return;
    draggedRef.current = true;
    const v = viewRef.current;
    v.setPointerCapture(e.pointerId);
    v.scrollLeft = start.left - dx;
    v.scrollTop = start.top - dy;
  };
  const endPan = () => {
    panRef.current = null;
  };

  /* ---------- render ---------- */
  const button = (text, label, onClick) => (
    <button className="vt-pill sm ol" type="button" aria-label={label} onClick={onClick}>{text}</button>
  );

  const hint = mode === "select" && selected && selected.x === undefined ? HINTS.place : HINTS[mode];

  return (
    <section ref={panelRef} className="vt-glass vt-pad vt-flat vt-map-panel" style={{ "--ratio": ratio }}>
      <div className="vt-map-row">
        <div className="vt-toolbar">
          {TOOLS.map(([k, l]) => (
            <button key={k} type="button" className={`vt-pill sm ${mode === k ? "on" : "ol"}`}
              disabled={(k === "table" || k === "outline") && !selected} onClick={() => setMode(k)}>
              <ToolIcon name={k} /> {l}
            </button>
          ))}
        </div>
        <button type="button" className={`vt-pill sm vt-push ${settings ? "on" : "ol"}`}
          aria-expanded={settings} onClick={() => setSettings((v) => !v)}>
          <ToolIcon name="settings" /> Map Settings
        </button>
        <button type="button" className="vt-pill sm ol" onClick={toggleFull}>
          <ToolIcon name="full" /> {full ? "Exit Full Screen" : "Full Screen"}
        </button>
      </div>

      <input ref={fileRef} type="file" accept="image/*" hidden onChange={chooseFile} />
      {settings && (
        <div className="vt-settings">
          <div className="vt-map-row">
            {Object.keys(show).map((k) => (
              <label key={k} className="vt-check">
                <input type="checkbox" checked={show[k]} onChange={() => setShow((v) => ({ ...v, [k]: !v[k] }))} /> {k}
              </label>
            ))}
          </div>
          <span className="vt-dd-label">Floor layout image</span>
          <div className="vt-map-row">
            {button("Choose Layout Image", "Choose layout image", () => fileRef.current.click())}
            <input
              className="vt-input"
              style={{ flex: 1, minWidth: 160, width: "auto" }}
              aria-label="Layout image URL"
              placeholder="Paste the map image URL, then press Enter"
              value={draft.startsWith("data:") ? "Uploaded image" : draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={applyUrl}
              onKeyDown={(e) => e.key === "Enter" && applyUrl()}
            />
            {url && <img src={url} alt="" width="44" height="44" style={{ objectFit: "cover", borderRadius: 8 }} />}
          </div>
        </div>
      )}

      <p className="vt-hint">{notice || hint}</p>

      <div className="vt-view-wrap">
        <div ref={viewRef} className="vt-view" style={{ aspectRatio: ratio }}
          onPointerDown={startPan} onPointerMove={movePan} onPointerUp={endPan} onPointerCancel={endPan}>
          {url && !failed ? (
            <div ref={stageRef} className="vt-stage" onClick={onMapClick}
              style={{ width: `${zoom * 100}%`, cursor: mode !== "select" ? "crosshair" : zoom > 1 ? "grab" : "default" }}>
              <img key={url} src={url} alt="Venue floor plan" draggable="false"
                onLoad={(e) => {
                  setRatio(e.target.naturalWidth / e.target.naturalHeight);
                  setCam((c) => ({ ...c })); // position again once the image has its size
                }}
                onError={() => setFailed(true)} />
              <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                {selected?.points?.length > 1 && <polygon points={selected.points.map((p) => `${p.x},${p.y}`).join(" ")} />}
              </svg>

              {form.areas.map((a) => {
                const color = show.Availability ? statusColor(a.availability) : "#fff";
                const price = show.Prices && a.price ? ` · ₹${a.price}` : "";
                const on = a.id === selectedAreaId;
                return (
                  <Fragment key={a.id}>
                    {on && (a.tables || []).map((t, i) => (
                      <button key={t.id} type="button"
                        className={`vt-mark dot${t.id === tableId ? " sel" : ""}`}
                        style={{ left: `${t.x}%`, top: `${t.y}%` }}
                        data-tip={`${t.label || `Table ${i + 1}`} · ${a.label}${price}`}
                        aria-label={t.label || `Table ${i + 1}`}
                        {...handlers((p) => setTable(a.id, a.tables, t.id, p), () => {
                          setSelectedAreaId(a.id);
                          setTableId(t.id);
                        })}>
                        {show.Labels && t.label}
                      </button>
                    ))}
                    {a.x !== undefined && (
                      <button type="button"
                        className={`vt-mark area${show["Areas First"] ? " top" : ""}${on ? " sel" : ""}${on && show.Radius ? " ring" : ""}`}
                        style={{ left: `${a.x}%`, top: `${a.y}%`, "--c": color }}
                        data-tip={`${a.label}${price}`} aria-label={a.label}
                        {...handlers((p) => updateArea(a.id, p), () => {
                          setSelectedAreaId(a.id);
                          setTableId(null);
                        })}>
                        {on && show.Labels && <span className="vt-pin-name">{a.label}</span>}
                      </button>
                    )}
                  </Fragment>
                );
              })}

              {mode === "outline" && selected?.points?.map((p, i) => (
                <i key={i} className="vt-vertex" title="Drag to move, double-click to remove"
                  style={{ left: `${p.x}%`, top: `${p.y}%` }}
                  onDoubleClick={() => updateArea(selected.id, { points: selected.points.filter((_, j) => j !== i) })}
                  {...handlers((next) => updateArea(selected.id, { points: selected.points.map((old, j) => (j === i ? next : old)) }))} />
              ))}
            </div>
          ) : (
            <p className="vt-none">{failed ? "Image could not be loaded. Check the URL in Map Settings." : "Add a map image in Map Settings."}</p>
          )}
        </div>
      </div>

      {/* legend + zoom buttons: below the map, never on top of it */}
      <div className="vt-map-foot">
        <div className="vt-legend">
          {legend.map((a) => (
            <span key={a.v}><i style={{ "--c": statusColor(a.v) }} /> {a.l}</span>
          ))}
        </div>
        <div className="vt-zoom">
          {button("−", "Zoom out", () => zoomBy(1 / 1.25))}
          <span>{Math.round(zoom * 100)}%</span>
          {button("+", "Zoom in", () => zoomBy(1.25))}
          {button("Zoom To Area", "Zoom to selected area", focusArea)}
          {button("Full Map", "Show full map", showAll)}
        </div>
      </div>

      {table && (
        <div className="vt-map-row" style={{ marginTop: 12 }}>
          <span className="vt-muted vt-sm">
            Table in {selected.label}{selected.price ? ` · ₹${selected.price}` : ""}
          </span>
          <input className="vt-input" style={{ width: 140 }} aria-label="Table label" value={table.label}
            onChange={(e) => setTable(selected.id, tables, table.id, { label: e.target.value })} />
          {button("Delete Table", "Delete table", () => updateArea(selected.id, { tables: tables.filter((t) => t.id !== table.id) }))}
        </div>
      )}
    </section>
  );
}

/* ================================================================== */
/* Layout editor page                                                  */
/* ================================================================== */
export default function AddLayout({
  AVAILABILITY, Icon, addSlot, deleteSlot, error, form, isEditing, removeArea,
  saveLayout, selectedArea, selectedAreaId, setField, setSelectedAreaId,
  setView, statusColor, updateArea, updateSlot,
}) {
  const mapUrl = form.imageUrl ?? MAP_URL;

  const editorRef = useRef(null);
  const [addOpen, setAddOpen] = useState(false);
  const [pending, setPending] = useState(null); // pin position chosen on the map, if any
  const [themeClass, setThemeClass] = useState("vt-page");

  /* Every map remembers its own pins, outlines and tables:
     { [mapUrl]: { [areaId]: { x, y, points, tables } } }
     Kept here (not in the form) so nothing extra is sent to the backend. */
  const placementsRef = useRef({});

  useEffect(() => {
    if (form.timezone !== TIMEZONE) setField("timezone", TIMEZONE);
  }, [form.timezone, setField]);

  // A brand new layout on the default map: fill the four preset sections
  useEffect(() => {
    const blank = form.areas.every((a) => a.x === undefined && /^Area \d+$/.test(a.label));
    if (!blank || !form.areas.length || mapUrl !== MAP_URL) return;
    setField("areas", PRESET_AREAS);
    setSelectedAreaId(PRESET_AREAS[0].id);
  }, [form.areas, mapUrl, setField, setSelectedAreaId]);

  const hasSaved = (url) => !!placementsRef.current[url];

  /* Changing the map:
     1. save what is placed on the current map,
     2. load what was placed on the new map before (if anything),
     3. otherwise start clean (the default map brings its presets back). */
  const changeMap = (next) => {
    if (!next || next === mapUrl) return;

    placementsRef.current[mapUrl] = Object.fromEntries(
      form.areas.filter(hasPlacement).map((a) => [a.id, pickPlacement(a)])
    );

    setField("imageUrl", next);

    const saved = placementsRef.current[next];
    if (saved) {
      setField(
        "areas",
        form.areas.map((a) => {
          const base = clearPlacement(a);
          return saved[a.id] ? { ...base, ...saved[a.id] } : base;
        })
      );
      return;
    }

    if (next === MAP_URL && form.areas.every((a) => !hasPlacement(a))) {
      setField("areas", PRESET_AREAS);
      setSelectedAreaId(PRESET_AREAS[0].id);
    } else {
      setField("areas", form.areas.map(clearPlacement));
    }
  };

  /* ---------- Add Party Area popup ---------- */
  // pos = { x, y } when opened by clicking the map, or nothing from the button
  const openAdd = (pos) => {
    setThemeClass(editorRef.current?.closest(".vt-page")?.className || "vt-page");
    setPending(pos && typeof pos.x === "number" ? pos : null);
    setAddOpen(true);
  };

  const closeAdd = () => {
    setAddOpen(false);
    setPending(null);
  };

  const createArea = ({ label, code, price, priceType }) => {
    const area = {
      id: `area_${Date.now()}`,
      label,
      code,
      price,
      priceType,
      availability: "available",
      onlineSoldOut: false,
      offlineSoldOut: false,
      minGuests: 1,
      maxGuests: 10,
      ...(pending || {}), // x, y from the map click
    };
    setField("areas", [...form.areas, area]);
    setSelectedAreaId(area.id);
    closeAdd();
  };

  /* ---------- Area Details ---------- */
  const input = (label, value, onChange, props) => (
    <div>
      <span className="vt-dd-label">{label}</span>
      <input className="vt-input" value={value} onChange={(e) => onChange(e.target.value)} {...props} />
    </div>
  );

  // changing the price (or price type) of an area also updates all of its tables
  const patch = (p) => {
    const next = { ...p };
    if (("price" in p || "priceType" in p) && selectedArea.tables?.length) {
      next.tables = selectedArea.tables.map((t) => ({
        ...t,
        ..."price" in p ? { price: p.price } : {},
        ..."priceType" in p ? { priceType: p.priceType } : {},
      }));
    }
    updateArea(selectedArea.id, next);
  };

  return (
    <div className="vt-editor" ref={editorRef}>
      {/* ---------- top bar ---------- */}
      <section className="vt-glass vt-pad vt-flat" style={{ "--d": ".1s" }}>
        <div className="vt-bar">
          <div className="vt-bar-left">
            <button className="vt-pill sm ol" type="button" onClick={() => setView("layouts")}>
              <Icon name="left" size={14} sw={2} /> Back To Layouts
            </button>
            <h3>{isEditing ? "Edit Layout" : "New Layout"}</h3>
          </div>
          <button className="vt-cta sm" type="button" style={{ gridColumn: -2 }} onClick={saveLayout}>
            {isEditing ? "Update" : "Save"} <Icon name="check" size={15} sw={2.4} />
          </button>
        </div>
        {error && <div className="vt-error">{error}</div>}
      </section>

      {/* ---------- layout & schedule ---------- */}
      <section className="vt-glass vt-pad vt-raise vt-flat">
        <div className="vt-g-title"><h3>Layout &amp; Schedule</h3></div>
        <div className="vt-grid4">
          {input("View key (slug, unique per club)", form.viewKey, (v) => setField("viewKey", v), { placeholder: "e.g. main-floor" })}
          {input("Title", form.title, (v) => setField("title", v), { placeholder: "e.g. Main Floor" })}
          {input("Timezone (IANA)", TIMEZONE, () => {}, { readOnly: true })}
          {input("Sort order", form.sort, (v) => setField("sort", v), { type: "number" })}
        </div>
      </section>

      {/* ---------- time slots ---------- */}
      <section className="vt-glass vt-pad vt-flat">
        <div className="vt-g-title">
          <h3>Time Slots</h3>
          <button className="vt-pill sm ol" type="button" onClick={addSlot}>
            <Icon name="plus" size={14} sw={2.2} /> Add Slot
          </button>
        </div>
        <div className="vt-tbl">
          <table className="vt-slot-table">
            <thead>
              <tr><th>Key</th><th>Label</th><th>Start (HH:mm)</th><th>End (HH:mm)</th><th /></tr>
            </thead>
            <tbody>
              {form.slots.map((slot) => (
                <tr key={slot.uid}>
                  {["key", "label", "start", "end"].map((field) => (
                    <td key={field}>
                      <input className="vt-input sm" aria-label={field} value={slot[field]}
                        onChange={(e) => updateSlot(slot.uid, field, e.target.value)} />
                    </td>
                  ))}
                  <td>
                    <button className="vt-btn-o danger" type="button" onClick={() => deleteSlot(slot.uid)}>Delete</button>
                  </td>
                </tr>
              ))}
              {form.slots.length === 0 && (
                <tr><td colSpan={5} className="vt-none">No slots yet. Click Add Slot.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ---------- areas + map + area details ---------- */}
      <div className="vt-workspace vt-with-map vt-three">
        <section className="vt-glass vt-pad vt-flat vt-side vt-list">
          <div className="vt-g-title">
            <h3>Areas</h3>
            <span className="vt-count">{form.areas.length}</span>
          </div>
          <div className="vt-areas">
            <button className="vt-add" type="button" onClick={() => openAdd()}>
              <Icon name="plus" size={16} sw={2.2} /> Add Party Area
            </button>
            {form.areas.map((area) => (
              <div
                key={area.id}
                role="button"
                tabIndex={0}
                className={`vt-area${area.id === selectedAreaId ? " on" : ""}`}
                style={{ "--c": statusColor(area.availability) }}
                onClick={() => setSelectedAreaId(area.id)}
                onKeyDown={(e) => e.key === "Enter" && setSelectedAreaId(area.id)}
              >
                <span className="vt-area-dot" />
                <div className="vt-area-txt">
                  <b>{area.label || "Untitled"}</b>
                  <small>
                    INR {area.price} {area.priceType === "fixed" ? "fixed" : "/ pax"} · {area.minGuests}-{area.maxGuests} guests
                  </small>
                  <span className="vt-status"><i />Auto</span>
                </div>
                <button className="vt-x" type="button" aria-label="Remove area"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeArea(area.id);
                  }}>
                  <Icon name="x" size={14} sw={2.2} />
                </button>
              </div>
            ))}
          </div>
        </section>

        <MapPanel
          url={mapUrl}
          onChange={changeMap}
          hasSaved={hasSaved}
          form={form}
          updateArea={updateArea}
          onPinRequest={openAdd}
          selectedAreaId={selectedAreaId}
          setSelectedAreaId={setSelectedAreaId}
          statusColor={statusColor}
          legend={AVAILABILITY}
        />

        <section className="vt-glass vt-pad vt-flat vt-side">
          <div className="vt-g-title"><h3>Area Details</h3></div>
          <div className="vt-info">
            Guest checkout: if this zone has nested tables, pass the table document _id as areaId. If
            the zone has no tables, pass the zone document _id.
          </div>
          {selectedArea ? (
            <div className="vt-details">
              {input("Label *", selectedArea.label, (v) => patch({ label: v }))}
              {input("Code (optional)", selectedArea.code, (v) => patch({ code: v }))}

              <div>
                <span className="vt-dd-label">
                  Price {selectedArea.tables?.length ? "(applies to all tables)" : ""}
                </span>
                <input className="vt-input" type="number" min="0" value={selectedArea.price ?? ""}
                  onChange={(e) => patch({ price: e.target.value })} />
                <div className="vt-segment" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))", marginTop: 8 }}>
                  {[["person", "Per Person"], ["fixed", "Fixed Price"]].map(([v, l]) => (
                    <button key={v} type="button"
                      className={`vt-pill sm${(selectedArea.priceType || "person") === v ? " on" : " ol"}`}
                      onClick={() => patch({ priceType: v })}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="vt-dd-label">Manual availability</span>
                <div className="vt-segment">
                  {AVAILABILITY.map((a) => (
                    <button key={a.v} type="button"
                      className={`vt-pill sm${selectedArea.availability === a.v ? " on" : " ol"}`}
                      onClick={() => patch({ availability: a.v })}>
                      {a.l}
                    </button>
                  ))}
                </div>
              </div>
              {[
                ["onlineSoldOut", "Online Sold Out", "Guests cannot book this table online. Staff POS can still sell it."],
                ["offlineSoldOut", "Offline Sold Out", "Hide this table from staff POS sales."],
              ].map(([key, title, help]) => (
                <div className="vt-toggle" key={key}>
                  <div><b>{title}</b><small>{help}</small></div>
                  <label className="vt-switch">
                    <input type="checkbox" aria-label={title} checked={selectedArea[key]}
                      onChange={(e) => patch({ [key]: e.target.checked })} />
                    <span />
                  </label>
                </div>
              ))}
            </div>
          ) : (
            <p className="vt-none">Select an area to edit its details.</p>
          )}
        </section>
      </div>

      {addOpen && (
        <AddAreaModal
          defaultLabel={`Area ${form.areas.length + 1}`}
          hasPin={!!pending}
          themeClass={themeClass}
          onClose={closeAdd}
          onSubmit={createArea}
        />
      )}
    </div>
  );
}