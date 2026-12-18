import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./AddLayout.css";

const TIMEZONE = "Asia/Kolkata";

// MAP IMAGE: change this link to change the default map
const MAP_URL =
  "https://res.cloudinary.com/dpki3q2cc/image/upload/v1794935452/ms2ejlwkb2lftmctssiw.jpg";

// Extra availability status added next to Available / Sold / Unavailable.
// The parent only sends its own list, so VIP is added here (and its colour).
const VIP_STATUS = { v: "vip", l: "VIP" };
const VIP_COLOR = "#a855f7";

// Gender category choices for "Gender Category For All Tables In This Section".
// Change the values here if your backend expects different ones.
const GENDER_OPTIONS = [
  ["", "Any"],
  ["male", "Male Only"],
  ["female", "Female Only"],
  ["couple", "Couples Only"],
  ["mixed", "Mixed"],
];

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

// A table. Empty price / currency / party size / gender = "inherit from the area".
const newTable = (id, label, extra = {}) => ({
  id, label, code: "", availability: "available", onlineSoldOut: false, offlineSoldOut: false,
  price: "", priceType: "", currency: "", priceLabel: "", slots: 1, minGuests: "", maxGuests: "",
  genderCategory: "", description: "", mealSummary: "", ...extra,
});

const preset = (id, label, price, minGuests, maxGuests, pin, outline, tables) => ({
  id, label, price, priceType: "person", minGuests, maxGuests, code: "", availability: "available",
  onlineSoldOut: false, offlineSoldOut: false,
  currency: "INR", priceLabel: "", poolSlots: 1, genderCategory: "",
  panoramaUrl: "", description: "", mealSummary: "",
  ...pts(pin)[0], points: pts(outline),
  tables: pts(tables).map((p, i) => newTable(`${id}_t${i + 1}`, "", p)),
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

// a table that has been put on the map (tables made with "Add Tables" start without a position)
const isPlaced = (t) => typeof t.x === "number" && typeof t.y === "number";

// the price a table really uses: its own, or the area's when it has none
const tablePrice = (t, a) => (t?.price !== undefined && t.price !== null && t.price !== "" ? t.price : a?.price ?? "");

const SOLD_OUT_TOGGLES = [
  ["onlineSoldOut", "Online Sold Out", "Guests cannot book this table online. Staff POS can still sell it."],
  ["offlineSoldOut", "Offline Sold Out", "Staff POS cannot sell this table. Guests can still book it online."],
];

const HINTS = {
  select: "Click a pin or an area card. Ctrl + scroll to zoom.",
  place: "Click on the map to place the pin for the selected area.",
  pin: "Click on the map where the new area should go. A box opens to set its name and price.",
  table: "Click on the map to add a table. It inherits the price of the area unless you set its own.",
  outline: "Click to add corners. Drag a corner to move it, double-click to remove it.",
  placeTable: "Click on the map to place the selected table.",
};

const TOOLS = [
  ["select", "Select"],
  ["pin", "Pin area"],
  ["table", "Add table"],
  ["outline", "Draw outline"],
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
/* Table label generator for "Add Tables"                              */
/* "1" -> 1, 2, 3   "A1" -> A1, A2, A3   "A" -> A, B, C   "VIP" -> VIP1, VIP2 */
/* ------------------------------------------------------------------ */
const makeLabels = (start, count) => {
  const text = (start || "").trim() || "1";
  const num = text.match(/^(.*?)(\d+)$/);
  if (num) {
    const [, prefix, digits] = num;
    const first = Number(digits);
    return Array.from({ length: count }, (_, i) => `${prefix}${String(first + i).padStart(digits.length, "0")}`);
  }
  if (/^[A-Za-z]$/.test(text)) {
    const base = text.charCodeAt(0);
    const upper = text === text.toUpperCase();
    return Array.from({ length: count }, (_, i) => {
      const code = base + i;
      const wrapped = upper ? (code - 65) % 26 + 65 : (code - 97) % 26 + 97;
      return String.fromCharCode(wrapped);
    });
  }
  return Array.from({ length: count }, (_, i) => `${text}${i + 1}`);
};

/* ------------------------------------------------------------------ */
/* Camera (zoom + pan)                                                 */
/* fx, fy = point on the map (0-1); px, py = where to keep it in the   */
/* view in pixels (null = centre)                                      */
/* ------------------------------------------------------------------ */
const MAX_ZOOM = 6;
const FULL_VIEW = { zoom: 1, fx: 0.5, fy: 0.5, px: null, py: null };
const clampZoom = (z) => Math.min(MAX_ZOOM, Math.max(1, z));
const clampPct = (n) => Math.min(100, Math.max(0, n));

// box around an area's outline and tables (or its pin if it has neither)
const areaBounds = (area) => {
  if (!area) return null;
  const all = [...(area.points || []), ...(area.tables || []).filter(isPlaced)];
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
        <form className="vt-area-modal" role="dialog" aria-modal="true" aria-labelledby="vt-modal-title" onSubmit={submit}>
          <header className="vt-modal-head">
            <div>
              <h3 id="vt-modal-title">Add Party Area</h3>
              <p>Name the area and set the price. Its tables inherit this price unless you set their own.</p>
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
              <span>Price <b>*</b> <em>(tables inherit it)</em></span>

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
/* The tool (mode), the selected table and the "place this table"      */
/* choice live in AddLayout, so the Area Details panel can drive them. */
/* ================================================================== */
function MapPanel({
  url, onChange, hasSaved, form, updateArea, onPinRequest,
  selectedAreaId, setSelectedAreaId, statusColor, legend,
  mode, setMode, tableId, setTableId, placeId, setPlaceId, apiRef,
}) {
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
  const wrapRef = useRef(null);
  const popRef = useRef(null);
  const [popId, setPopId] = useState(null); // table whose small edit box is open
  const [popPos, setPopPos] = useState(null);

  const zoom = cam.zoom;
  const selected = form.areas.find((a) => a.id === selectedAreaId);
  const tables = selected?.tables || [];
  const popTable = tables.find((t) => t.id === popId && isPlaced(t));
  const popIndex = tables.indexOf(popTable);

  useEffect(() => setDraft(url), [url]);

  /* ---------- change the map ---------- */
  const change = (next) => {
    if (!next || next === url) return;
    const hadPlacement = form.areas.some(hasPlacement);
    setFailed(false);
    setMode("select");
    setTableId(null);
    setPlaceId(null);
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
    const pct = (n) => clampPct(n * 100);
    return { x: pct((e.clientX - r.left) / r.width), y: pct((e.clientY - r.top) / r.height) };
  };

  const setTable = (areaId, list, id, patch) =>
    updateArea(areaId, { tables: list.map((t) => (t.id === id ? { ...t, ...patch } : t)) });

  const onMapClick = (e) => {
    if (draggedRef.current) return; // that was a drag to pan, not a click
    const p = point(e);
    setNotice("");
    setPopId(null);

    // new area: open the popup at this spot
    if (mode === "pin") {
      onPinRequest(p);
      setMode("select");
      return;
    }
    if (!selected) return;

    // a table made with "Add Tables" that still has no spot on the map
    if (placeId) {
      setTable(selected.id, tables, placeId, p);
      setTableId(placeId);
      setPlaceId(null);
      return;
    }

    if (mode === "table") {
      // a table always uses the price of its area
      const t = newTable(`table_${Date.now()}`, `T${tables.length + 1}`, p);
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

  // zoom in on an area so its outline and tables fill the view (full map if it is not placed yet)
  const focusArea = (area = selected) => {
    const box = areaBounds(area);
    if (!box) {
      setCam({ ...FULL_VIEW });
      return;
    }
    const size = Math.max(box.w, box.h);
    const next = size < 2 ? 2.5 : Math.min(4, Math.max(1, 90 / size));
    setCam({ zoom: next, fx: box.fx, fy: box.fy, px: null, py: null });
  };

  // centre on one table (used when its row is opened in Area Details)
  const focusTable = (t) => {
    if (!t || !isPlaced(t)) return;
    setCam((c) => ({ zoom: Math.max(c.zoom, 3), fx: t.x / 100, fy: t.y / 100, px: null, py: null }));
  };

  // another area chosen, or a new one added: zoom in so its tables can be checked
  useEffect(() => {
    const previous = lastAreaRef.current;
    if (previous === selectedAreaId) return;
    lastAreaRef.current = selectedAreaId;
    setPopId(null);
    setTableId(null);
    setPlaceId(null);
    // the areas were just filled with the presets: keep showing the full map
    if (previous && selectedAreaId && !form.areas.some((area) => area.id === previous)) return;
    focusArea(selected);
  }, [selectedAreaId]); // eslint-disable-line react-hooks/exhaustive-deps

  // apply the camera to the scroll position
  useLayoutEffect(() => {
    const v = viewRef.current;
    zoomRef.current = cam.zoom;
    v.scrollLeft = cam.fx * v.scrollWidth - (cam.px ?? v.clientWidth / 2);
    v.scrollTop = cam.fy * v.scrollHeight - (cam.py ?? v.clientHeight / 2);
  }, [cam, ratio]);

  /* ---------- small edit box next to the clicked table ---------- */
  useLayoutEffect(() => {
    if (!popTable) return undefined;
    const view = viewRef.current;

    const place = () => {
      const wrap = wrapRef.current;
      const box = popRef.current;
      const dot = stageRef.current?.querySelector(`[data-dot="${popTable.id}"]`);
      if (!wrap || !box || !dot) return;
      const w = wrap.getBoundingClientRect();
      const v = view.getBoundingClientRect();
      const d = dot.getBoundingClientRect();
      const cx = d.left + d.width / 2;
      const cy = d.top + d.height / 2;
      const hidden = cx < v.left || cx > v.right || cy < v.top || cy > v.bottom; // table panned out of sight

      let left = d.right - w.left + 12;
      if (left + box.offsetWidth > w.width - 8) left = d.left - w.left - box.offsetWidth - 12;
      left = Math.max(8, Math.min(left, w.width - box.offsetWidth - 8));
      const top = Math.max(8, Math.min(cy - w.top - box.offsetHeight / 2, w.height - box.offsetHeight - 8));
      setPopPos({ left, top, visibility: hidden ? "hidden" : "visible" });
    };

    place();
    const resize = new ResizeObserver(place);
    resize.observe(view);
    view.addEventListener("scroll", place);
    return () => {
      resize.disconnect();
      view.removeEventListener("scroll", place);
    };
  }, [popId, popTable?.x, popTable?.y, cam, ratio, full]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!popId) return undefined;
    const onKey = (e) => e.key === "Escape" && setPopId(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [popId]);

  const editPop = (patch) => setTable(selected.id, tables, popTable.id, patch);
  const count = (v) => (v === "" ? "" : Math.max(0, Number(v)));

  /* ---------- full screen ---------- */
  const toggleFull = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else panelRef.current.requestFullscreen?.();
  };

  // the "Expand Map" button in Area Details uses this
  useEffect(() => {
    if (apiRef) apiRef.current = { toggleFull, focusArea: () => focusArea(), focusTable };
  });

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
      // a plain wheel must keep scrolling the page (or panning a zoomed map)
      const fullScreen = document.fullscreenElement === panelRef.current;
      if (!e.ctrlKey && !e.metaKey && !fullScreen) return;
      const current = zoomRef.current;
      const atLimit = delta > 0 ? current <= 1 : current >= MAX_ZOOM;
      if (atLimit && fullScreen && !e.ctrlKey && !e.metaKey) return;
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

  const hint = placeId
    ? HINTS.placeTable
    : mode === "select" && selected && selected.x === undefined
      ? HINTS.place
      : HINTS[mode];

  return (
    <section ref={panelRef} className="vt-glass vt-pad vt-flat vt-map-panel" style={{ "--ratio": ratio }}>
      <div className="vt-map-head">
        <div className="vt-toolbar">
          {TOOLS.map(([k, l]) => (
            <button key={k} type="button" className={`vt-pill sm ${mode === k && !placeId ? "on" : "ol"}`}
              aria-pressed={mode === k && !placeId}
              disabled={(k === "table" || k === "outline") && !selected}
              onClick={() => {
                setPlaceId(null);
                setMode(k);
              }}>
              <ToolIcon name={k} /> {l}
            </button>
          ))}
        </div>
        <p className="vt-hint">{notice || hint}</p>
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

      <div ref={wrapRef} className="vt-view-wrap">
        {/* not scrollable at 100%, so a rounding pixel can never swallow the page scroll */}
        <div ref={viewRef} className="vt-view" style={{ aspectRatio: ratio, overflow: zoom > 1 ? "auto" : "hidden" }}
          onPointerDown={startPan} onPointerMove={movePan} onPointerUp={endPan} onPointerCancel={endPan}>
          {url && !failed ? (
            <div ref={stageRef} className="vt-stage" onClick={onMapClick}
              style={{
                width: `${zoom * 100}%`,
                cursor: mode !== "select" || placeId ? "crosshair" : zoom > 1 ? "grab" : "default",
              }}>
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
                    {on && (a.tables || []).map((t, i) => {
                      if (!isPlaced(t)) return null;
                      const picked = t.id === tableId || t.id === placeId;
                      const tp = tablePrice(t, a);
                      const name = t.label || `Table ${i + 1}`;
                      return (
                        <button key={t.id} type="button"
                          className={`vt-mark dot${picked ? " sel" : ""}${(t.availability || a.availability) === VIP_STATUS.v ? " vip" : ""}`}
                          style={{
                            left: `${t.x}%`, top: `${t.y}%`,
                            "--c": show.Availability ? statusColor(t.availability || a.availability) : "#fff",
                          }}
                          data-dot={t.id}
                          data-tip={`${name} · ${a.label}${show.Prices && tp ? ` · ₹${tp}` : ""}`}
                          aria-label={name}
                          {...handlers((p) => setTable(a.id, a.tables, t.id, p), () => {
                            setSelectedAreaId(a.id);
                            setTableId(t.id);
                            setPopId(t.id);
                            setPopPos(null);
                          })}>
                          {picked && show.Labels && t.label && <span className="vt-pin-name">{t.label}</span>}
                        </button>
                      );
                    })}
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

        {popTable && (
          <div ref={popRef} className="vt-tpop" role="dialog" aria-label="Edit table"
            style={popPos || { left: 0, top: 0, visibility: "hidden" }}
            onKeyDown={(e) => e.key === "Enter" && e.target.tagName === "INPUT" && setPopId(null)}>
            <div className="vt-tpop-head">
              <b>{popTable.label || `Table ${popIndex + 1}`}</b>
              <button type="button" className="vt-x" aria-label="Close" onClick={() => setPopId(null)}>✕</button>
            </div>

            <label>
              <span>Table name</span>
              <input className="vt-input" value={popTable.label} placeholder={`Table ${popIndex + 1}`}
                onChange={(e) => editPop({ label: e.target.value })} />
            </label>
            <div>
              <span className="vt-tpop-lbl">Status</span>
              <div className="vt-tpop-status" role="radiogroup" aria-label="Table status">
                {legend.map((o) => {
                  const current = popTable.availability || selected.availability || "available";
                  return (
                    <button key={o.v} type="button" role="radio" aria-checked={current === o.v}
                      className={`vt-tpop-st${current === o.v ? " on" : ""}`}
                      style={{ "--c": statusColor(o.v) }}
                      onClick={() => editPop({ availability: o.v })}>
                      <i />{o.l}
                    </button>
                  );
                })}
              </div>
            </div>
            <label>
              <span>Table price ({popTable.currency || selected.currency || "INR"}, {(popTable.priceType || selected.priceType) === "fixed" ? "fixed" : "per person"})</span>
              <input className="vt-input" type="number" min="0" value={popTable.price ?? ""}
                placeholder={`${selected.price ?? ""} (from area)`}
                onChange={(e) => editPop({ price: e.target.value })} />
            </label>
            <div className="vt-row2">
              <label>
                <span>Min pax</span>
                <input className="vt-input" type="number" min="0" value={popTable.minGuests ?? ""}
                  placeholder={selected.minGuests ?? ""} onChange={(e) => editPop({ minGuests: count(e.target.value) })} />
              </label>
              <label>
                <span>Max pax</span>
                <input className="vt-input" type="number" min="0" value={popTable.maxGuests ?? ""}
                  placeholder={selected.maxGuests ?? ""} onChange={(e) => editPop({ maxGuests: count(e.target.value) })} />
              </label>
            </div>
            {Number(popTable.minGuests || selected.minGuests) > Number(popTable.maxGuests || selected.maxGuests) && (
              <small className="vt-tpop-err" role="alert">Min pax is more than max pax.</small>
            )}

            <div className="vt-tpop-foot">
              <button type="button" className="vt-pill sm ol vt-danger-pill"
                onClick={() => {
                  updateArea(selected.id, { tables: tables.filter((t) => t.id !== popTable.id) });
                  setTableId(null);
                  setPopId(null);
                }}>
                Delete
              </button>
              <button type="button" className="vt-pill sm on" onClick={() => setPopId(null)}>Done</button>
            </div>
          </div>
        )}
      </div>

      {/* legend + map buttons: below the map, never on top of it */}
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
          {button("Zoom to area", "Zoom to selected area", () => focusArea())}
          {button("Full map", "Show full map", showAll)}
          {button(<><ToolIcon name="settings" /> Settings</>, "Map settings", () => setSettings((v) => !v))}
          {button(<><ToolIcon name="full" /> {full ? "Exit" : "Full screen"}</>, "Toggle full screen", toggleFull)}
        </div>
      </div>

    </section>
  );
}

/* ================================================================== */
/* Layout editor page                                                  */
/* ================================================================== */
export default function AddLayout({
  AVAILABILITY, Icon, addSlot, deleteSlot, error, form, isEditing, removeArea,
  saveDraft, saveLayout, selectedArea, selectedAreaId, setField, setSelectedAreaId,
  setView, statusColor, updateArea, updateSlot,
}) {
  const mapUrl = form.imageUrl ?? MAP_URL;

  // Available / Sold / Unavailable (from the parent) + VIP
  const availability = AVAILABILITY.some((o) => o.v === VIP_STATUS.v) ? AVAILABILITY : [...AVAILABILITY, VIP_STATUS];
  const colorOf = (v) => (v === VIP_STATUS.v ? VIP_COLOR : statusColor(v));

  const editorRef = useRef(null);
  const mapApiRef = useRef({}); // lets Area Details ask the map to go full screen
  const [addOpen, setAddOpen] = useState(false);
  const [pending, setPending] = useState(null); // pin position chosen on the map, if any
  const [themeClass, setThemeClass] = useState("vt-page");

  // map tool + table choice (shared by the map and the Area Details panel)
  const [mode, setMode] = useState("select"); // select | pin | table | outline
  const [tableId, setTableId] = useState(null);
  const [placeId, setPlaceId] = useState(null); // table waiting to be placed on the map

  // Area Details extras
  const [genderOpen, setGenderOpen] = useState(false);
  const [posOpen, setPosOpen] = useState(false);
  const [page, setPage] = useState("map"); // map | setup
  const [detailTab, setDetailTab] = useState("general"); // general | tables | more
  const detailsRef = useRef(null);
  const [thisOnlyOpen, setThisOnlyOpen] = useState(false);
  const [startLabel, setStartLabel] = useState("");
  const [tableCount, setTableCount] = useState("1");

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
      currency: "INR",
      priceLabel: "",
      poolSlots: 1,
      genderCategory: "",
      panoramaUrl: "",
      description: "",
      mealSummary: "",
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
      <input className="vt-input" value={value ?? ""} onChange={(e) => onChange(e.target.value)} {...props} />
    </div>
  );

  const textarea = (label, value, onChange, props) => (
    <div>
      <span className="vt-dd-label">{label}</span>
      <textarea className="vt-input vt-textarea" rows={3} value={value ?? ""}
        onChange={(e) => onChange(e.target.value)} {...props} />
    </div>
  );

  // tables inherit the area's price, currency and party size unless they have their own
  const patch = (p) => updateArea(selectedArea.id, p);

  const guests = (key) => (v) => patch({ [key]: v === "" ? "" : Math.max(0, Number(v)) });

  // "Add Tables": make several tables at once (they are placed on the map afterwards)
  const addTables = () => {
    const count = Math.min(200, Math.max(1, Math.floor(Number(tableCount) || 1)));
    const labels = makeLabels(startLabel, count);
    const stamp = Date.now();
    const made = labels.map((label, i) => newTable(`table_${stamp}_${i}`, label));
    updateArea(selectedArea.id, { tables: [...(selectedArea.tables || []), ...made] });
    setStartLabel("");
    setTableCount("1");
  };

  const areaTables = selectedArea?.tables || [];
  const editTable = (id, p) =>
    updateArea(selectedArea.id, { tables: areaTables.map((t) => (t.id === id ? { ...t, ...p } : t)) });

  const outlineCount = selectedArea?.points?.length || 0;

  const setPosition = (axis, v) => {
    if (v === "" || Number.isNaN(Number(v))) return;
    const n = clampPct(Number(v));
    updateArea(selectedArea.id, {
      x: axis === "x" ? n : selectedArea.x ?? 50,
      y: axis === "y" ? n : selectedArea.y ?? 50,
    });
  };

  /* ---------- one table (accordion row in Area Details) ---------- */
  // a table picked on the map (or in the list) opens in the Tables tab
  useEffect(() => {
    if (tableId) setDetailTab("tables");
  }, [tableId]);

  // start at the top of the panel after switching tab, area or table
  useEffect(() => {
    if (detailsRef.current) detailsRef.current.scrollTop = 0;
  }, [detailTab, selectedAreaId, tableId]);

  // show the screen that holds the field with the problem
  useEffect(() => {
    if (!error) return;
    if (/title|view key/i.test(error)) setPage("setup");
    else {
      setPage("map");
      setDetailTab("general");
    }
  }, [error]);

  const run = (save) => () => {
    if (!form.title.trim() || !form.viewKey.trim()) setPage("setup");
    save();
  };

  const removeTable = (id) => {
    if (tableId === id) setTableId(null);
    if (placeId === id) setPlaceId(null);
    updateArea(selectedArea.id, { tables: areaTables.filter((t) => t.id !== id) });
  };

  // open a row = select the table and zoom the map to it; open it again = close and show the whole area
  const toggleTable = (t) => {
    setPlaceId(null);
    if (tableId === t.id) {
      setTableId(null);
      mapApiRef.current.focusArea?.();
      return;
    }
    setTableId(t.id);
    mapApiRef.current.focusTable?.(t);
  };

  const soldOut = (item, change) => (
    <div className="vt-row2">
      {SOLD_OUT_TOGGLES.map(([key, title, help]) => (
        <button key={key} type="button" title={help} aria-pressed={!!item[key]}
          className={`vt-sold${item[key] ? " on" : ""}`}
          onClick={() => change({ [key]: !item[key] })}>
          {title}: {item[key] ? "On" : "Off"}
        </button>
      ))}
    </div>
  );

  const tableForm = (t) => {
    const a = selectedArea;
    const upd = (p) => editTable(t.id, p);
    const placing = placeId === t.id;
    const type = t.priceType || a.priceType || "person";
    const num = (key) => (v) => upd({ [key]: v === "" ? "" : Math.max(0, Number(v)) });

    return (
      <div className="vt-trow-body">
        <div className="vt-wrap">
          <button type="button" className={`vt-pill sm ${placing ? "on" : "ol"}`}
            onClick={() => {
              setMode("select");
              setPlaceId(placing ? null : t.id);
            }}>
            {placing ? "Click The Map…" : "Place / Edit Pin On Map"}
          </button>
          <button type="button" className="vt-pill sm ol vt-danger-pill" onClick={() => removeTable(t.id)}>
            Remove
          </button>
        </div>

        <div className="vt-row2">
          {input("Table Label", t.label, (v) => upd({ label: v }))}
          {input("Code (Optional)", t.code, (v) => upd({ code: v }))}
        </div>

        <div>
          <span className="vt-dd-label">Availability</span>
          <div className="vt-segment vt-avail">
            {availability.map((o) => (
              <button key={o.v} type="button" style={{ "--c": colorOf(o.v) }}
                className={`vt-pill sm${(t.availability || "available") === o.v ? " on" : " ol"}`}
                onClick={() => upd({ availability: o.v })}>
                <i />{o.l}
              </button>
            ))}
          </div>
        </div>

        {soldOut(t, upd)}

        <div>
          {input("Table Price (Optional, Inherit)", t.price, (v) => upd({ price: v }),
            { type: "number", min: 0, placeholder: a.price ?? "" })}
          <div className="vt-segment vt-seg2">
            {[["person", "Per Person"], ["fixed", "Fixed Price"]].map(([v, l]) => (
              <button key={v} type="button" className={`vt-pill sm${type === v ? " on" : " ol"}`}
                onClick={() => upd({ priceType: v })}>
                {l}
              </button>
            ))}
          </div>
          <small className="vt-help">
            {type === "person"
              ? "The amount is multiplied by the number of guests."
              : "The amount is the table total for every guest count between min and max."}
          </small>
        </div>

        <div className="vt-short">
          {input("Currency (Optional, Inherit)", t.currency, (v) => upd({ currency: v.toUpperCase() }),
            { maxLength: 4, placeholder: a.currency || "INR" })}
        </div>

        {input("Price Display Label (Optional, Inherit)", t.priceLabel, (v) => upd({ priceLabel: v }),
          { placeholder: a.priceLabel || "" })}

        <div className="vt-row3">
          {input("Slots (Table)", t.slots ?? 1, num("slots"), { type: "number", min: 0 })}
          {input("Min Party Size (Optional, Inherit)", t.minGuests, num("minGuests"),
            { type: "number", min: 0, placeholder: a.minGuests ?? "" })}
          {input("Max Party Size (Optional, Inherit)", t.maxGuests, num("maxGuests"),
            { type: "number", min: 0, placeholder: a.maxGuests ?? "" })}
        </div>

        <div className="vt-box vt-collapse">
          <button type="button" className="vt-collapse-head" aria-expanded={thisOnlyOpen}
            onClick={() => setThisOnlyOpen((v) => !v)}>
            <svg className={`vt-chev${thisOnlyOpen ? " open" : ""}`} width="12" height="12" viewBox="0 0 24 24"
              fill="currentColor" aria-hidden="true"><path d="M8 5l10 7-10 7z" /></svg>
            <b>This Table Only</b>
            <em>Optional</em>
          </button>
          {thisOnlyOpen && (
            <div className="vt-collapse-body">
              <span className="vt-dd-label">Gender category for this table</span>
              <div className="vt-wrap">
                {GENDER_OPTIONS.map(([v, l]) => (
                  <button key={v || "same"} type="button"
                    className={`vt-pill sm${(t.genderCategory || "") === v ? " on" : " ol"}`}
                    onClick={() => upd({ genderCategory: v })}>
                    {v === "" ? "Same As Area" : l}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {textarea("Description", t.description, (v) => upd({ description: v }))}
        {textarea("Meal Summary", t.mealSummary, (v) => upd({ mealSummary: v }))}
      </div>
    );
  };

  const firstSlot = form.slots[0];
  const summary = [
    form.viewKey || "no view key",
    TIMEZONE,
    firstSlot && `${firstSlot.start}–${firstSlot.end}${form.slots.length > 1 ? ` +${form.slots.length - 1}` : ""}`,
  ].filter(Boolean).join(" · ");

  const picked = areaTables.find((t) => t.id === tableId);
  const tableName = (t) => t.label || `Table ${areaTables.indexOf(t) + 1}`;
  const priceType = selectedArea?.priceType || "person";

  return (
    <div className="vt-editor" ref={editorRef}
      onWheel={(e) => e.target.type === "number" && e.target.blur()}>
      {/* ---------- header ---------- */}
      <header className="vt-ehead">
        <button className="vt-pill ol" type="button" onClick={() => setView("layouts")}>
          <Icon name="left" size={14} sw={2} /> Back to layouts
        </button>
        <div className="vt-etitle">
          <h2>{form.title || (isEditing ? "Edit layout" : "New layout")}</h2>
          <p>{summary}</p>
        </div>
        <div className="vt-eactions">
          {[["map", "Map & areas"], ["setup", "Layout & time slots"]].map(([k, l]) => (
            <button key={k} type="button" aria-pressed={page === k}
              className={`vt-pill vt-tab${page === k ? " active" : ""}`} onClick={() => setPage(k)}>
              {l}
            </button>
          ))}
          <button className="vt-pill ol" type="button" onClick={run(saveDraft)}>Save draft</button>
          <button className="vt-cta" type="button" onClick={run(saveLayout)}>
            {isEditing ? "Update" : "Save"}
          </button>
        </div>
      </header>
      {error && <div className="vt-error" role="alert">{error}</div>}

      {/* ---------- layout & time slots ---------- */}
      {page === "setup" && (
        <>
          <section className="vt-glass vt-pad vt-flat">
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
        </>
      )}

      {/* ---------- map + areas | area details ----------
          Kept mounted (only hidden) so zoom and tool choice survive a tab switch. */}
      <div className="vt-board" hidden={page !== "map"}>
        <div className="vt-board-main">
          <MapPanel
            url={mapUrl}
            onChange={changeMap}
            hasSaved={hasSaved}
            form={form}
            updateArea={updateArea}
            onPinRequest={openAdd}
            selectedAreaId={selectedAreaId}
            setSelectedAreaId={setSelectedAreaId}
            statusColor={colorOf}
            legend={availability}
            mode={mode}
            setMode={setMode}
            tableId={tableId}
            setTableId={setTableId}
            placeId={placeId}
            setPlaceId={setPlaceId}
            apiRef={mapApiRef}
          />

          <section className="vt-glass vt-pad vt-flat">
            <div className="vt-g-title">
              <h3>Areas ({form.areas.length})</h3>
              <button className="vt-cta sm" type="button" onClick={() => openAdd()}>
                <Icon name="plus" size={15} sw={2.2} /> Add party area
              </button>
            </div>
            <div className="vt-areas">
              {form.areas.map((area) => (
                <div
                  key={area.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={area.id === selectedAreaId}
                  className={`vt-area${area.id === selectedAreaId ? " on" : ""}`}
                  onClick={() => setSelectedAreaId(area.id)}
                  onKeyDown={(e) => e.target === e.currentTarget && e.key === "Enter" && setSelectedAreaId(area.id)}
                >
                  <div className="vt-area-txt">
                    <b>{area.label || "Untitled"}</b>
                    <small>
                      {area.currency || "INR"} {area.price}{area.priceType === "fixed" ? " fixed" : ""} · {area.minGuests}-{area.maxGuests} guests
                    </small>
                    {area.availability !== "available" && (
                      <small style={{ color: colorOf(area.availability) }}>
                        {availability.find((o) => o.v === area.availability)?.l}
                      </small>
                    )}
                  </div>
                  <button className="vt-x" type="button" aria-label={`Remove ${area.label}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeArea(area.id);
                    }}>
                    <Icon name="x" size={14} sw={2.2} />
                  </button>
                </div>
              ))}
              {form.areas.length === 0 && <p className="vt-none">No areas yet.</p>}
            </div>
          </section>
        </div>

        <aside className="vt-glass vt-flat vt-panel">
          <div className="vt-panel-head">
            <h3>Area details</h3>
            {selectedArea && (
              <div className="vt-dtabs">
                {[["general", "General"], ["tables", `Tables (${areaTables.length})`], ["more", "Outline & more"]].map(([k, l]) => (
                  <button key={k} type="button" aria-pressed={detailTab === k}
                    className={detailTab === k ? "on" : ""} onClick={() => setDetailTab(k)}>
                    {l}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="vt-panel-body" ref={detailsRef}>
            {!selectedArea && <p className="vt-none">Select an area to edit its details.</p>}

            {selectedArea && detailTab === "general" && (
              <div className="vt-details">
                <div className="vt-row-wide">
                  {input("Label *", selectedArea.label, (v) => patch({ label: v }))}
                  {input("Code (optional)", selectedArea.code, (v) => patch({ code: v }))}
                </div>

                <div>
                  <span className="vt-dd-label">Manual availability</span>
                  <div className="vt-segment vt-avail">
                    {availability.map((a) => (
                      <button key={a.v} type="button" style={{ "--c": colorOf(a.v) }}
                        className={`vt-pill sm${selectedArea.availability === a.v ? " on" : " ol"}`}
                        onClick={() => patch({ availability: a.v })}>
                        <i />{a.l}
                      </button>
                    ))}
                  </div>
                </div>

                {soldOut(selectedArea, patch)}

                <div className="vt-row-wide">
                  {input(`${priceType === "person" ? "Price per person" : "Table price"} *`, selectedArea.price,
                    (v) => patch({ price: v }), { type: "number", min: 0 })}
                  {input("Currency", selectedArea.currency ?? "INR", (v) => patch({ currency: v.toUpperCase() }), { maxLength: 4 })}
                </div>

                <div>
                  <div className="vt-segment vt-seg2">
                    {[["person", "Per Person"], ["fixed", "Fixed Price"]].map(([v, l]) => (
                      <button key={v} type="button" className={`vt-pill sm${priceType === v ? " on" : " ol"}`}
                        onClick={() => patch({ priceType: v })}>
                        {l}
                      </button>
                    ))}
                  </div>
                  <small className="vt-help">
                    {priceType === "person"
                      ? "The amount is multiplied by the number of guests."
                      : "The amount is the table total for every guest count between min and max."}
                  </small>
                </div>

                {input("Price display label (optional)", selectedArea.priceLabel, (v) => patch({ priceLabel: v }),
                  { placeholder: "e.g. Per couple, Min spend" })}

                <div className="vt-row3">
                  {input("Table slots", selectedArea.poolSlots ?? 1,
                    (v) => patch({ poolSlots: v === "" ? "" : Math.max(0, Number(v)) }), { type: "number", min: 0 })}
                  {input("Min party", selectedArea.minGuests ?? 1, guests("minGuests"), { type: "number", min: 0 })}
                  {input("Max party", selectedArea.maxGuests ?? 10, guests("maxGuests"), { type: "number", min: 0 })}
                </div>
              </div>
            )}

            {selectedArea && detailTab === "tables" && (
              picked ? (
                <div className="vt-details">
                  <div className="vt-box-head">
                    <button type="button" className="vt-pill sm ol" onClick={() => toggleTable(picked)}>
                      <Icon name="left" size={13} sw={2} /> All tables
                    </button>
                    <b>{tableName(picked)}</b>
                  </div>
                  {tableForm(picked)}
                </div>
              ) : (
                <div className="vt-details">
                  <div className="vt-addtables">
                    <div>
                      <span className="vt-dd-label">Starting label</span>
                      <input className="vt-input sm" value={startLabel} placeholder="1 or A1"
                        onChange={(e) => setStartLabel(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && addTables()} />
                    </div>
                    <div>
                      <span className="vt-dd-label">Count</span>
                      <input className="vt-input sm" type="number" min="1" max="200" value={tableCount}
                        onChange={(e) => setTableCount(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && addTables()} />
                    </div>
                    <button type="button" className="vt-cta sm" onClick={addTables}>Add tables</button>
                  </div>

                  <button type="button" className={`vt-pill sm ${mode === "table" ? "on" : "ol"}`}
                    onClick={() => { setPlaceId(null); setMode(mode === "table" ? "select" : "table"); }}>
                    {mode === "table" ? "Done adding" : "+ Add table by clicking the map"}
                  </button>

                  <p className="vt-note">
                    {areaTables.length
                      ? `${areaTables.length} table${areaTables.length === 1 ? "" : "s"} · ${areaTables.filter(isPlaced).length} on the map. Click one to edit it. Dashed = no pin yet.`
                      : "No tables yet."}
                  </p>

                  <div className="vt-chips">
                    {areaTables.map((t) => (
                      <button key={t.id} type="button" title={tableName(t)}
                        className={`vt-chip${isPlaced(t) ? "" : " nopin"}`}
                        style={{ "--c": colorOf(t.availability || selectedArea.availability) }}
                        onClick={() => toggleTable(t)}>
                        <i />{tableName(t).replace(/^Table /, "#")}
                      </button>
                    ))}
                  </div>

              {/* ----- gender category (collapsible, optional) ----- */}
              <div className="vt-box vt-collapse">
                <button type="button" className="vt-collapse-head" aria-expanded={genderOpen}
                  onClick={() => setGenderOpen((v) => !v)}>
                  <svg className={`vt-chev${genderOpen ? " open" : ""}`} width="12" height="12" viewBox="0 0 24 24"
                    fill="currentColor" aria-hidden="true"><path d="M8 5l10 7-10 7z" /></svg>
                  <b>Gender category for all tables</b>
                  <em>Optional</em>
                </button>
                {genderOpen && (
                  <div className="vt-collapse-body">
                    <div className="vt-wrap">
                      {GENDER_OPTIONS.map(([v, l]) => (
                        <button key={v || "any"} type="button"
                          className={`vt-pill sm${(selectedArea.genderCategory || "") === v ? " on" : " ol"}`}
                          onClick={() => patch({ genderCategory: v })}>
                          {l}
                        </button>
                      ))}
                    </div>
                    <small className="vt-help">Applies to every table in this section.</small>
                  </div>
                )}
              </div>

                  <div className="vt-info">
                    Guest checkout: if this zone has nested tables, pass the table document _id as areaId. If
                    the zone has no tables, pass the zone document _id.
                  </div>
                </div>
              )
            )}

            {selectedArea && detailTab === "more" && (
              <div className="vt-details">
              {/* ----- area outline ----- */}
              <div className="vt-box">
                <b className="vt-box-title">Area Outline On Map</b>
                <p className="vt-box-text">
                  Click directly on the layout image to place corner points around the zone (balcony,
                  lounge, etc.). Drag any point to adjust. Guests see this shape when they pick the area.
                </p>
                <div className={`vt-ol-badge${outlineCount ? " pts" : ""}`}>
                  {outlineCount ? `${outlineCount} Points` : "No Outline Yet — Click Draw On Map, Then Click The Map"}
                </div>
                <div className="vt-wrap">
                  <button type="button" className={`vt-pill sm ${mode === "outline" && !placeId ? "on" : "ol"}`}
                    onClick={() => { setPlaceId(null); setMode(mode === "outline" ? "select" : "outline"); }}>
                    {mode === "outline" ? "Done Drawing" : "Draw On Map"}
                  </button>
                  <button type="button" className="vt-pill sm ol" onClick={() => mapApiRef.current.toggleFull?.()}>
                    Expand Map
                  </button>
                  <button type="button" className="vt-pill sm ol vt-danger-pill" disabled={!outlineCount}
                    onClick={() => updateArea(selectedArea.id, { points: [] })}>
                    Clear Shape
                  </button>
                </div>
              </div>

              {/* ----- position numbers (advanced) ----- */}
              <div>
                <button type="button" className="vt-link" aria-expanded={posOpen} onClick={() => setPosOpen((v) => !v)}>
                  {posOpen ? "Hide Position Numbers (advanced)" : "Show Position Numbers (advanced)"}
                </button>
                {posOpen && (
                  <div className="vt-row2 vt-posbox">
                    {input("Pin X (%)", selectedArea.x !== undefined ? Number(selectedArea.x).toFixed(1) : "",
                      (v) => setPosition("x", v), { type: "number", min: 0, max: 100, step: 0.1, placeholder: "Not placed" })}
                    {input("Pin Y (%)", selectedArea.y !== undefined ? Number(selectedArea.y).toFixed(1) : "",
                      (v) => setPosition("y", v), { type: "number", min: 0, max: 100, step: 0.1, placeholder: "Not placed" })}
                  </div>
                )}
              </div>

              {input("Panorama URL (optional)", selectedArea.panoramaUrl, (v) => patch({ panoramaUrl: v }),
                { placeholder: "https://…" })}
              {textarea("Description", selectedArea.description, (v) => patch({ description: v }))}
              {textarea("Meal Summary", selectedArea.mealSummary, (v) => patch({ mealSummary: v }))}
              </div>
            )}
          </div>
        </aside>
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
