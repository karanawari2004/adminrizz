import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import AdminHeading from "../../AdminHeading";
import useAnchoredPopover from "../../useAnchoredPopover";
import "./ClubManagersPage.css";

/* =========================================================
   DEMO DATA  (replace with your API data)
   status: "Active" | "Pending"
========================================================= */

const CLUBS = [
  { value: "Maushi", title: "Maushi", tone: "mint" },
  { value: "Nesco", title: "Nesco", tone: "amber" },
  { value: "Sunburn", title: "Sunburn", tone: "lavender" },
];

const INITIAL_MANAGERS = {
  Maushi: [
    { name: "Maushi Manager", email: "maushi.manager@rizztix.com", status: "Active" },
    { name: "Mausam Shah", email: "mausam@rizztix.com", status: "Active" },
    { name: "Riya Patil", email: "riya@rizztix.com", status: "Pending" },
  ],
  Nesco: [
    { name: "Nesco Manager", email: "nesco.manager@rizztix.com", status: "Active" },
  ],
  Sunburn: [],
};

/* =========================================================
   HELPERS
========================================================= */

const initialsOf = (title) => {
  const words = String(title)
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z0-9]/gi, ""))
    .filter(Boolean);

  if (!words.length) return "·";

  return (
    words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)
  ).toUpperCase();
};

const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());

/* =========================================================
   ICONS
========================================================= */

const svgProps = {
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

const ClubIcon = () => (
  <svg {...svgProps}>
    <path d="M3 21h18" />
    <path d="M5 21V7l7-4 7 4v14" />
    <path d="M9 21v-6h6v6" />
    <path d="M9 10h.01M15 10h.01" />
  </svg>
);

const ChevronIcon = () => (
  <svg {...svgProps} className="ux-chevron">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

const CheckIcon = () => (
  <svg {...svgProps} className="ux-check" width={15} height={15} strokeWidth={2.5}>
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

/* =========================================================
   CUSTOM SELECT
========================================================= */

function Select({ id, value, onChange, options, placeholder, icon }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const anchorRef = useRef(null);
  const popRef = useRef(null);
  const listId = useId();

  const close = useCallback(() => setOpen(false), []);
  const popoverStyle = useAnchoredPopover(open, close, anchorRef, popRef);

  const selected = options.find((o) => o.value === value);

  // Keep the highlighted option in view
  useEffect(() => {
    if (!open || !popRef.current) return;
    popRef.current
      .querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active, open, popoverStyle]);

  const openMenu = () => {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  const choose = (option) => {
    onChange(option.value);
    setOpen(false);
  };

  const handleKeyDown = (e) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % options.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i - 1 + options.length) % options.length);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (options[active]) choose(options[active]);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div className="ux-select">
      <button
        ref={anchorRef}
        id={id}
        type="button"
        className={`ux-trigger${open ? " is-open" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleKeyDown}
      >
        <span className="ux-icon">{icon}</span>

        <span className={`ux-value${selected ? "" : " is-placeholder"}`}>
          {selected ? selected.title : placeholder}
        </span>

        <ChevronIcon />
      </button>

      {open &&
        createPortal(
          <ul
            id={listId}
            ref={popRef}
            role="listbox"
            className="ux-pop ux-menu ux-pop--club-managers"
            style={popoverStyle}
          >
            {options.map((option, index) => {
              const isSelected = option.value === value;

              return (
                <li
                  key={option.value}
                  role="option"
                  aria-selected={isSelected}
                  data-index={index}
                  className={`ux-option${isSelected ? " is-selected" : ""}${
                    index === active ? " is-active" : ""
                  }`}
                  onClick={() => choose(option)}
                  onMouseEnter={() => setActive(index)}
                >
                  <span className={`ux-avatar tone-${option.tone}`}>
                    {initialsOf(option.title)}
                  </span>

                  <span className="ux-option-text">
                    <strong>{option.title}</strong>
                    {option.sub && <small>{option.sub}</small>}
                  </span>

                  {isSelected && <CheckIcon />}
                </li>
              );
            })}
          </ul>,
          document.body
        )}
    </div>
  );
}

/* =========================================================
   PAGE
========================================================= */

export default function ClubManagersPage() {
  const [club, setClub] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [touched, setTouched] = useState(false);
  const [message, setMessage] = useState(null); // { text, error }
  const [managers, setManagers] = useState(INITIAL_MANAGERS);
  const [removing, setRemoving] = useState(""); // email waiting for confirm
  const [refreshing, setRefreshing] = useState(false);

  const list = managers[club] ?? [];

  const clubOptions = CLUBS.map((c) => {
    const count = (managers[c.value] ?? []).length;
    return { ...c, sub: `${count} ${count === 1 ? "manager" : "managers"}` };
  });

  const emailError =
    touched && email && !isEmail(email)
      ? "Enter a valid email address."
      : touched && email && list.some((m) => m.email.toLowerCase() === email.trim().toLowerCase())
      ? "This person is already invited."
      : "";

  const canInvite = Boolean(club) && isEmail(email) && name.trim() && !emailError;

  const flash = (text, error = false) => setMessage({ text, error });

  const handleClubChange = (value) => {
    setClub(value);
    setRemoving("");
    setMessage(null);
  };

  const handleInvite = (event) => {
    event.preventDefault();
    setTouched(true);

    if (!canInvite) return;

    // TODO: call your invite API here
    setManagers((all) => ({
      ...all,
      [club]: [...(all[club] ?? []), { name: name.trim(), email: email.trim(), status: "Pending" }],
    }));
    flash(`Invitation sent to ${email.trim()}.`);
    setEmail("");
    setName("");
    setTouched(false);
  };

  const handleRefresh = () => {
    // TODO: re-fetch managers from your API here
    setRefreshing(true);
    setTimeout(() => {
      setRefreshing(false);
      flash("Manager list refreshed.");
    }, 700);
  };

  const handleResend = (manager) => {
    // TODO: call your resend API here
    flash(`Invitation resent to ${manager.email}.`);
  };

  const handleRemove = (manager) => {
    // TODO: call your remove API here
    setManagers((all) => ({
      ...all,
      [club]: (all[club] ?? []).filter((m) => m.email !== manager.email),
    }));
    setRemoving("");
    flash(`${manager.name} was removed.`);
  };

  return (
    <div className="admin-club-managers-page">
      <AdminHeading
        title="Club Managers"
        section="Events"
        parent="Club Managers"
      />

      <div className="admin-managers-content">
        {/* CLUB SELECT */}
        <div className="admin-manager-club">
          <label htmlFor="club">Club</label>

          <Select
            icon={<ClubIcon />}
            id="club"
            onChange={handleClubChange}
            options={clubOptions}
            placeholder="Select a club"
            value={club}
          />
        </div>

        {/* INVITE MANAGER */}
        <h2 className="admin-manager-heading">Invite Club Manager</h2>

        <form className="admin-manager-invite-form" onSubmit={handleInvite} noValidate>
          <div className="admin-manager-field">
            <label htmlFor="manager-email">Email Address</label>

            <input
              id="manager-email"
              type="email"
              placeholder="name@club.com"
              value={email}
              aria-invalid={Boolean(emailError)}
              className={emailError ? "is-invalid" : ""}
              onChange={(e) => {
                setEmail(e.target.value);
                setTouched(true);
                setMessage(null);
              }}
            />

            <span className="admin-manager-error">{emailError}</span>
          </div>

          <div className="admin-manager-field">
            <label htmlFor="manager-name">Name</label>

            <input
              id="manager-name"
              type="text"
              placeholder="Display Name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setMessage(null);
              }}
            />

            <span className="admin-manager-error" />
          </div>

          <button
            type="submit"
            className="admin-manager-invite-button"
            disabled={!canInvite}
          >
            Send Invite
          </button>
        </form>

        {/* MESSAGE */}
        {message && (
          <p
            className={`admin-manager-message${message.error ? " is-error" : ""}`}
            role="status"
          >
            {message.text}
          </p>
        )}

        {/* MANAGERS */}
        <div className="admin-manager-list-head">
          <h2 className="admin-manager-list-heading">
            Managers For This Club
            {club && <span className="admin-manager-count">{list.length}</span>}
          </h2>

          <button
            type="button"
            className="admin-manager-refresh-button"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            {refreshing && <span className="admin-manager-spinner" aria-hidden="true" />}
            {refreshing ? "Refreshing" : "Refresh"}
          </button>
        </div>

        {!club && <p className="admin-manager-empty">Select a club to see its managers.</p>}

        {club && list.length === 0 && (
          <p className="admin-manager-empty">No managers yet. Invite the first one above.</p>
        )}

        {club && list.length > 0 && (
          <div className="admin-manager-table-wrap">
            <table className="admin-manager-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Name</th>
                  <th>Email Address</th>
                  <th>Invite Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {list.map((manager, index) => (
                  <tr key={manager.email}>
                    <td className="admin-manager-num">{index + 1}</td>

                    <td data-label="Name">
                      <span className="admin-manager-person">
                        <span className="admin-manager-avatar">{initialsOf(manager.name)}</span>
                        {manager.name}
                      </span>
                    </td>

                    <td data-label="Email" className="admin-manager-mail">
                      {manager.email}
                    </td>

                    <td data-label="Status">
                      <span
                        className={`admin-manager-badge${
                          manager.status === "Pending" ? " is-pending" : ""
                        }`}
                      >
                        {manager.status}
                      </span>
                    </td>

                    <td data-label="Actions">
                      <div className="admin-manager-actions">
                        {removing === manager.email ? (
                          <>
                            <span className="admin-manager-confirm">Remove?</span>
                            <button
                              type="button"
                              className="admin-manager-action is-danger"
                              onClick={() => handleRemove(manager)}
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              className="admin-manager-action"
                              onClick={() => setRemoving("")}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            {manager.status === "Pending" && (
                              <button
                                type="button"
                                className="admin-manager-action"
                                onClick={() => handleResend(manager)}
                              >
                                Resend
                              </button>
                            )}
                            <button
                              type="button"
                              className="admin-manager-action is-danger"
                              onClick={() => setRemoving(manager.email)}
                            >
                              Remove
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
