import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ImagePlus, Package, Pencil, Plus, Power, Search, Trash2, X } from "lucide-react";
import { formatCurrency } from "../../locale";
import "./ClubCatalog.css";

const TABS = [
  { key: "addons", label: "Add-ons", text: "Optional add-ons sold with tickets or tables." },
  { key: "preorder", label: "Pre-order", text: "Pre-order items guests can buy before the event." },
];

const make = (id, name, description, price) => ({
  id, name, description, price, image: "", sort: 0, active: true,
});

/* Sample items. Replace with your API data. */
export const SAMPLE_CATALOG = {
  addons: [
    make("a1", "Pizza", "Finger Food", 1000),
    make("a2", "Popcorn", "Little byte", 100),
    make("a3", "Sliders", "Late-Night Food Platters", 400),
  ],
  preorder: [
    make("p1", "Belvider", "Premium bottle", 50000),
    make("p2", "Blue Label", "Johnnie Walker Blue Label Blended Scotch Whisky", 40000),
    make("p3", "Ginger Ale", "Mixer", 500),
    make("p4", "Grey Goose", "Premium Vodka", 35000),
    make("p5", "Jagermeister", "Premium Crafting Liquor", 55000),
  ],
};

const EMPTY = { name: "", description: "", image: "", price: "", sort: "0", active: true };
const money = (n) => formatCurrency(n, { maximumFractionDigits: 0 });

function Thumb({ item }) {
  return item.image ? (
    <img className="cc-thumb" src={item.image} alt="" />
  ) : (
    <span className="cc-thumb">{item.name.charAt(0).toUpperCase()}</span>
  );
}

function ItemModal({ item, kind, onClose, onSave }) {
  const [form, setForm] = useState(
    item ? { ...item, price: String(item.price), sort: String(item.sort) } : EMPTY,
  );
  const [error, setError] = useState("");
  const set = (key) => (e) => {
    setError("");
    setForm((f) => ({ ...f, [key]: e.target.value }));
  };

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const pickFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setForm((f) => ({ ...f, image: String(reader.result) }));
    reader.readAsDataURL(file);
  };

  const submit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setError("Name is required.");
    if (form.price === "" || !(Number(form.price) >= 0)) return setError("Enter a price of 0 or more.");
    onSave({
      ...form,
      id: item?.id || `item-${Date.now()}`,
      name: form.name.trim(),
      description: form.description.trim(),
      price: Number(form.price),
      sort: Number(form.sort) || 0,
    });
  };

  const uploaded = form.image.startsWith("data:");

  return createPortal(
    <div className="admin-club-modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="cc-modal" role="dialog" aria-modal="true" aria-label="Catalog item" onSubmit={submit}>
        <header className="cc-modal-head">
          <div>
            <h2>{item ? "Edit item" : "Create item"}</h2>
            <p>{kind}</p>
          </div>
          <button type="button" className="cc-icon" aria-label="Close" onClick={onClose}>
            <X size={17} />
          </button>
        </header>

        <div className="cc-modal-body">
          <label>Name *
            <input autoFocus value={form.name} onChange={set("name")} placeholder="e.g. Sliders" />
          </label>
          <label>Description
            <textarea rows={3} value={form.description} onChange={set("description")} placeholder="Short description" />
          </label>

          <div className="cc-image-row">
            <span className="cc-preview">
              {form.image ? <img src={form.image} alt="Preview" /> : <ImagePlus size={22} />}
            </span>
            <div>
              <input aria-label="Image URL" placeholder="Paste image URL"
                value={uploaded ? "" : form.image} onChange={set("image")} />
              <input aria-label="Upload image" type="file" accept="image/*" onChange={pickFile} />
            </div>
          </div>

          <div className="cc-two">
            <label>Unit price (₹) *
              <input type="number" min="0" value={form.price} onChange={set("price")} placeholder="0" />
            </label>
            <label>Sort order
              <input type="number" value={form.sort} onChange={set("sort")} />
            </label>
          </div>

          <label className="cc-check">
            <input type="checkbox" checked={form.active}
              onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))} />
            Active (guests can buy it)
          </label>

          {error && <p className="cc-error" role="alert">{error}</p>}
        </div>

        <footer className="cc-modal-foot">
          <button type="button" className="cc-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="cc-btn solid">Save</button>
        </footer>
      </form>
    </div>,
    document.body,
  );
}

export default function ClubCatalog({ club, catalog = SAMPLE_CATALOG, onChange, onBack }) {
  const [tab, setTab] = useState("addons");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null); // null | "new" | item
  const [confirmId, setConfirmId] = useState(null); // item waiting for delete confirm

  const current = TABS.find((t) => t.key === tab);
  const items = catalog[tab];
  const needle = search.trim().toLowerCase();
  const visible = items
    .filter((i) => `${i.name} ${i.description}`.toLowerCase().includes(needle))
    .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));

  const update = (next) => onChange({ ...catalog, [tab]: next });

  const save = (item) => {
    const exists = items.some((i) => i.id === item.id);
    update(exists ? items.map((i) => (i.id === item.id ? item : i)) : [...items, item]);
    setSearch("");
    setEditing(null);
  };

  const toggle = (id) => update(items.map((i) => (i.id === id ? { ...i, active: !i.active } : i)));

  const remove = (id) => {
    update(items.filter((i) => i.id !== id));
    setConfirmId(null);
  };

  return (
    <section className="cc-card">
      <header className="cc-head">
        <div className="cc-title">
          <button type="button" className="cc-icon" aria-label="Back to clubs" onClick={onBack}>
            <ArrowLeft size={17} />
          </button>
          <div>
            <h2>{club.name}</h2>
            <p>{current.text}</p>
          </div>
        </div>
        <button type="button" className="cc-btn solid" onClick={() => setEditing("new")}>
          <Plus size={16} /> Add item
        </button>
      </header>

      <div className="cc-bar">
        <div className="cc-tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key}
              className={tab === t.key ? "on" : ""}
              onClick={() => { setTab(t.key); setSearch(""); setConfirmId(null); }}>
              {t.label} <b>{catalog[t.key].length}</b>
            </button>
          ))}
        </div>
        <label className="cc-search">
          <Search size={16} />
          <input aria-label="Search items" placeholder="Search items" value={search}
            onChange={(e) => setSearch(e.target.value)} />
        </label>
      </div>

      {!items.length ? (
        <div className="cc-blank">
          <span><Package size={24} /></span>
          <strong>No catalog items yet.</strong>
          <p>Add your first {current.label.toLowerCase()} item.</p>
          <button type="button" className="cc-btn solid" onClick={() => setEditing("new")}>
            <Plus size={16} /> Add item
          </button>
        </div>
      ) : (
        <table className="cc-table">
          <thead>
            <tr><th>Item</th><th>Price</th><th>Sort</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {visible.map((item) => (
              <tr key={item.id} className={item.active ? "" : "off"}>
                <td>
                  <div className="cc-item">
                    <Thumb item={item} />
                    <div><strong>{item.name}</strong><small>{item.description}</small></div>
                  </div>
                </td>
                <td data-label="Price">{money(item.price)}</td>
                <td data-label="Sort">{item.sort}</td>
                <td data-label="Status">
                  <span className={`cc-pill${item.active ? " live" : ""}`}>
                    {item.active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td>
                  <div className="cc-actions">
                    {confirmId === item.id ? (
                      <>
                        <button type="button" className="cc-btn small danger" onClick={() => remove(item.id)}>
                          Yes, delete
                        </button>
                        <button type="button" className="cc-btn small" onClick={() => setConfirmId(null)}>
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button type="button" className="cc-btn small" aria-label={`Edit ${item.name}`} onClick={() => setEditing(item)}>
                          <Pencil size={14} /> Edit
                        </button>
                        <button type="button" className="cc-btn small" onClick={() => toggle(item.id)}>
                          <Power size={14} /> {item.active ? "Deactivate" : "Activate"}
                        </button>
                        <button type="button" className="cc-icon danger" aria-label={`Delete ${item.name}`} title="Delete" onClick={() => setConfirmId(item.id)}>
                          <Trash2 size={15} />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {!visible.length && (
              <tr><td colSpan={5} className="cc-empty">No items match your search.</td></tr>
            )}
          </tbody>
        </table>
      )}

      {editing && (
        <ItemModal item={editing === "new" ? null : editing} kind={current.label}
          onClose={() => setEditing(null)} onSave={save} />
      )}
    </section>
  );
}
