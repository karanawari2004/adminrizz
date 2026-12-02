import {
  ArrowLeft, Building2, ChevronDown, ChevronRight, FileText, Globe, ImagePlus,
  Percent, Plus, ReceiptText, SlidersHorizontal, Upload, X,
} from "lucide-react";
import "./AddClub.css";

export default function AddClub({
  DEFAULT_PRIMARY, DEFAULT_SECONDARY, DEFAULT_ACCENT, MINI_SITE_SECTIONS,
  advancedOpen, closeEditor, editorMode, error, form, handleGalleryDrop,
  handleGalleryUpload, handleLogoUpload, handleNameChange, handleSlugChange,
  handleSubmit, isValidHex, removeGalleryImage, setAdvancedOpen, setDragIndex,
  setForm, updateBilling, updateMiniSite,
}) {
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
                    Configure club identity, brand theme colors, table fees,
                    branding gallery, GST billing, and mini-site pages.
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
              {/* SECTION 1: CLUB IDENTITY & BRANDING */}
              <section className="admin-club-section-card">
                <div className="admin-club-section-head">
                  <div aria-hidden="true" className="admin-club-section-icon">
                    <Building2 size={18} />
                  </div>
                  <div>
                    <h3>Club Identity &amp; Brand Colors</h3>
                    <p>Core public profile, logo, and theme color tokens.</p>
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
                    <label htmlFor="club-status">Status</label>
                    <select
                      id="club-status"
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, status: event.target.value }))
                      }
                      value={form.status}
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
  
                  <div className="admin-club-field">
                    <label>Logo</label>
                    <div className="admin-club-logo-row">
                      <div className="admin-club-logo-preview">
                        {form.logo?.url ? (
                          <img alt="Club logo preview" src={form.logo.url} />
                        ) : (
                          <span>No Image</span>
                        )}
                      </div>
  
                      <div className="admin-club-logo-controls">
                        <label className="admin-club-upload-btn">
                          <Upload size={15} />
                          Choose File
                          <input
                            accept="image/*"
                            hidden
                            onChange={handleLogoUpload}
                            type="file"
                          />
                        </label>
  
                        {form.logo && (
                          <button
                            className="admin-club-remove-btn"
                            onClick={() =>
                              setForm((prev) => ({ ...prev, logo: null }))
                            }
                            type="button"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                    <small>
                      Upload an image file — it is saved automatically. Use Remove
                      to clear.
                    </small>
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
                          setForm((prev) => ({
                            ...prev,
                            primaryColor: event.target.value,
                          }))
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
                          setForm((prev) => ({
                            ...prev,
                            primaryColor: event.target.value,
                          }))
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
                          setForm((prev) => ({
                            ...prev,
                            secondaryColor: event.target.value,
                          }))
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
                          setForm((prev) => ({
                            ...prev,
                            secondaryColor: event.target.value,
                          }))
                        }
                        placeholder={DEFAULT_SECONDARY}
                        type="text"
                        value={form.secondaryColor}
                      />
                    </div>
                  </div>
                </div>
  
                {/* LIVE THEME PREVIEW STRIP */}
                <div
                  className="admin-club-theme-preview"
                  style={{
                    borderColor: isValidHex(form.primaryColor)
                      ? form.primaryColor
                      : DEFAULT_PRIMARY,
                    backgroundColor: isValidHex(form.secondaryColor)
                      ? form.secondaryColor
                      : DEFAULT_SECONDARY,
                  }}
                >
                  <div>
                    <strong
                      style={{
                        color:
                          form.secondaryColor.toLowerCase() === "#000000"
                            ? "#ffffff"
                            : "#0f172a",
                      }}
                    >
                      Theme Preview: {form.name || "Your Club Name"}
                    </strong>
                    <span>/{form.slug || "club-slug"}</span>
                  </div>
                  <div
                    className="admin-club-preview-pill"
                    style={{
                      backgroundColor: isValidHex(form.primaryColor)
                        ? form.primaryColor
                        : DEFAULT_PRIMARY,
                    }}
                  >
                    Book Table
                  </div>
                </div>
              </section>
  
              {/* SECTION 2: TABLE BOOKING FEES & ADVANCED BRANDING */}
              <section className="admin-club-section-card">
                <div className="admin-club-section-head">
                  <div aria-hidden="true" className="admin-club-section-icon">
                    <Percent size={18} />
                  </div>
                  <div>
                    <h3>Table Booking Fees &amp; Advanced Branding</h3>
                    <p>Fee percentages and optional storefront styling.</p>
                  </div>
                </div>
  
                <div className="admin-club-form-grid">
                  <div className="admin-club-field">
                    <label htmlFor="club-mdr">
                      Table MDR % <b>*</b>
                    </label>
                    <input
                      id="club-mdr"
                      min="0"
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          tableMdr: event.target.value,
                        }))
                      }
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
                        setForm((prev) => ({
                          ...prev,
                          tableGst: event.target.value,
                        }))
                      }
                      step="0.1"
                      type="number"
                      value={form.tableGst}
                    />
                    <small>
                      This GST is already inside the table price. It is not added
                      on top.
                    </small>
                  </div>
                </div>
  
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
                      <div className="admin-club-form-grid">
                        <div className="admin-club-field">
                          <label htmlFor="club-accent">Accent Color</label>
                          <div className="admin-club-color-row">
                            <input
                              aria-label="Pick accent color"
                              className="admin-club-color-picker"
                              onChange={(event) =>
                                setForm((prev) => ({
                                  ...prev,
                                  accentColor: event.target.value,
                                }))
                              }
                              type="color"
                              value={
                                isValidHex(form.accentColor)
                                  ? form.accentColor
                                  : DEFAULT_ACCENT
                              }
                            />
                            <input
                              id="club-accent"
                              onChange={(event) =>
                                setForm((prev) => ({
                                  ...prev,
                                  accentColor: event.target.value,
                                }))
                              }
                              type="text"
                              value={form.accentColor}
                            />
                          </div>
                        </div>
  
                        <div className="admin-club-field">
                          <label htmlFor="club-btn-style">Button Style</label>
                          <select
                            id="club-btn-style"
                            onChange={(event) =>
                              setForm((prev) => ({
                                ...prev,
                                buttonStyle: event.target.value,
                              }))
                            }
                            value={form.buttonStyle}
                          >
                            <option value="Rounded">Rounded</option>
                            <option value="Pill">Pill</option>
                            <option value="Sharp">Sharp</option>
                          </select>
                        </div>
  
                        <div className="admin-club-field admin-club-field-full">
                          <label htmlFor="club-tagline">Public Page Tagline</label>
                          <input
                            id="club-tagline"
                            onChange={(event) =>
                              setForm((prev) => ({
                                ...prev,
                                tagline: event.target.value,
                              }))
                            }
                            placeholder="Short subtitle shown on the public club page"
                            type="text"
                            value={form.tagline}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </section>
  
              {/* SECTION 3: BRANDING GALLERY */}
              <section className="admin-club-section-card">
                <div className="admin-club-section-head">
                  <div aria-hidden="true" className="admin-club-section-icon">
                    <ImagePlus size={18} />
                  </div>
                  <div className="admin-club-section-grow">
                    <h3>Branding Gallery</h3>
                    <p>
                      Up to 10 images on your public club page. Select multiple
                      images at once, or drag to reorder — other photos slide into
                      place as you move one. New images are sent as Base64 on save.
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
  
              {/* SECTION 4: BILLING / INVOICE DETAILS */}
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
                    <small>
                      As on GST registration; can differ from display name.
                    </small>
                  </div>
  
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
                      placeholder="e.g. 27AABCU9603R1ZM"
                      type="text"
                      value={form.billing.gstin}
                    />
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
                      placeholder="e.g. AABCU9603R"
                      type="text"
                      value={form.billing.pan}
                    />
                  </div>
                </div>
              </section>
  
              {/* SECTION 5: MINI-SITE PAGES */}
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
