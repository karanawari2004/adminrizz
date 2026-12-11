import { useRef, useState } from "react";
import {
  ArrowLeft, Building2, ChevronDown, ChevronRight, Globe, ImagePlus,
  Plus, ReceiptText, SlidersHorizontal, X,
} from "lucide-react";
import { formatNumber, useLocaleChange } from "../../locale";
import "./AddClub.css";

const COLOR_PRESETS = [
  "#000000", "#ffffff", "#e53e3e", "#dd6b20", "#d69e2e",
  "#38a169", "#3182ce", "#805ad5", "#718096",
];

/* First two digits of a GSTIN are the state code */
const GST_STATES = {
  "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab",
  "04": "Chandigarh", "05": "Uttarakhand", "06": "Haryana", "07": "Delhi",
  "08": "Rajasthan", "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim",
  "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur",
  "15": "Mizoram", "16": "Tripura", "17": "Meghalaya", "18": "Assam",
  "19": "West Bengal", "20": "Jharkhand", "21": "Odisha",
  "22": "Chhattisgarh", "23": "Madhya Pradesh", "24": "Gujarat",
  "26": "Dadra and Nagar Haveli and Daman and Diu", "27": "Maharashtra",
  "29": "Karnataka", "30": "Goa", "31": "Lakshadweep", "32": "Kerala",
  "33": "Tamil Nadu", "34": "Puducherry",
  "35": "Andaman and Nicobar Islands", "36": "Telangana",
  "37": "Andhra Pradesh", "38": "Ladakh",
};

function ColorField({ id, label, value = "", isValidHex, onChange }) {
  return (
    <div className="admin-club-field">
      <label htmlFor={id}>{label}</label>
      <div className="admin-club-swatches">
        {COLOR_PRESETS.map((color) => (
          <button
            aria-label={`${label} ${color}`}
            aria-pressed={value.toLowerCase() === color}
            className="admin-club-swatch"
            key={color}
            onClick={() => onChange(color)}
            style={{ background: color }}
            type="button"
          />
        ))}
      </div>
      <div className="admin-club-color-row">
        <input
          aria-label={`Pick ${label}`}
          className="admin-club-color-picker"
          onChange={(event) => onChange(event.target.value)}
          type="color"
          value={isValidHex(value) ? value : "#000000"}
        />
        <input
          id={id}
          onChange={(event) => onChange(event.target.value)}
          placeholder="#RRGGBB"
          type="text"
          value={value}
        />
      </div>
    </div>
  );
}

function BackgroundField({ id, label, image, opacity = 1, onImage, onOpacity }) {
  const inputRef = useRef(null);
  const percent = Math.round(opacity * 100);

  const handleFile = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onImage({ name: file.name, url: reader.result });
    reader.readAsDataURL(file);
  };

  const handleRemove = () => {
    onImage(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="admin-club-field">
      <label htmlFor={id}>{label}</label>
      <div className="admin-club-bg-preview">
        {image?.url ? (
          <img alt={`${label} preview`} src={image.url} />
        ) : (
          <span>No Image</span>
        )}
      </div>
      <input
        accept="image/*"
        className="admin-club-file-input"
        id={id}
        onChange={handleFile}
        ref={inputRef}
        type="file"
      />
      {image && (
        <button
          className="admin-club-remove-btn admin-club-bg-remove"
          onClick={handleRemove}
          type="button"
        >
          Remove
        </button>
      )}

      <div className="admin-club-opacity-head">
        <label htmlFor={`${id}-opacity`}>Background Opacity</label>
        <span>{formatNumber(percent)}%</span>
      </div>
      <input
        className="admin-club-range"
        id={`${id}-opacity`}
        max="100"
        min="0"
        onChange={(event) => onOpacity(Number(event.target.value) / 100)}
        type="range"
        value={percent}
      />
      <small>0% hides the image, 100% shows it fully.</small>
    </div>
  );
}

function SectionHead({ icon: Icon, title, text, children }) {
  return (
    <div className="admin-club-section-head">
      <div aria-hidden="true" className="admin-club-section-icon">
        <Icon size={18} />
      </div>
      <div className="admin-club-section-grow">
        <h3>{title}</h3>
        <p>{text}</p>
      </div>
      {children}
    </div>
  );
}

export default function AddClub({
  DEFAULT_PRIMARY, DEFAULT_SECONDARY, MINI_SITE_SECTIONS,
  advancedOpen, closeEditor, editorMode, error, form, handleGalleryDrop,
  handleGalleryUpload, handleLogoUpload, handleNameChange, handleSlugChange,
  handleSubmit, isValidHex, removeGalleryImage, setAdvancedOpen, setDragIndex,
  setForm, updateBilling, updateMiniSite,
}) {
  useLocaleChange();
  const logoInputRef = useRef(null);
  const [tried, setTried] = useState(false);
  const [pageKey, setPageKey] = useState(MINI_SITE_SECTIONS[0]?.key);

  const updateField = (key, value) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const removeLogo = () => {
    updateField("logo", null);
    if (logoInputRef.current) logoInputRef.current.value = "";
  };

  /* ---- required fields: drives the counter, ticks and highlights ---- */
  const isEmpty = (value) => String(value ?? "").trim() === "";

  const required = [
    [1, "club-name", form.name],
    [1, "club-slug", form.slug],
    [1, "club-primary-hex", form.primaryColor],
    [1, "club-secondary-hex", form.secondaryColor],
    [2, "club-mdr", form.tableMdr],
    [2, "club-gst", form.tableGst],
    [2, "billing-legal-name", form.billing.legalName],
    [2, "billing-gstin", form.billing.gstin],
    [2, "billing-pan", form.billing.pan],
    [2, "billing-address", form.billing.address],
    [2, "billing-state", form.billing.state],
  ];
  const missing = required.filter(([, , value]) => isEmpty(value));
  const missingIds = new Set(missing.map(([, id]) => id));

  const invalid = (id) => (tried && missingIds.has(id) ? true : undefined);
  const requiredNote = (id) =>
    invalid(id) && (
      <small className="admin-club-required">This field is required.</small>
    );

  const sectionDone = {
    1: !missing.some(([section]) => section === 1),
    2: !missing.some(([section]) => section === 2),
    3: form.gallery.length > 0,
    4: MINI_SITE_SECTIONS.some(
      ({ key }) => form.miniSite[key]?.title || form.miniSite[key]?.content,
    ),
  };

  const jumpTo = (id) =>
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });

  const onSubmit = (event) => {
    setTried(true);
    handleSubmit(event);
    if (missing.length) {
      const field = document.getElementById(missing[0][1]);
      field?.scrollIntoView({ behavior: "smooth", block: "center" });
      field?.focus({ preventScroll: true });
    }
  };

  const handleGstinChange = (raw) => {
    const gstin = raw.toUpperCase();
    updateBilling("gstin", gstin);

    const patch = {};
    if (gstin.length >= 12) patch.pan = gstin.slice(2, 12);
    if (GST_STATES[gstin.slice(0, 2)]) patch.state = GST_STATES[gstin.slice(0, 2)];

    if (Object.keys(patch).length) {
      setForm((prev) => ({ ...prev, billing: { ...prev.billing, ...patch } }));
    }
  };

  const primary = isValidHex(form.primaryColor)
    ? form.primaryColor
    : DEFAULT_PRIMARY;
  const secondary = isValidHex(form.secondaryColor)
    ? form.secondaryColor
    : DEFAULT_SECONDARY;

  const gstRate = Number(form.tableGst) || 0;
  const mdrRate = Number(form.tableMdr) || 0;

  const activePage =
    MINI_SITE_SECTIONS.find((page) => page.key === pageKey) ||
    MINI_SITE_SECTIONS[0];

  const submitLabel = editorMode === "create" ? "Create Club" : "Save Club";

  const steps = [
    [1, "Basics", "Required"],
    [2, "Fees & Billing", "Required"],
    [3, "Gallery", "Optional"],
    [4, "Mini-site Pages", "Optional"],
  ];

  return (
    <form className="admin-club-editor" noValidate onSubmit={onSubmit}>
      <div className="admin-club-editor-header">
        <div className="admin-club-editor-title">
          <button
            className="admin-club-back-btn"
            onClick={closeEditor}
            type="button"
          >
            <ArrowLeft size={16} />
            Back to Clubs
          </button>

          <div>
            <h2>
              {editorMode === "create"
                ? "Create Club"
                : `Edit Club — ${form.name || "Club"}`}
            </h2>
            <p>
              Basics and billing are required. Gallery and mini-site pages are
              optional.
            </p>
          </div>
        </div>
      </div>

      <nav aria-label="Form sections" className="admin-club-steps">
        {steps.map(([number, label, note]) => (
          <button
            className={`admin-club-step${sectionDone[number] ? " is-done" : ""}`}
            key={number}
            onClick={() => jumpTo(`club-section-${number}`)}
            type="button"
          >
            <span className="admin-club-step-mark">
              {sectionDone[number] ? "✓" : number}
            </span>
            <span>
              <strong>{label}</strong>
              <small>{note}</small>
            </span>
          </button>
        ))}
      </nav>

      {error && (
        <div className="admin-club-error-banner" role="alert">
          {error}
        </div>
      )}

      <div className="admin-club-layout">
        <div className="admin-club-editor-grid">
          {/* SECTION 1: BASICS & BRANDING */}
          <section className="admin-club-section-card" id="club-section-1">
            <SectionHead
              icon={Building2}
              text="Public profile, logo and theme colors."
              title="Club Identity & Brand Colors"
            />

            <div className="admin-club-form-grid">
              <div className="admin-club-field">
                <label htmlFor="club-name">
                  Club Name <b>*</b>
                </label>
                <input
                  aria-invalid={invalid("club-name")}
                  id="club-name"
                  onChange={(event) => handleNameChange(event.target.value)}
                  placeholder="e.g. Bandra Gymkhana"
                  type="text"
                  value={form.name}
                />
                {requiredNote("club-name")}
              </div>

              <div className="admin-club-field">
                <label htmlFor="club-slug">
                  URL Slug <b>*</b>
                </label>
                <input
                  aria-invalid={invalid("club-slug")}
                  id="club-slug"
                  onChange={(event) => handleSlugChange(event.target.value)}
                  placeholder="e.g. bandra-gymkhana"
                  type="text"
                  value={form.slug}
                />
                <small>
                  Public URL preview: /clubs/{form.slug || "your-club-slug"}
                </small>
                {requiredNote("club-slug")}
              </div>

              <div className="admin-club-field admin-club-field-full">
                <label htmlFor="club-logo">Club Logo</label>
                <div className="admin-club-header-logo">
                  <div className="admin-club-logo-preview">
                    {form.logo?.url ? (
                      <img alt="Club logo preview" src={form.logo.url} />
                    ) : (
                      <span>No Image</span>
                    )}
                  </div>
                  <div className="admin-club-header-logo-controls">
                    <input
                      accept="image/*"
                      className="admin-club-file-input"
                      id="club-logo"
                      onChange={handleLogoUpload}
                      ref={logoInputRef}
                      type="file"
                    />
                    {form.logo && (
                      <button
                        className="admin-club-remove-btn"
                        onClick={removeLogo}
                        type="button"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="admin-club-field">
                <label htmlFor="club-primary-hex">
                  Primary Color <b>*</b>
                </label>
                <div className="admin-club-color-row">
                  <input
                    aria-label="Pick primary color"
                    className="admin-club-color-picker"
                    onChange={(event) =>
                      updateField("primaryColor", event.target.value)
                    }
                    type="color"
                    value={primary}
                  />
                  <input
                    aria-invalid={invalid("club-primary-hex")}
                    id="club-primary-hex"
                    onChange={(event) =>
                      updateField("primaryColor", event.target.value)
                    }
                    placeholder={DEFAULT_PRIMARY}
                    type="text"
                    value={form.primaryColor}
                  />
                </div>
                {requiredNote("club-primary-hex")}
              </div>

              <div className="admin-club-field">
                <label htmlFor="club-secondary-hex">
                  Secondary Color <b>*</b>
                </label>
                <div className="admin-club-color-row">
                  <input
                    aria-label="Pick secondary color"
                    className="admin-club-color-picker"
                    onChange={(event) =>
                      updateField("secondaryColor", event.target.value)
                    }
                    type="color"
                    value={secondary}
                  />
                  <input
                    aria-invalid={invalid("club-secondary-hex")}
                    id="club-secondary-hex"
                    onChange={(event) =>
                      updateField("secondaryColor", event.target.value)
                    }
                    placeholder={DEFAULT_SECONDARY}
                    type="text"
                    value={form.secondaryColor}
                  />
                </div>
                {requiredNote("club-secondary-hex")}
              </div>

              <div className="admin-club-field admin-club-field-full">
                <label htmlFor="club-theme">Theme (optional)</label>
                <input
                  id="club-theme"
                  onChange={(event) => updateField("theme", event.target.value)}
                  type="text"
                  value={form.theme || ""}
                />
              </div>
            </div>

            {/* ADVANCED BRANDING */}
            <div className="admin-club-accordion">
              <button
                aria-expanded={advancedOpen}
                className="admin-club-accordion-btn"
                onClick={() => setAdvancedOpen((prev) => !prev)}
                type="button"
              >
                <div className="admin-club-accordion-label">
                  <SlidersHorizontal size={16} />
                  Advanced Branding (optional)
                </div>
                {advancedOpen ? (
                  <ChevronDown size={17} />
                ) : (
                  <ChevronRight size={17} />
                )}
              </button>

              {advancedOpen && (
                <div className="admin-club-accordion-body">
                  <div className="admin-club-form-grid admin-club-adv-grid">
                    <div className="admin-club-field admin-club-field-full">
                      <label htmlFor="club-instagram">Instagram URL</label>
                      <input
                        id="club-instagram"
                        onChange={(event) =>
                          updateField("instagramUrl", event.target.value)
                        }
                        placeholder="https://www.instagram.com/yourclub"
                        type="url"
                        value={form.instagramUrl || ""}
                      />
                    </div>
                    <ColorField
                      id="club-accent"
                      isValidHex={isValidHex}
                      label="Accent Color"
                      onChange={(value) => updateField("accentColor", value)}
                      value={form.accentColor}
                    />
                    <ColorField
                      id="club-text-color"
                      isValidHex={isValidHex}
                      label="Text Color"
                      onChange={(value) => updateField("textColor", value)}
                      value={form.textColor}
                    />
                    <ColorField
                      id="club-surface-color"
                      isValidHex={isValidHex}
                      label="Surface Color"
                      onChange={(value) => updateField("surfaceColor", value)}
                      value={form.surfaceColor}
                    />
                    <ColorField
                      id="club-btn-text-color"
                      isValidHex={isValidHex}
                      label="Button Text Color"
                      onChange={(value) => updateField("buttonTextColor", value)}
                      value={form.buttonTextColor}
                    />
                    <ColorField
                      id="club-btn-hover-color"
                      isValidHex={isValidHex}
                      label="Button Hover Color"
                      onChange={(value) => updateField("buttonHoverColor", value)}
                      value={form.buttonHoverColor}
                    />
                    <div className="admin-club-field">
                      <label htmlFor="club-body-font">Body Font Family</label>
                      <input
                        id="club-body-font"
                        onChange={(event) =>
                          updateField("bodyFont", event.target.value)
                        }
                        type="text"
                        value={form.bodyFont || ""}
                      />
                      <label htmlFor="club-btn-radius">
                        Button Border Radius
                      </label>
                      <input
                        id="club-btn-radius"
                        onChange={(event) =>
                          updateField("buttonRadius", event.target.value)
                        }
                        type="text"
                        value={form.buttonRadius || ""}
                      />
                    </div>

                    <div className="admin-club-bg-grid admin-club-field-full">
                      <BackgroundField
                        id="club-page-bg"
                        image={form.pageBackgroundImage}
                        label="Page Background Image"
                        onImage={(value) => updateField("pageBackgroundImage", value)}
                        onOpacity={(value) => updateField("pageBackgroundOpacity", value)}
                        opacity={form.pageBackgroundOpacity}
                      />
                      <BackgroundField
                        id="club-hero-bg"
                        image={form.heroBackgroundImage}
                        label="Hero Background Image"
                        onImage={(value) => updateField("heroBackgroundImage", value)}
                        onOpacity={(value) => updateField("heroBackgroundOpacity", value)}
                        opacity={form.heroBackgroundOpacity}
                      />
                      <BackgroundField
                        id="club-footer-bg"
                        image={form.footerBackgroundImage}
                        label="Footer Background Image"
                        onImage={(value) => updateField("footerBackgroundImage", value)}
                        onOpacity={(value) => updateField("footerBackgroundOpacity", value)}
                        opacity={form.footerBackgroundOpacity}
                      />
                    </div>

                    <div className="admin-club-field admin-club-field-full">
                      <label htmlFor="club-custom-css">Custom CSS</label>
                      <textarea
                        className="admin-club-custom-css"
                        id="club-custom-css"
                        onChange={(event) =>
                          updateField("customCss", event.target.value)
                        }
                        rows={7}
                        spellCheck={false}
                        value={form.customCss || ""}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* SECTION 2: TABLE FEES & BILLING */}
          <section className="admin-club-section-card" id="club-section-2">
            <SectionHead
              icon={ReceiptText}
              text="Used for table bookings and GST invoices. Billing details are not shown on your public website."
              title="Fees & Billing"
            />

            <div className="admin-club-fees-box">
              <h4>Table Booking Fees</h4>
              <div className="admin-club-form-grid admin-club-fees-grid">
                <div className="admin-club-field">
                  <label htmlFor="club-mdr">
                    Table MDR % <b>*</b>
                  </label>
                  <input
                    aria-invalid={invalid("club-mdr")}
                    id="club-mdr"
                    min="0"
                    onChange={(event) =>
                      updateField("tableMdr", event.target.value)
                    }
                    placeholder="1.75"
                    step="0.01"
                    type="number"
                    value={form.tableMdr}
                  />
                  <small>Applies to every table booking for this club.</small>
                  {requiredNote("club-mdr")}
                </div>

                <div className="admin-club-field">
                  <label htmlFor="club-gst">
                    Table GST % (Included In Table Price) <b>*</b>
                  </label>
                  <input
                    aria-invalid={invalid("club-gst")}
                    id="club-gst"
                    min="0"
                    onChange={(event) =>
                      updateField("tableGst", event.target.value)
                    }
                    placeholder="5"
                    step="0.1"
                    type="number"
                    value={form.tableGst}
                  />
                  <small>Already inside the table price, not added on top.</small>
                  {requiredNote("club-gst")}
                </div>
              </div>
              <p className="admin-club-example">
                Example: on a ₹1,000 table, GST inside the price is ₹
                {((1000 * gstRate) / (100 + gstRate)).toFixed(2)} and MDR is ₹
                {(10 * mdrRate).toFixed(2)}.
              </p>
            </div>

            <div className="admin-club-form-grid">
              <div className="admin-club-field">
                <label htmlFor="billing-gstin">
                  GSTIN <b>*</b>
                </label>
                <input
                  aria-invalid={invalid("billing-gstin")}
                  id="billing-gstin"
                  maxLength={15}
                  onChange={(event) => handleGstinChange(event.target.value)}
                  type="text"
                  value={form.billing.gstin}
                />
                <small>15 characters. PAN and State fill in from this.</small>
                {requiredNote("billing-gstin")}
              </div>

              <div className="admin-club-field">
                <label htmlFor="billing-pan">
                  PAN <b>*</b>
                </label>
                <input
                  aria-invalid={invalid("billing-pan")}
                  id="billing-pan"
                  maxLength={10}
                  onChange={(event) =>
                    updateBilling("pan", event.target.value.toUpperCase())
                  }
                  type="text"
                  value={form.billing.pan}
                />
                <small>10 characters, uppercase.</small>
                {requiredNote("billing-pan")}
              </div>

              <div className="admin-club-field">
                <label htmlFor="billing-display-name">Club Display Name</label>
                <input
                  disabled={editorMode === "edit"}
                  id="billing-display-name"
                  onChange={(event) =>
                    updateBilling("displayName", event.target.value)
                  }
                  placeholder="Auto-filled from Club Name"
                  type="text"
                  value={form.billing.displayName}
                />
                <small>Cannot be changed after the club is created.</small>
              </div>

              <div className="admin-club-field">
                <label htmlFor="billing-legal-name">
                  Legal Business Name <b>*</b>
                </label>
                <input
                  aria-invalid={invalid("billing-legal-name")}
                  id="billing-legal-name"
                  onChange={(event) =>
                    updateBilling("legalName", event.target.value)
                  }
                  placeholder="Registered legal name"
                  type="text"
                  value={form.billing.legalName}
                />
                <small>As on GST registration.</small>
                {requiredNote("billing-legal-name")}
              </div>

              <div className="admin-club-field admin-club-field-full">
                <label htmlFor="billing-address">
                  Registered Address <b>*</b>
                </label>
                <textarea
                  aria-invalid={invalid("billing-address")}
                  id="billing-address"
                  onChange={(event) =>
                    updateBilling("address", event.target.value)
                  }
                  rows={3}
                  value={form.billing.address || ""}
                />
                {requiredNote("billing-address")}
              </div>

              <div className="admin-club-field admin-club-field-full">
                <label htmlFor="billing-state">
                  State <b>*</b>
                </label>
                <input
                  aria-invalid={invalid("billing-state")}
                  id="billing-state"
                  onChange={(event) => updateBilling("state", event.target.value)}
                  placeholder="e.g. Maharashtra"
                  type="text"
                  value={form.billing.state || ""}
                />
                <small>Place of supply for GST invoices.</small>
                {requiredNote("billing-state")}
              </div>
            </div>
          </section>

          {/* SECTION 3: BRANDING GALLERY */}
          <section className="admin-club-section-card" id="club-section-3">
            <SectionHead
              icon={ImagePlus}
              text="Up to 10 images for your public club page. Drag to reorder."
              title="Branding Gallery"
            >
              <div className="admin-club-gallery-count">
                {form.gallery.length} / 10 Images
              </div>
            </SectionHead>

            {form.gallery.length > 0 ? (
              <div className="admin-club-gallery-grid">
                {form.gallery.map((img, idx) => (
                  <div
                    className="admin-club-gallery-item"
                    draggable
                    key={img.id}
                    onDragOver={(event) => event.preventDefault()}
                    onDragStart={() => setDragIndex(idx)}
                    onDrop={() => handleGalleryDrop(idx)}
                  >
                    <img alt={img.name} src={img.url} />
                    <button
                      aria-label={`Remove ${img.name}`}
                      className="admin-club-gallery-remove"
                      onClick={() => removeGalleryImage(img.id)}
                      type="button"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="admin-club-gallery-empty">
                No Gallery Images Yet.
              </div>
            )}

            <label
              className={`admin-club-add-images-btn${
                form.gallery.length >= 10 ? " is-disabled" : ""
              }`}
            >
              <ImagePlus size={16} />
              Add Images
              <input
                accept="image/*"
                className="admin-club-visually-hidden"
                disabled={form.gallery.length >= 10}
                multiple
                onChange={handleGalleryUpload}
                type="file"
              />
            </label>
          </section>

          {/* SECTION 4: MINI-SITE PAGES (one page at a time) */}
          <section className="admin-club-section-card" id="club-section-4">
            <SectionHead
              icon={Globe}
              text="Choose a page, then write its title and content."
              title="Mini-site Pages"
            />

            <div className="admin-club-tabs">
              {MINI_SITE_SECTIONS.map((page) => {
                const filled =
                  form.miniSite[page.key]?.title ||
                  form.miniSite[page.key]?.content;

                return (
                  <button
                    aria-pressed={page.key === activePage?.key}
                    className="admin-club-tab"
                    key={page.key}
                    onClick={() => setPageKey(page.key)}
                    type="button"
                  >
                    {filled ? "✓ " : ""}
                    {page.label}
                  </button>
                );
              })}
            </div>

            {activePage && (
              <div className="admin-club-minisite-card" key={activePage.key}>
                <input
                  aria-label={`${activePage.label} Page Title`}
                  onChange={(event) =>
                    updateMiniSite(activePage.key, "title", event.target.value)
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.preventDefault();
                  }}
                  placeholder="Page Title"
                  type="text"
                  value={form.miniSite[activePage.key]?.title || ""}
                />

                <textarea
                  aria-label={`${activePage.label} Page Content`}
                  onChange={(event) =>
                    updateMiniSite(activePage.key, "content", event.target.value)
                  }
                  placeholder="Page Content"
                  rows={7}
                  value={form.miniSite[activePage.key]?.content || ""}
                />
              </div>
            )}
          </section>
        </div>

        {/* LIVE PREVIEW (display only) */}
        <aside aria-label="Live preview" className="admin-club-preview">
          <strong>Live preview</strong>
          <div
            className="admin-club-preview-card"
            style={{ background: primary, color: secondary }}
          >
            <div
              className="admin-club-preview-logo"
              style={{ background: secondary, color: primary }}
            >
              {form.logo?.url ? (
                <img alt="" src={form.logo.url} />
              ) : (
                (form.name || "?").charAt(0).toUpperCase()
              )}
            </div>
            <h4 style={{ color: secondary }}>{form.name || "Your club name"}</h4>
            <span>/clubs/{form.slug || "your-club-slug"}</span>
          </div>
        </aside>
      </div>

      {/* STICKY ACTION BAR */}
      <div className="admin-club-editor-footer">
        <label className="admin-club-toggle">
          <input
            checked={form.status === "Active"}
            onChange={(event) =>
              updateField("status", event.target.checked ? "Active" : "Inactive")
            }
            role="switch"
            type="checkbox"
          />
          <span aria-hidden="true" className="admin-club-toggle-track" />
          Active
        </label>

        <span aria-live="polite" className="admin-club-remaining">
          {missing.length
            ? `${missing.length} required ${missing.length === 1 ? "field" : "fields"} left`
            : "All required fields are filled"}
        </span>

        <button
          className="admin-club-cancel-btn"
          onClick={closeEditor}
          type="button"
        >
          Cancel
        </button>
        <button className="admin-primary-button" type="submit">
          <Plus size={16} />
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
