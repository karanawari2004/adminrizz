import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import "./AddDevice.css";

/* Styles live in AddDevice.css (same folder as this file).
   Every class starts with "dvc-" so nothing else in the app can clash with it.

   Props (all optional)
   - theme        "auto" | "light" | "dark"   (auto follows the app's data-theme, then the system)
   - initialDevices  array of devices to show first (e.g. from your API)
   - onAddDevice  (device) => void   called after a device is added
   - onRemoveDevice (device) => void called after a device is removed
*/

const STORAGE_KEY = "rizztixx_devices";

const EMPTY = {
  deviceName: "",
  deviceId: "",
};

const PLATFORMS = [
  ["android", "🤖", "Android", "Android devices"],
  ["ios", "🍎", "iOS", "iPhone and iPad"],
];

const FILTERS = [
  ["all", "All"],
  ["android", "Android"],
  ["ios", "iOS"],
];

/* =====================================================
   HELPERS
   ===================================================== */
const makeId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const fmtWhen = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
};

const loadDevices = (fallback) => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    /* storage unavailable */
  }
  return fallback;
};

/* light / dark: explicit prop > the app's data-theme > the system setting */
function useDark(theme) {
  const read = () => {
    if (theme === "dark") return true;
    if (theme === "light") return false;

    const node = document.documentElement.getAttribute("data-theme")
      ? document.documentElement
      : document.querySelector("[data-theme]");
    const attr = node ? node.getAttribute("data-theme") : null;
    if (attr === "dark") return true;
    if (attr === "light") return false;

    return !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
  };

  const [dark, setDark] = useState(read);

  useEffect(() => {
    const update = () => setDark(read());
    update();

    const mo = new MutationObserver(update);
    mo.observe(document.body, { attributes: true, attributeFilter: ["data-theme"], subtree: true });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    const mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    if (mq) {
      mq.addEventListener ? mq.addEventListener("change", update) : mq.addListener(update);
    }

    return () => {
      mo.disconnect();
      if (mq) {
        mq.removeEventListener ? mq.removeEventListener("change", update) : mq.removeListener(update);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);

  return dark;
}

/* =====================================================
   ICONS
   ===================================================== */
const PATHS = {
  check: <path d="M5 12l5 5L20 7" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.3-4.3" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M10 11v6M14 11v6" />
      <path d="M6 7l1 13h10l1-13M9 7V4h6v3" />
    </>
  ),
  phone: (
    <>
      <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
      <path d="M11 18.5h2" />
    </>
  ),
  alert: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v5M12 16.5v.01" />
    </>
  ),
};

function Icon({ name, size = 18, sw = 1.9 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ display: "block", flex: "none" }}
    >
      {PATHS[name]}
    </svg>
  );
}

/* =====================================================
   PAGE
   ===================================================== */
const AddDevice = ({
  theme = "auto",
  initialDevices = [],
  onAddDevice,
  onRemoveDevice,
}) => {
  const dark = useDark(theme);

  const [deviceType, setDeviceType] = useState("android");
  const [formData, setFormData] = useState(EMPTY);
  const [message, setMessage] = useState("");
  const [idError, setIdError] = useState("");

  const [devices, setDevices] = useState(() => loadDevices(initialDevices));
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [confirmId, setConfirmId] = useState(null);
  const [freshId, setFreshId] = useState(null);

  const rootRef = useRef(null);
  const listRef = useRef(null);

  /* keep the list between page reloads */
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(devices));
    } catch {
      /* storage unavailable */
    }
  }, [devices]);

  /* highlight of a new row fades after a moment */
  useEffect(() => {
    if (!freshId) return undefined;
    const t = setTimeout(() => setFreshId(null), 2600);
    return () => clearTimeout(t);
  }, [freshId]);

  /* the success message hides itself */
  useEffect(() => {
    if (!message) return undefined;
    const t = setTimeout(() => setMessage(""), 4000);
    return () => clearTimeout(t);
  }, [message]);

  /* Removes the side padding / background of the wrappers between this page
     and the sidebar, so the page sits right next to it. */
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const aside = document.querySelector(".mini-sidebar");
    const hosts = [];
    let shell = null;

    if (aside) {
      let node = root.parentElement;
      while (node && node !== document.body && !node.contains(aside)) {
        node.classList.add("dvc-host");
        hosts.push(node);
        node = node.parentElement;
      }
      if (node && node !== document.body) {
        node.classList.add("dvc-shell");
        shell = node;
      }
    } else if (root.parentElement) {
      root.parentElement.classList.add("dvc-host");
      hosts.push(root.parentElement);
    }

    return () => {
      hosts.forEach((h) => h.classList.remove("dvc-host"));
      if (shell) shell.classList.remove("dvc-shell");
    };
  }, []);

  /* soft glow that follows the cursor over a card */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    let raf = 0;

    const onMove = (e) => {
      if (e.pointerType === "touch") return;
      const card = e.target.closest ? e.target.closest(".dvc-card") : null;
      if (!card || !root.contains(card)) return;

      const { clientX, clientY } = e;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--dv-mx", `${clientX - rect.left}px`);
        card.style.setProperty("--dv-my", `${clientY - rect.top}px`);
      });
    };

    root.addEventListener("pointermove", onMove);
    return () => {
      cancelAnimationFrame(raf);
      root.removeEventListener("pointermove", onMove);
    };
  }, []);

  /* ---------- form ---------- */
  const handleChange = (e) => {
    const { name, value } = e.target;
    setMessage("");
    if (name === "deviceId") setIdError("");
    setFormData((f) => ({ ...f, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const clean = {
      deviceName: formData.deviceName.trim(),
      deviceId: formData.deviceId.trim(),
    };

    const duplicate = devices.some(
      (d) => d.deviceId.toLowerCase() === clean.deviceId.toLowerCase()
    );
    if (duplicate) {
      setIdError("A device with this ID is already added.");
      const el = document.getElementById("dvc-deviceId");
      if (el) el.focus();
      return;
    }

    const device = {
      id: makeId(),
      ...clean,
      deviceType,
      addedAt: new Date().toISOString(),
    };

    setDevices((list) => [device, ...list]);
    setFreshId(device.id);
    setFilter("all");
    setQuery("");
    setMessage(`${device.deviceName} was added.`);
    setFormData(EMPTY);
    setIdError("");

    if (onAddDevice) onAddDevice(device);

    /* bring the new row into view */
    setTimeout(() => {
      if (listRef.current) listRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 80);
  };

  const handleClear = () => {
    setMessage("");
    setIdError("");
    setFormData(EMPTY);
  };

  const removeDevice = (device) => {
    setDevices((list) => list.filter((d) => d.id !== device.id));
    setConfirmId(null);
    if (onRemoveDevice) onRemoveDevice(device);
  };

  /* ---------- list ---------- */
  const counts = useMemo(
    () => ({
      all: devices.length,
      android: devices.filter((d) => d.deviceType === "android").length,
      ios: devices.filter((d) => d.deviceType === "ios").length,
    }),
    [devices]
  );

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return devices.filter((d) => {
      if (filter !== "all" && d.deviceType !== filter) return false;
      if (!term) return true;
      return [d.deviceName, d.deviceId, d.deviceType]
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [devices, filter, query]);

  const field = (label, name, placeholder, { required = true, full = false, error = "" } = {}) => (
    <div className={`dvc-field${full ? " full" : ""}${error ? " err" : ""}`}>
      <label className="dvc-label" htmlFor={`dvc-${name}`}>
        {label}
        {required && <b className="dvc-req"> *</b>}
      </label>
      <input
        id={`dvc-${name}`}
        className="dvc-input"
        type="text"
        name={name}
        placeholder={placeholder}
        value={formData[name]}
        onChange={handleChange}
        required={required}
        autoComplete="off"
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `dvc-${name}-err` : undefined}
      />
      {error && (
        <p className="dvc-err" id={`dvc-${name}-err`}>
          <Icon name="alert" size={14} />
          {error}
        </p>
      )}
    </div>
  );

  const stats = [
    ["Total devices", counts.all, "📱"],
    ["Android", counts.android, "🤖"],
    ["iOS", counts.ios, "🍎"],
  ];

  return (
    <div ref={rootRef} className={`dvc-page${dark ? " dvc-dark" : ""}`}>
      <div className="dvc-app">
        <main className="dvc-main">
          {/* ---------- header ---------- */}
          <header className="dvc-head">
            <div className="dvc-title">
              <h2>Add New Device</h2>
              <p>Register and manage your mobile devices.</p>
            </div>
            <div className="dvc-icon" aria-hidden="true">
              📱
            </div>
          </header>

          {/* ---------- stats ---------- */}
          <section className="dvc-stats" aria-label="Device summary">
            {stats.map(([label, value, icon]) => (
              <div className="dvc-stat" key={label}>
                <span className="dvc-stat-ico" aria-hidden="true">
                  {icon}
                </span>
                <div>
                  <strong>{value}</strong>
                  <small>{label}</small>
                </div>
              </div>
            ))}
          </section>

          {message && (
            <div className="dvc-success" role="status">
              <Icon name="check" size={18} sw={2.4} />
              <span>{message}</span>
            </div>
          )}

          {/* ---------- form card ---------- */}
          <section className="dvc-card">
            <div className="dvc-card-title">
              <h3>Device Information</h3>
            </div>
            <p className="dvc-sub">Enter the details of the device you want to register.</p>

            <form onSubmit={handleSubmit}>
              <span className="dvc-label">Select Device Platform</span>

              <div className="dvc-platforms" role="radiogroup" aria-label="Device platform">
                {PLATFORMS.map(([value, icon, title, hint]) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={deviceType === value}
                    className={`dvc-platform${deviceType === value ? " on" : ""}`}
                    onClick={() => setDeviceType(value)}
                  >
                    <span className="dvc-platform-icon">{icon}</span>
                    <span className="dvc-platform-txt">
                      <b>{title}</b>
                      <small>{hint}</small>
                    </span>
                    <span className="dvc-platform-tick">
                      <Icon name="check" size={18} sw={2.4} />
                    </span>
                  </button>
                ))}
              </div>

              <div className="dvc-grid">
                {field("Device Name", "deviceName", "e.g. Office iPhone")}
                {field("Device ID", "deviceId", "Enter unique device ID", { error: idError })}
              </div>

              <div className="dvc-actions">
                <button type="button" className="dvc-btn ghost" onClick={handleClear}>
                  Clear
                </button>

                <button type="submit" className="dvc-btn solid">
                  + Add Device
                </button>
              </div>
            </form>
          </section>

          {/* ---------- added devices ---------- */}
          <section className="dvc-card" ref={listRef}>
            <div className="dvc-card-title dvc-list-head">
              <h3>Added Devices</h3>
              <span className="dvc-count">
                {visible.length === devices.length
                  ? `${devices.length} ${devices.length === 1 ? "device" : "devices"}`
                  : `${visible.length} of ${devices.length}`}
              </span>
            </div>

            <div className="dvc-tools">
              <div className="dvc-pills" role="tablist" aria-label="Filter by platform">
                {FILTERS.map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={filter === key}
                    className={`dvc-pill${filter === key ? " on" : ""}`}
                    onClick={() => setFilter(key)}
                  >
                    {label}
                    <span className="dvc-pill-n">{counts[key]}</span>
                  </button>
                ))}
              </div>

              <label className="dvc-search">
                <Icon name="search" size={16} />
                <input
                  type="text"
                  placeholder="Search device name or ID"
                  aria-label="Search devices"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
            </div>

            {visible.length === 0 ? (
              <div className="dvc-empty">
                <span className="dvc-empty-ico">
                  <Icon name={devices.length ? "search" : "phone"} size={22} />
                </span>
                <h4>{devices.length ? "No devices match" : "No devices added yet"}</h4>
                <p>
                  {devices.length
                    ? "Try a different search or platform filter."
                    : "Fill in the form above and click Add Device. It will appear here."}
                </p>
              </div>
            ) : (
              <div className="dvc-tbl">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">#</th>
                      <th scope="col">Device</th>
                      <th scope="col">Device ID</th>
                      <th scope="col">Platform</th>
                      <th scope="col">Added on</th>
                      <th scope="col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((d, i) => (
                      <tr key={d.id} className={d.id === freshId ? "fresh" : ""}>
                        <td data-label="#">{i + 1}</td>
                        <td data-label="Device">
                          <b className="dvc-name">{d.deviceName}</b>
                        </td>
                        <td data-label="Device ID">
                          <span className="dvc-code">{d.deviceId}</span>
                        </td>
                        <td data-label="Platform">
                          <span className={`dvc-tag ${d.deviceType}`}>
                            {d.deviceType === "ios" ? "iOS" : "Android"}
                          </span>
                        </td>
                        <td data-label="Added on">{fmtWhen(d.addedAt)}</td>
                        <td data-label="Action">
                          {confirmId === d.id ? (
                            <span className="dvc-confirm">
                              <button
                                type="button"
                                className="dvc-mini danger"
                                onClick={() => removeDevice(d)}
                              >
                                Remove
                              </button>
                              <button type="button" className="dvc-mini" onClick={() => setConfirmId(null)}>
                                Keep
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="dvc-del"
                              aria-label={`Remove ${d.deviceName}`}
                              onClick={() => setConfirmId(d.id)}
                            >
                              <Icon name="trash" size={15} />
                              Remove
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
};

export default AddDevice;
