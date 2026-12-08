import { useState } from "react";
import {
  Building2,
  CheckCircle2,
  LayoutGrid,
  Palette,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import AdminHeading from "../../AdminHeading";
import { formatNumber, useLocaleChange } from "../../locale";
import { clubs as seedClubs } from "../../data";
import "./ClubsPage.css";
import AddClub from "./AddClub";

/* Default brand colors (Almost Black Plum theme) */
const DEFAULT_PRIMARY = "#2a1430";
const DEFAULT_SECONDARY = "#ffffff";
const DEFAULT_ACCENT = "#7a4a78";

const MINI_SITE_SECTIONS = [
  { key: "eventsIntro", label: "Events Page Intro" },
  { key: "ourServices", label: "Our Services" },
  { key: "cancellationRefund", label: "Cancellation & Refund" },
  { key: "termsConditions", label: "Terms & Conditions" },
  { key: "privacyPolicy", label: "Privacy Policy" },
  { key: "contactUs", label: "Contact Us" },
];

function createEmptyMiniSite() {
  return MINI_SITE_SECTIONS.reduce((acc, item) => {
    acc[item.key] = { title: "", content: "" };
    return acc;
  }, {});
}

function toSlug(value) {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function isValidHex(value) {
  return /^#[0-9a-fA-F]{6}$/.test(String(value).trim());
}

const INITIAL_CLUBS = [
  {
    id: "bandra-gymkhana",
    name: "Bandra Gymkhana",
    slug: "bandra-gymkhana",
    status: "Active",
    primaryColor: "#2a1430",
    secondaryColor: "#ffffff",
    accentColor: DEFAULT_PRIMARY,
    buttonStyle: "Rounded",
    tagline: "Iconic members & nightlife destination",
    logo: null,
    tableMdr: "1.75",
    tableGst: "5",
    gallery: [],
    billing: {
      displayName: "Bandra Gymkhana",
      legalName: "Bandra Gymkhana Hospitality Pvt Ltd",
      gstin: "27AABCB1234F1Z5",
      pan: "AABCB1234F",
    },
    miniSite: createEmptyMiniSite(),
  },
  ...seedClubs.map((club, index) => ({
    id: club.slug || `club-${index}`,
    name: club.name,
    slug: club.slug,
    status: "Active",
    primaryColor: index % 2 === 0 ? "#7a4a78" : "#2a1430",
    secondaryColor: index % 2 === 0 ? "#f6eff6" : "#ffffff",
    accentColor: DEFAULT_PRIMARY,
    buttonStyle: "Rounded",
    tagline: "",
    logo: null,
    tableMdr: "1.75",
    tableGst: "5",
    gallery: [],
    billing: {
      displayName: club.name,
      legalName: `${club.name} Hospitality LLP`,
      gstin: "27AAACR5055K1Z2",
      pan: "AAACR5055K",
    },
    miniSite: createEmptyMiniSite(),
  })),
];

function createEmptyForm() {
  return {
    name: "",
    slug: "",
    status: "Active",
    logo: null,
    primaryColor: DEFAULT_PRIMARY,
    secondaryColor: DEFAULT_SECONDARY,
    accentColor: DEFAULT_ACCENT,
    buttonStyle: "Rounded",
    tagline: "",
    tableMdr: "1.75",
    tableGst: "5",
    gallery: [],
    billing: {
      displayName: "",
      legalName: "",
      gstin: "",
      pan: "",
    },
    miniSite: createEmptyMiniSite(),
  };
}

export default function ClubsPage() {
  useLocaleChange();
  const [clubs, setClubs] = useState(INITIAL_CLUBS);
  const [search, setSearch] = useState("");
  const [editorMode, setEditorMode] = useState(null); // "create" | "edit" | null
  const [editingId, setEditingId] = useState(null);
  const [slugEdited, setSlugEdited] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [dragIndex, setDragIndex] = useState(null);
  const [form, setForm] = useState(createEmptyForm);
  const [error, setError] = useState("");
  const [catalogClub, setCatalogClub] = useState(null);

  const query = search.trim().toLowerCase();
  const visibleClubs = clubs.filter((club) =>
    `${club.name} ${club.slug} ${club.status} ${club.primaryColor} ${club.secondaryColor}`
      .toLowerCase()
      .includes(query),
  );

  const activeCount = clubs.filter((c) => c.status === "Active").length;

  const openCreateView = () => {
    setEditorMode("create");
    setEditingId(null);
    setSlugEdited(false);
    setAdvancedOpen(false);
    setForm(createEmptyForm());
    setError("");
  };

  const openEditView = (club) => {
    setEditorMode("edit");
    setEditingId(club.id);
    setSlugEdited(true);
    setAdvancedOpen(false);
    setForm({
      name: club.name,
      slug: club.slug,
      status: club.status,
      logo: club.logo,
      primaryColor: club.primaryColor,
      secondaryColor: club.secondaryColor,
      accentColor: club.accentColor || DEFAULT_PRIMARY,
      buttonStyle: club.buttonStyle || "Rounded",
      tagline: club.tagline || "",
      tableMdr: club.tableMdr ?? "1.75",
      tableGst: club.tableGst ?? "5",
      gallery: [...(club.gallery || [])],
      billing: {
        displayName: club.billing?.displayName || club.name,
        legalName: club.billing?.legalName || "",
        gstin: club.billing?.gstin || "",
        pan: club.billing?.pan || "",
      },
      miniSite: {
        ...createEmptyMiniSite(),
        ...(club.miniSite || {}),
      },
    });
    setError("");
  };

  const closeEditor = () => {
    setEditorMode(null);
    setEditingId(null);
    setError("");
  };

  const handleNameChange = (value) => {
    setForm((prev) => ({
      ...prev,
      name: value,
      slug: slugEdited ? prev.slug : toSlug(value),
      billing: {
        ...prev.billing,
        displayName: editorMode === "create" ? value : prev.billing.displayName,
      },
    }));
    if (error) setError("");
  };

  const handleSlugChange = (value) => {
    setSlugEdited(true);
    setForm((prev) => ({ ...prev, slug: toSlug(value) }));
    if (error) setError("");
  };

  const handleLogoUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({
        ...prev,
        logo: { name: file.name, url: String(reader.result) },
      }));
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  };

  const handleGalleryUpload = (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;

    const remaining = Math.max(0, 10 - form.gallery.length);
    const chosen = files.slice(0, remaining);

    chosen.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        setForm((prev) => {
          if (prev.gallery.length >= 10) return prev;
          return {
            ...prev,
            gallery: [
              ...prev.gallery,
              {
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                name: file.name,
                url: String(reader.result),
              },
            ],
          };
        });
      };
      reader.readAsDataURL(file);
    });

    event.target.value = "";
  };

  const removeGalleryImage = (id) => {
    setForm((prev) => ({
      ...prev,
      gallery: prev.gallery.filter((img) => img.id !== id),
    }));
  };

  const handleGalleryDrop = (targetIndex) => {
    if (dragIndex === null || dragIndex === targetIndex) return;
    setForm((prev) => {
      const next = [...prev.gallery];
      const [moved] = next.splice(dragIndex, 1);
      next.splice(targetIndex, 0, moved);
      return { ...prev, gallery: next };
    });
    setDragIndex(null);
  };

  const updateBilling = (field, value) => {
    setForm((prev) => ({
      ...prev,
      billing: { ...prev.billing, [field]: value },
    }));
    if (error) setError("");
  };

  const updateMiniSite = (sectionKey, field, value) => {
    setForm((prev) => ({
      ...prev,
      miniSite: {
        ...prev.miniSite,
        [sectionKey]: {
          ...prev.miniSite[sectionKey],
          [field]: value,
        },
      },
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const name = form.name.trim();
    const slug = toSlug(form.slug || name);

    if (!name) {
      setError("Club Name is required.");
      return;
    }
    if (!slug) {
      setError("URL Slug is required.");
      return;
    }
    if (!isValidHex(form.primaryColor) || !isValidHex(form.secondaryColor)) {
      setError(
        "Primary Color and Secondary Color must be valid 6-digit hex codes (e.g. #2a1430).",
      );
      return;
    }
    if (form.tableMdr === "" || form.tableGst === "") {
      setError("Table MDR % and Table GST % are required.");
      return;
    }
    if (!form.billing.legalName.trim()) {
      setError("Legal Business Name is required in Billing / Invoice Details.");
      return;
    }
    if (!form.billing.gstin.trim()) {
      setError("GSTIN is required in Billing / Invoice Details.");
      return;
    }
    if (!form.billing.pan.trim()) {
      setError("PAN is required in Billing / Invoice Details.");
      return;
    }

    const duplicateSlug = clubs.some(
      (club) => club.id !== editingId && club.slug === slug,
    );
    if (duplicateSlug) {
      setError(`A club with URL slug "${slug}" already exists.`);
      return;
    }

    const payload = {
      id: editingId || `${slug}-${Date.now()}`,
      name,
      slug,
      status: form.status,
      logo: form.logo,
      primaryColor: form.primaryColor,
      secondaryColor: form.secondaryColor,
      accentColor: form.accentColor,
      buttonStyle: form.buttonStyle,
      tagline: form.tagline.trim(),
      tableMdr: form.tableMdr,
      tableGst: form.tableGst,
      gallery: form.gallery,
      billing: {
        displayName: form.billing.displayName.trim() || name,
        legalName: form.billing.legalName.trim(),
        gstin: form.billing.gstin.trim().toUpperCase(),
        pan: form.billing.pan.trim().toUpperCase(),
      },
      miniSite: form.miniSite,
    };

    if (editorMode === "create") {
      setClubs((prev) => [payload, ...prev]);
    } else {
      setClubs((prev) =>
        prev.map((club) => (club.id === editingId ? payload : club)),
      );
    }

    closeEditor();
  };

  const handleDelete = (id) => {
    setClubs((prev) => prev.filter((club) => club.id !== id));
  };

  return (
    <div className="admin-clubs-page">
      <AdminHeading
        parent="Club Management"
        section="Events"
        title="Club Management"
      />

      {!editorMode ? (
        <>
          {/* SUMMARY CARDS */}
          <div className="admin-clubs-stats">
            <div className="admin-club-stat-card">
              <div aria-hidden="true" className="admin-club-stat-icon">
                <Building2 size={20} />
              </div>
              <div className="admin-club-stat-info">
                <div className="admin-club-stat-label">Total Clubs</div>
                <strong>{clubs.length}</strong>
              </div>
            </div>

            <div className="admin-club-stat-card">
              <div aria-hidden="true" className="admin-club-stat-icon">
                <CheckCircle2 size={20} />
              </div>
              <div className="admin-club-stat-info">
                <div className="admin-club-stat-label">Active Partners</div>
                <strong>{formatNumber(activeCount)}</strong>
              </div>
            </div>

            <div className="admin-club-stat-card">
              <div aria-hidden="true" className="admin-club-stat-icon">
                <Palette size={20} />
              </div>
              <div className="admin-club-stat-info">
                <div className="admin-club-stat-label">Branded Themes</div>
                <strong>{clubs.length}</strong>
              </div>
            </div>
          </div>

          {/* TOOLBAR */}
          <div className="admin-clubs-toolbar">
            <div className="admin-clubs-search">
              <Search aria-hidden="true" size={17} />
              <input
                aria-label="Search Clubs"
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search Clubs..."
                type="text"
                value={search}
              />
            </div>

            <button
              className="admin-primary-button"
              onClick={openCreateView}
              type="button"
            >
              <Plus size={16} />
              Add Club
            </button>
          </div>

          {/* CLUBS TABLE */}
          <div className="admin-table-card">
            <table className="admin-table admin-clubs-table">
              <thead>
                <tr>
                  <th>
                    <div className="admin-clubs-th">
                      <Building2 aria-hidden="true" size={15} />
                      Club Name
                      <span className="admin-count">{clubs.length}</span>
                    </div>
                  </th>
                  <th>URL Slug</th>
                  <th>Status</th>
                  <th>Colors</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {visibleClubs.map((club) => (
                  <tr key={club.id}>
                    <td>
                      <div className="admin-club-name-cell">
                        {club.logo?.url ? (
                          <img
                            alt={`${club.name} logo`}
                            className="admin-club-avatar-img"
                            src={club.logo.url}
                          />
                        ) : (
                          <div aria-hidden="true" className="admin-club-avatar">
                            {club.name.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <strong>{club.name}</strong>
                          {club.tagline && (
                            <div className="admin-club-subline">{club.tagline}</div>
                          )}
                        </div>
                      </div>
                    </td>

                    <td>
                      <code className="admin-club-slug">{club.slug}</code>
                    </td>

                    <td>
                      <div
                        className={`admin-club-status-pill ${
                          club.status === "Active" ? "is-active" : "is-inactive"
                        }`}
                      >
                        <i aria-hidden="true" />
                        {club.status}
                      </div>
                    </td>

                    <td>
                      <div className="admin-club-colors-cell">
                        <div
                          className="admin-color-swatch"
                          style={{ backgroundColor: club.primaryColor }}
                          title={`Primary color: ${club.primaryColor}`}
                        />
                        <div
                          className="admin-color-swatch"
                          style={{ backgroundColor: club.secondaryColor }}
                          title={`Secondary color: ${club.secondaryColor}`}
                        />
                      </div>
                    </td>

                    <td>
                      <div className="admin-club-actions">
                        <button
                          aria-label={`Edit ${club.name}`}
                          className="admin-icon-action"
                          onClick={() => openEditView(club)}
                          title={`Edit ${club.name}`}
                          type="button"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          className="admin-catalog-action-btn"
                          onClick={() => setCatalogClub(club)}
                          type="button"
                        >
                          <LayoutGrid size={14} />
                          Catalog
                        </button>

                        <button
                          aria-label={`Delete ${club.name}`}
                          className="admin-icon-action delete"
                          onClick={() => handleDelete(club.id)}
                          title={`Delete ${club.name}`}
                          type="button"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {visibleClubs.length === 0 && (
                  <tr>
                    <td className="admin-empty-row" colSpan={5}>
                      No clubs match your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        /* =====================================================
           CREATE / EDIT CLUB WORKSPACE
        ===================================================== */
        <AddClub
          DEFAULT_PRIMARY={DEFAULT_PRIMARY}
          DEFAULT_SECONDARY={DEFAULT_SECONDARY}
          DEFAULT_ACCENT={DEFAULT_ACCENT}
          MINI_SITE_SECTIONS={MINI_SITE_SECTIONS}
          advancedOpen={advancedOpen}
          closeEditor={closeEditor}
          editorMode={editorMode}
          error={error}
          form={form}
          handleGalleryDrop={handleGalleryDrop}
          handleGalleryUpload={handleGalleryUpload}
          handleLogoUpload={handleLogoUpload}
          handleNameChange={handleNameChange}
          handleSlugChange={handleSlugChange}
          handleSubmit={handleSubmit}
          isValidHex={isValidHex}
          removeGalleryImage={removeGalleryImage}
          setAdvancedOpen={setAdvancedOpen}
          setDragIndex={setDragIndex}
          setForm={setForm}
          updateBilling={updateBilling}
          updateMiniSite={updateMiniSite}
        />
      )}

      {/* CLUB CATALOG OVERVIEW MODAL */}
      {catalogClub && (
        <div
          className="admin-club-modal-overlay"
          onClick={() => setCatalogClub(null)}
          role="presentation"
        >
          <section
            aria-labelledby="club-catalog-title"
            aria-modal="true"
            className="admin-club-modal"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <div className="admin-club-modal-head">
              <div className="admin-club-modal-title">
                <div aria-hidden="true" className="admin-club-section-icon">
                  <LayoutGrid size={18} />
                </div>
                <div>
                  <h2 id="club-catalog-title">{catalogClub.name} — Catalog</h2>
                  <p>Slug: /{catalogClub.slug}</p>
                </div>
              </div>

              <button
                aria-label="Close catalog overview"
                className="admin-club-modal-close"
                onClick={() => setCatalogClub(null)}
                type="button"
              >
                <X size={18} />
              </button>
            </div>

            <div className="admin-club-modal-body">
              <div className="admin-club-catalog-grid">
                <div className="admin-club-catalog-item">
                  <span>Brand Colors</span>
                  <div className="admin-club-colors-cell">
                    <div
                      className="admin-color-swatch"
                      style={{ backgroundColor: catalogClub.primaryColor }}
                    />
                    <div
                      className="admin-color-swatch"
                      style={{ backgroundColor: catalogClub.secondaryColor }}
                    />
                  </div>
                </div>

                <div className="admin-club-catalog-item">
                  <span>Table Fees</span>
                  <strong>
                    MDR {catalogClub.tableMdr}% · GST {catalogClub.tableGst}%
                  </strong>
                </div>

                <div className="admin-club-catalog-item">
                  <span>Legal Entity</span>
                  <strong>
                    {catalogClub.billing?.legalName || catalogClub.name}
                  </strong>
                </div>

                <div className="admin-club-catalog-item">
                  <span>GSTIN / PAN</span>
                  <strong>
                    {catalogClub.billing?.gstin || "—"} /{" "}
                    {catalogClub.billing?.pan || "—"}
                  </strong>
                </div>

                <div className="admin-club-catalog-item">
                  <span>Branding Gallery</span>
                  <strong>{catalogClub.gallery?.length || 0} / 10 Images</strong>
                </div>

                <div className="admin-club-catalog-item">
                  <span>Mini-site Pages</span>
                  <strong>
                    {
                      MINI_SITE_SECTIONS.filter(
                        (s) =>
                          catalogClub.miniSite?.[s.key]?.title ||
                          catalogClub.miniSite?.[s.key]?.content,
                      ).length
                    }{" "}
                    / {MINI_SITE_SECTIONS.length} Configured
                  </strong>
                </div>
              </div>
            </div>

            <div className="admin-club-modal-footer">
              <button
                className="admin-club-cancel-btn"
                onClick={() => setCatalogClub(null)}
                type="button"
              >
                Close
              </button>
              <button
                className="admin-primary-button"
                onClick={() => {
                  const target = catalogClub;
                  setCatalogClub(null);
                  openEditView(target);
                }}
                type="button"
              >
                <Pencil size={15} />
                Edit Club
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
