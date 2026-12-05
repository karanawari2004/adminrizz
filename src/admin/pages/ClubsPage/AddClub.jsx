import { useRef } from "react";
import {
  ArrowLeft, Building2, ChevronDown, ChevronRight, FileText, Globe, ImagePlus,
  Plus, ReceiptText, SlidersHorizontal, X,
} from "lucide-react";
import "./AddClub.css";

const COLOR_PRESETS = [
  "#000000", "#ffffff", "#e53e3e", "#dd6b20", "#d69e2e",
  "#38a169", "#3182ce", "#805ad5", "#718096",
];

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
    <div className="admin-club-field admin-club-field-full">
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
        <span>{percent}%</span>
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
      <small>
        How strong the image appears on the public site (0% = invisible, 100% =
        full). Stored as a decimal 0–1 for CSS.
      </small>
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
  const logoInputRef = useRef(null);

  const updateField = (key, value) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const removeLogo = () => {
    updateField("logo", null);
    if (logoInputRef.current) logoInputRef.current.value = "";
  };

  return (
    <form className="admin-club-editor" noValidate onSubmit={handleSubmit}>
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
              Configure club identity, brand theme colors, table fees, branding
              gallery, GST billing, and mini-site pages.
            </p>
          </div>
        </div>

        <div className="admin-club-editor-top-actions">
          <button
            className="admin-club-cancel-btn"
            onClick={closeEditor}
            type="button"
          >
            Cancel
          </button>
          <button className="admin-primary-button" type="submit">
            <Plus size={16} />
            {editorMode === "create" ? "Create Club" : "Save Club"}
          </button>
        </div>
      </div>

      {error && (
        <div className="admin-club-error-banner" role="alert">
          {error}
        </div>
      )}

      <div className="admin-club-editor-grid">
        {/* SECTION 1: CLUB IDENTITY, BRANDING & TABLE FEES */}
        <section className="admin-club-section-card">
          <div className="admin-club-section-head">
            <div aria-hidden="true" className="admin-club-section-icon">
              <Building2 size={18} />
            </div>
            <div>
              <h3>Club Identity &amp; Brand Colors</h3>
              <p>Core public profile, logo, theme colors, and table fees.</p>
            </div>
          </div>

          <div className="admin-club-form-grid">
            <div className="admin-club-field">
              <label htmlFor="club-name">
                Club Name <b>*</b>
              </label>
              <input
                id="club-name"
                onChange={(event) => handleNameChange(event.target.value)}
                placeholder="e.g. Bandra Gymkhana"
                type="text"
                value={form.name}
              />
            </div>

            <div className="admin-club-field">
              <label htmlFor="club-slug">
                URL Slug <b>*</b>
              </label>
              <input
                id="club-slug"
                onChange={(event) => handleSlugChange(event.target.value)}
                placeholder="e.g. bandra-gymkhana"
                type="text"
                value={form.slug}
              />
              <small>
                Public URL preview: /clubs/{form.slug || "your-club-slug"}
              </small>
            </div>

            <div className="admin-club-field">
              <label htmlFor="club-logo">Logo</label>
              <small>
                Upload an image file — it is saved automatically. Use Remove to
                clear.
              </small>
              <div className="admin-club-logo-row">
                <div className="admin-club-logo-preview">
                  {form.logo?.url ? (
                    <img alt="Club logo preview" src={form.logo.url} />
                  ) : (
                    <span>No Image</span>
                  )}
                </div>

                <div className="admin-club-logo-controls">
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
                  value={
                    isValidHex(form.primaryColor)
                      ? form.primaryColor
                      : DEFAULT_PRIMARY
                  }
                />
                <input
                  id="club-primary-hex"
                  onChange={(event) =>
                    updateField("primaryColor", event.target.value)
                  }
                  placeholder={DEFAULT_PRIMARY}
                  type="text"
                  value={form.primaryColor}
                />
              </div>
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
                  value={
                    isValidHex(form.secondaryColor)
                      ? form.secondaryColor
                      : DEFAULT_SECONDARY
                  }
                />
                <input
                  id="club-secondary-hex"
                  onChange={(event) =>
                    updateField("secondaryColor", event.target.value)
                  }
                  placeholder={DEFAULT_SECONDARY}
                  type="text"
                  value={form.secondaryColor}
                />
              </div>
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

          {/* TABLE BOOKING FEES */}
          <div className="admin-club-fees-box">
            <h4>Table Booking Fees</h4>

            <div className="admin-club-form-grid admin-club-fees-grid">
              <div className="admin-club-field">
                <label htmlFor="club-mdr">
                  Table MDR % <b>*</b>
                </label>
                <input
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
                <small>
                  This percent applies to every table booking for this club.
                </small>
              </div>

              <div className="admin-club-field">
                <label htmlFor="club-gst">
                  Table GST % (Included In Table Price) <b>*</b>
                </label>
                <input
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
                <small>
                  This GST is already inside the table price. It is not added on
                  top.
                </small>
              </div>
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
                Advanced Branding
              </div>
              {advancedOpen ? (
                <ChevronDown size={17} />
              ) : (
                <ChevronRight size={17} />
              )}
            </button>

            {advancedOpen && (
              <div className="admin-club-accordion-body">
                <p className="admin-club-adv-note">
                  Optional fields sent with full club update (PUT /club/update).
                </p>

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
                  </div>
                  <ColorField
                    id="club-btn-text-color"
                    isValidHex={isValidHex}
                    label="Button Text Color"
                    onChange={(value) => updateField("buttonTextColor", value)}
                    value={form.buttonTextColor}
                  />
                  <div className="admin-club-field">
                    <label htmlFor="club-btn-radius">Button Border Radius</label>
                    <input
                      id="club-btn-radius"
                      onChange={(event) =>
                        updateField("buttonRadius", event.target.value)
                      }
                      type="text"
                      value={form.buttonRadius || ""}
                    />
                  </div>
                  <ColorField
                    id="club-btn-hover-color"
                    isValidHex={isValidHex}
                    label="Button Hover Color"
                    onChange={(value) => updateField("buttonHoverColor", value)}
                    value={form.buttonHoverColor}
                  />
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

        {/* SECTION 2: BRANDING GALLERY */}
        <section className="admin-club-section-card">
          <div className="admin-club-section-head">
            <div aria-hidden="true" className="admin-club-section-icon">
              <ImagePlus size={18} />
            </div>
            <div className="admin-club-section-grow">
              <h3>Branding Gallery</h3>
              <p>
                Up to 10 images on your public club page. Select multiple images
                at once, or drag to reorder — other photos slide into place as
                you move one. New images are sent as Base64
                on save (existing images keep their https URL).
              </p>
            </div>
            <div className="admin-club-gallery-count">
              {form.gallery.length} / 10 Images
            </div>
          </div>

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
              disabled={form.gallery.length >= 10}
              hidden
              multiple
              onChange={handleGalleryUpload}
              type="file"
            />
          </label>
        </section>

        {/* SECTION 3: BILLING / INVOICE DETAILS */}
        <section className="admin-club-section-card">
          <div className="admin-club-section-head">
            <div aria-hidden="true" className="admin-club-section-icon">
              <ReceiptText size={18} />
            </div>
            <div>
              <h3>
                Billing / Invoice Details <b>*</b>
              </h3>
              <p>
                Required for GST invoices sent to customers after ticket
                purchase. Not shown on your public club website.
              </p>
            </div>
          </div>

          <div className="admin-club-form-grid">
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
              <small>Set at club creation; cannot be changed here.</small>
            </div>

            <div className="admin-club-field">
              <label htmlFor="billing-legal-name">
                Legal Business Name <b>*</b>
              </label>
              <input
                id="billing-legal-name"
                onChange={(event) =>
                  updateBilling("legalName", event.target.value)
                }
                placeholder="Registered legal name"
                type="text"
                value={form.billing.legalName}
              />
              <small>As on GST registration; can differ from display name.</small>
            </div>

            <div className="admin-club-form-grid admin-club-pair-grid admin-club-field-full">
              <div className="admin-club-field">
                <label htmlFor="billing-gstin">
                  GSTIN <b>*</b>
                </label>
                <input
                  id="billing-gstin"
                  maxLength={15}
                  onChange={(event) =>
                    updateBilling("gstin", event.target.value.toUpperCase())
                  }
                  type="text"
                  value={form.billing.gstin}
                />
                <small>15 characters, uppercase.</small>
              </div>

              <div className="admin-club-field">
                <label htmlFor="billing-pan">
                  PAN <b>*</b>
                </label>
                <input
                  id="billing-pan"
                  maxLength={10}
                  onChange={(event) =>
                    updateBilling("pan", event.target.value.toUpperCase())
                  }
                  type="text"
                  value={form.billing.pan}
                />
                <small>10 characters, uppercase.</small>
              </div>
            </div>

            <div className="admin-club-field admin-club-field-full">
              <label htmlFor="billing-address">
                Registered Address <b>*</b>
              </label>
              <textarea
                id="billing-address"
                onChange={(event) =>
                  updateBilling("address", event.target.value)
                }
                rows={4}
                value={form.billing.address || ""}
              />
            </div>

            <div className="admin-club-field admin-club-field-full">
              <label htmlFor="billing-state">
                State <b>*</b>
              </label>
              <input
                id="billing-state"
                onChange={(event) => updateBilling("state", event.target.value)}
                placeholder="e.g. Maharashtra"
                type="text"
                value={form.billing.state || ""}
              />
              <small>Place of supply for GST invoices.</small>
            </div>
          </div>
        </section>

        {/* ACTIVE / INACTIVE */}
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

        {/* SECTION 4: MINI-SITE PAGES */}
        <section className="admin-club-section-card">
          <div className="admin-club-section-head">
            <div aria-hidden="true" className="admin-club-section-icon">
              <Globe size={18} />
            </div>
            <div>
              <h3>Mini-site Pages</h3>
              <p>
                Customize public page titles and content for this club&apos;s
                microsite.
              </p>
            </div>
          </div>

          <div className="admin-club-minisite-grid">
            {MINI_SITE_SECTIONS.map((page) => (
              <div className="admin-club-minisite-card" key={page.key}>
                <div className="admin-club-minisite-head">
                  <FileText aria-hidden="true" size={15} />
                  <strong>{page.label}</strong>
                </div>

                <input
                  aria-label={`${page.label} Page Title`}
                  onChange={(event) =>
                    updateMiniSite(page.key, "title", event.target.value)
                  }
                  placeholder="Page Title"
                  type="text"
                  value={form.miniSite[page.key]?.title || ""}
                />

                <textarea
                  aria-label={`${page.label} Page Content`}
                  onChange={(event) =>
                    updateMiniSite(page.key, "content", event.target.value)
                  }
                  placeholder="Page Content"
                  rows={4}
                  value={form.miniSite[page.key]?.content || ""}
                />
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="admin-club-editor-footer">
        <button
          className="admin-club-cancel-btn"
          onClick={closeEditor}
          type="button"
        >
          Cancel
        </button>
        <button className="admin-primary-button" type="submit">
          <Plus size={16} />
          {editorMode === "create" ? "Create Club" : "Save Club"}
        </button>
      </div>
    </form>
  );
}
