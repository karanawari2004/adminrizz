import { useEffect, useRef, useState } from "react";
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

function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <small className="admin-club-required" id={`${id}-error`}>
      {message}
    </small>
  );
}

const Star = () => <b aria-hidden="true"> *</b>;

function ColorField({ id, label, value = "", error, isValidHex, onChange }) {
  return (
    <div className="admin-club-field">
      <label htmlFor={id}>{label}<Star /></label>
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
          aria-invalid={error ? true : undefined}
          aria-required="true"
          id={id}
          onChange={(event) => onChange(event.target.value)}
          placeholder="#RRGGBB"
          type="text"
          value={value}
        />
      </div>
      <FieldError id={id} message={error} />
    </div>
  );
}

function BackgroundField({ id, label, image, opacity = 1, error, onImage, onOpacity }) {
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
      <label htmlFor={id}>{label}<Star /></label>
      <div className="admin-club-bg-preview">
        {image?.url ? (
          <img alt={`${label} preview`} src={image.url} />
        ) : (
          <span>No Image</span>
        )}
      </div>
      <input
        accept="image/*"
        aria-invalid={error ? true : undefined}
        aria-required="true"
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
      <FieldError id={id} message={error} />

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

  /* ---- every field is required: drives counters, ticks and messages ---- */
  const [touched, setTouched] = useState({});
  const [pending, setPending] = useState(null);
  const [step, setStep] = useState(1);
  const [checked, setChecked] = useState({});
  const formRef = useRef(null);

  const text = (value) => String(value ?? "").trim();

  const matches = (pattern, message) => (value) =>
    pattern.test(text(value)) ? "" : message;
  const hex = (value) =>
    isValidHex(text(value)) ? "" : "Use a hex colour such as #1A2B3C.";
  const percent = (value) =>
    Number(value) >= 0 && Number(value) <= 100 ? "" : "Enter a value from 0 to 100.";
  const instagram = matches(
    /^https:\/\/(www\.)?instagram\.com\/[^\s]+$/i,
    "Enter a link like https://www.instagram.com/yourclub",
  );

  /* [section, id, label, value, format check] */
  const fields = [
    [1, "club-name", "Club Name", form.name],
    [1, "club-slug", "URL Slug", form.slug,
      matches(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens.")],
    [1, "club-logo", "Club Logo", form.logo],
    [1, "club-primary-hex", "Primary Color", form.primaryColor, hex],
    [1, "club-secondary-hex", "Secondary Color", form.secondaryColor, hex],
    [1, "club-theme", "Theme", form.theme],
    [1, "club-instagram", "Instagram URL", form.instagramUrl, instagram],
    [1, "club-accent", "Accent Color", form.accentColor, hex],
    [1, "club-text-color", "Text Color", form.textColor, hex],
    [1, "club-surface-color", "Surface Color", form.surfaceColor, hex],
    [1, "club-btn-text-color", "Button Text Color", form.buttonTextColor, hex],
    [1, "club-btn-hover-color", "Button Hover Color", form.buttonHoverColor, hex],
    [1, "club-body-font", "Body Font Family", form.bodyFont],
    [1, "club-btn-radius", "Button Border Radius", form.buttonRadius],
    [1, "club-page-bg", "Page Background Image", form.pageBackgroundImage],
    [1, "club-hero-bg", "Hero Background Image", form.heroBackgroundImage],
    [1, "club-footer-bg", "Footer Background Image", form.footerBackgroundImage],
    [1, "club-custom-css", "Custom CSS", form.customCss],
    [2, "club-mdr", "Table MDR %", form.tableMdr, percent],
    [2, "club-gst", "Table GST %", form.tableGst, percent],
    [2, "billing-gstin", "GSTIN", form.billing.gstin,
      matches(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, "Enter a valid 15-character GSTIN.")],
    [2, "billing-pan", "PAN", form.billing.pan,
      matches(/^[A-Z]{5}\d{4}[A-Z]$/, "PAN looks like ABCDE1234F.")],
    [2, "billing-display-name", "Club Display Name", form.billing.displayName],
    [2, "billing-legal-name", "Legal Business Name", form.billing.legalName],
    [2, "billing-address", "Registered Address", form.billing.address],
    [2, "billing-state", "State", form.billing.state],
    [3, "club-gallery", "Branding Gallery", form.gallery.length ? "yes" : ""],
    ...MINI_SITE_SECTIONS.flatMap((page) => [
      [4, `page-${page.key}-title`, `${page.label} title`, form.miniSite[page.key]?.title],
      [4, `page-${page.key}-content`, `${page.label} content`, form.miniSite[page.key]?.content],
    ]),
  ];

  const problems = fields
    .map(([section, id, label, value, check]) => {
      const empty = text(value) === "";
      const message = empty ? `${label} is required.` : check?.(value) || "";
      return { section, id, label, message };
    })
    .filter((item) => item.message);
  const problemById = Object.fromEntries(problems.map((p) => [p.id, p.message]));

  const errorFor = (id) =>
    tried || touched[id] || checked[fields.find(([, x]) => x === id)?.[0]]
      ? problemById[id]
      : undefined;
  const invalid = (id) => (errorFor(id) ? true : undefined);
  const note = (id) => <FieldError id={id} message={errorFor(id)} />;
  const a11y = (id) => ({
    "aria-required": true,
    "aria-invalid": invalid(id),
    "aria-describedby": invalid(id) ? `${id}-error` : undefined,
  });

  const total = (section) => fields.filter(([n]) => n === section).length;
  const left = (section) => problems.filter((p) => p.section === section).length;
  const progress = Math.round(
    ((fields.length - problems.length) / fields.length) * 100,
  );

  /* opens the right panel or tab first, then focuses the field */
  const goToField = (id) => {
    const page = MINI_SITE_SECTIONS.find(
      ({ key }) => id === `page-${key}-title` || id === `page-${key}-content`,
    );
    if (page) setPageKey(page.key);
    const section = fields.find(([, x]) => x === id)?.[0];
    if (section) setStep(section);
    if (section === 1) {
      const advanced = fields.findIndex(([, x]) => x === id) >= 6;
      if (advanced) setAdvancedOpen(true);
    }
    setPending({ id });
  };

  useEffect(() => {
    if (!pending) return;
    const field = document.getElementById(pending.id);
    if (!field) return;
    const target = field.closest(".admin-club-field, label") || field;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    field.focus({ preventScroll: true });
    setPending(null);
  }, [pending, advancedOpen, pageKey, step]);

  const handleBlur = (event) => {
    const { id } = event.target;
    if (id && event.target.type !== "file") {
      setTouched((prev) => ({ ...prev, [id]: true }));
    }
  };

  /* one step on screen at a time, always starting from its top */
  const showStep = (number) => {
    setStep(number);
    requestAnimationFrame(() =>
      formRef.current?.scrollIntoView({ block: "start" }),
    );
  };

  const goNext = () => {
    const first = problems.find((p) => p.section === step);
    if (first) {
      setChecked((prev) => ({ ...prev, [step]: true }));
      goToField(first.id);
      return;
    }
    showStep(step + 1);
  };

  const onSubmit = (event) => {
    event.preventDefault();
    setTried(true);
    if (problems.length) {
      goToField(problems[0].id);
      return;
    }
    handleSubmit(event);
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

  const color = (value, fallback) => (isValidHex(value || "") ? value : fallback);
  const hero = form.heroBackgroundImage?.url;

  const submitLabel = editorMode === "create" ? "Create Club" : "Save Club";

  const steps = [
    [1, "Basics"],
    [2, "Fees & Billing"],
    [3, "Gallery"],
    [4, "Mini-site Pages"],
  ];

  return (
    <form className="admin-club-editor" noValidate ref={formRef} onBlur={handleBlur} onSubmit={onSubmit}>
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
              All fields are required. Complete the four steps.
            </p>
          </div>
        </div>
        <div className="admin-club-progress">
          <div
            aria-label="Form completion"
            aria-valuemax="100"
            aria-valuemin="0"
            aria-valuenow={progress}
            className="admin-club-progress-track"
            role="progressbar"
          >
            <span style={{ width: `${progress}%` }} />
          </div>
          <strong>{formatNumber(progress)}% complete</strong>
        </div>
      </div>

      <nav aria-label="Form sections" className="admin-club-steps">
        {steps.map(([number, label]) => (
          <button
            aria-current={step === number ? "step" : undefined}
            className={`admin-club-step${left(number) ? "" : " is-done"}`}
            key={number}
            onClick={() => showStep(number)}
            type="button"
          >
            <span className="admin-club-step-mark">
              {left(number) ? number : "✓"}
            </span>
            <span>
              <strong>{label}</strong>
              <small>
                {left(number)
                  ? `${total(number) - left(number)} of ${total(number)} filled`
                  : "Complete"}
              </small>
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
          <section className="admin-club-section-card" hidden={step !== 1} id="club-section-1">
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
                  {...a11y("club-name")}
                  id="club-name"
                  onChange={(event) => handleNameChange(event.target.value)}
                  placeholder="e.g. Bandra Gymkhana"
                  type="text"
                  value={form.name}
                />
                {note("club-name")}
              </div>

              <div className="admin-club-field">
                <label htmlFor="club-slug">
                  URL Slug <b>*</b>
                </label>
                <input
                  {...a11y("club-slug")}
                  id="club-slug"
                  onChange={(event) => handleSlugChange(event.target.value)}
                  placeholder="e.g. bandra-gymkhana"
                  type="text"
                  value={form.slug}
                />
                <small>
                  Public URL preview: /clubs/{form.slug || "your-club-slug"}
                </small>
                {note("club-slug")}
              </div>

              <div className="admin-club-field admin-club-field-full">
                <label htmlFor="club-logo">Club Logo<Star /></label>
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
                      {...a11y("club-logo")}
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
                {note("club-logo")}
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
                    {...a11y("club-primary-hex")}
                    id="club-primary-hex"
                    onChange={(event) =>
                      updateField("primaryColor", event.target.value)
                    }
                    placeholder={DEFAULT_PRIMARY}
                    type="text"
                    value={form.primaryColor}
                  />
                </div>
                {note("club-primary-hex")}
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
                    {...a11y("club-secondary-hex")}
                    id="club-secondary-hex"
                    onChange={(event) =>
                      updateField("secondaryColor", event.target.value)
                    }
                    placeholder={DEFAULT_SECONDARY}
                    type="text"
                    value={form.secondaryColor}
                  />
                </div>
                {note("club-secondary-hex")}
              </div>

              <div className="admin-club-field admin-club-field-full">
                <label htmlFor="club-theme">Theme<Star /></label>
                <input
                  id="club-theme"
                  {...a11y("club-theme")}
                  onChange={(event) => updateField("theme", event.target.value)}
                  type="text"
                  value={form.theme || ""}
                />
                {note("club-theme")}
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
                  <span className="admin-club-badge">
                    {fields.slice(6, 18).filter(([, id]) => problemById[id]).length || "✓"}
                  </span>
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
                      <label htmlFor="club-instagram">Instagram URL<Star /></label>
                      <input
                        id="club-instagram"
                        {...a11y("club-instagram")}
                        onChange={(event) =>
                          updateField("instagramUrl", event.target.value)
                        }
                        placeholder="https://www.instagram.com/yourclub"
                        type="url"
                        value={form.instagramUrl || ""}
                      />
                {note("club-instagram")}
                    </div>
                    <ColorField
                      id="club-accent"
                      error={errorFor("club-accent")}
                      isValidHex={isValidHex}
                      label="Accent Color"
                      onChange={(value) => updateField("accentColor", value)}
                      value={form.accentColor}
                    />
                    <ColorField
                      id="club-text-color"
                      error={errorFor("club-text-color")}
                      isValidHex={isValidHex}
                      label="Text Color"
                      onChange={(value) => updateField("textColor", value)}
                      value={form.textColor}
                    />
                    <ColorField
                      id="club-surface-color"
                      error={errorFor("club-surface-color")}
                      isValidHex={isValidHex}
                      label="Surface Color"
                      onChange={(value) => updateField("surfaceColor", value)}
                      value={form.surfaceColor}
                    />
                    <ColorField
                      id="club-btn-text-color"
                      error={errorFor("club-btn-text-color")}
                      isValidHex={isValidHex}
                      label="Button Text Color"
                      onChange={(value) => updateField("buttonTextColor", value)}
                      value={form.buttonTextColor}
                    />
                    <ColorField
                      id="club-btn-hover-color"
                      error={errorFor("club-btn-hover-color")}
                      isValidHex={isValidHex}
                      label="Button Hover Color"
                      onChange={(value) => updateField("buttonHoverColor", value)}
                      value={form.buttonHoverColor}
                    />
                    <div className="admin-club-field">
                      <label htmlFor="club-body-font">Body Font Family<Star /></label>
                      <input
                        id="club-body-font"
                        {...a11y("club-body-font")}
                        onChange={(event) =>
                          updateField("bodyFont", event.target.value)
                        }
                        type="text"
                        value={form.bodyFont || ""}
                      />
                {note("club-body-font")}
                      <label htmlFor="club-btn-radius">
                        Button Border Radius<Star />
                      </label>
                      <input
                        id="club-btn-radius"
                        {...a11y("club-btn-radius")}
                        onChange={(event) =>
                          updateField("buttonRadius", event.target.value)
                        }
                        type="text"
                        value={form.buttonRadius || ""}
                      />
                {note("club-btn-radius")}
                    </div>

                    <div className="admin-club-bg-grid admin-club-field-full">
                      <BackgroundField
                        id="club-page-bg"
                      error={errorFor("club-page-bg")}
                        image={form.pageBackgroundImage}
                        label="Page Background Image"
                        onImage={(value) => updateField("pageBackgroundImage", value)}
                        onOpacity={(value) => updateField("pageBackgroundOpacity", value)}
                        opacity={form.pageBackgroundOpacity}
                      />
                      <BackgroundField
                        id="club-hero-bg"
                      error={errorFor("club-hero-bg")}
                        image={form.heroBackgroundImage}
                        label="Hero Background Image"
                        onImage={(value) => updateField("heroBackgroundImage", value)}
                        onOpacity={(value) => updateField("heroBackgroundOpacity", value)}
                        opacity={form.heroBackgroundOpacity}
                      />
                      <BackgroundField
                        id="club-footer-bg"
                      error={errorFor("club-footer-bg")}
                        image={form.footerBackgroundImage}
                        label="Footer Background Image"
                        onImage={(value) => updateField("footerBackgroundImage", value)}
                        onOpacity={(value) => updateField("footerBackgroundOpacity", value)}
                        opacity={form.footerBackgroundOpacity}
                      />
                    </div>

                    <div className="admin-club-field admin-club-field-full">
                      <label htmlFor="club-custom-css">Custom CSS<Star /></label>
                      <textarea
                        className="admin-club-custom-css"
                        id="club-custom-css"
                        {...a11y("club-custom-css")}
                        onChange={(event) =>
                          updateField("customCss", event.target.value)
                        }
                        rows={7}
                        spellCheck={false}
                        value={form.customCss || ""}
                      />
                {note("club-custom-css")}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* SECTION 2: TABLE FEES & BILLING */}
          <section className="admin-club-section-card" hidden={step !== 2} id="club-section-2">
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
                    {...a11y("club-mdr")}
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
                  {note("club-mdr")}
                </div>

                <div className="admin-club-field">
                  <label htmlFor="club-gst">
                    Table GST % (Included In Table Price) <b>*</b>
                  </label>
                  <input
                    {...a11y("club-gst")}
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
                  {note("club-gst")}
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
                  {...a11y("billing-gstin")}
                  id="billing-gstin"
                  maxLength={15}
                  onChange={(event) => handleGstinChange(event.target.value)}
                  type="text"
                  value={form.billing.gstin}
                />
                <small>15 characters. PAN and State fill in from this.</small>
                {note("billing-gstin")}
              </div>

              <div className="admin-club-field">
                <label htmlFor="billing-pan">
                  PAN <b>*</b>
                </label>
                <input
                  {...a11y("billing-pan")}
                  id="billing-pan"
                  maxLength={10}
                  onChange={(event) =>
                    updateBilling("pan", event.target.value.toUpperCase())
                  }
                  type="text"
                  value={form.billing.pan}
                />
                <small>10 characters, uppercase.</small>
                {note("billing-pan")}
              </div>

              <div className="admin-club-field">
                <label htmlFor="billing-display-name">Club Display Name<Star /></label>
                <input
                  disabled={editorMode === "edit" && Boolean(form.billing.displayName)}
                  id="billing-display-name"
                  {...a11y("billing-display-name")}
                  onChange={(event) =>
                    updateBilling("displayName", event.target.value)
                  }
                  placeholder="Auto-filled from Club Name"
                  type="text"
                  value={form.billing.displayName}
                />
                <small>Cannot be changed after the club is created.</small>
                {note("billing-display-name")}
              </div>

              <div className="admin-club-field">
                <label htmlFor="billing-legal-name">
                  Legal Business Name <b>*</b>
                </label>
                <input
                  {...a11y("billing-legal-name")}
                  id="billing-legal-name"
                  onChange={(event) =>
                    updateBilling("legalName", event.target.value)
                  }
                  placeholder="Registered legal name"
                  type="text"
                  value={form.billing.legalName}
                />
                <small>As on GST registration.</small>
                {note("billing-legal-name")}
              </div>

              <div className="admin-club-field admin-club-field-full">
                <label htmlFor="billing-address">
                  Registered Address <b>*</b>
                </label>
                <textarea
                  {...a11y("billing-address")}
                  id="billing-address"
                  onChange={(event) =>
                    updateBilling("address", event.target.value)
                  }
                  rows={3}
                  value={form.billing.address || ""}
                />
                {note("billing-address")}
              </div>

              <div className="admin-club-field admin-club-field-full">
                <label htmlFor="billing-state">
                  State <b>*</b>
                </label>
                <input
                  {...a11y("billing-state")}
                  id="billing-state"
                  onChange={(event) => updateBilling("state", event.target.value)}
                  placeholder="e.g. Maharashtra"
                  type="text"
                  value={form.billing.state || ""}
                />
                <small>Place of supply for GST invoices.</small>
                {note("billing-state")}
              </div>
            </div>
          </section>

          {/* SECTION 3: BRANDING GALLERY */}
          <section className="admin-club-section-card" hidden={step !== 3} id="club-section-3">
            <SectionHead
              icon={ImagePlus}
              text="At least 1 and up to 10 images for your public club page. Drag to reorder."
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
                id="club-gallery"
                {...a11y("club-gallery")}
              />
            </label>
            {note("club-gallery")}
          </section>

          {/* SECTION 4: MINI-SITE PAGES (one page at a time) */}
          <section className="admin-club-section-card" hidden={step !== 4} id="club-section-4">
            <SectionHead
              icon={Globe}
              text="Choose a page, then write its title and content."
              title="Mini-site Pages"
            />

            <div className="admin-club-tabs">
              {MINI_SITE_SECTIONS.map((page) => {
                const filled =
                  !problemById[`page-${page.key}-title`] &&
                  !problemById[`page-${page.key}-content`];

                return (
                  <button
                    aria-pressed={page.key === activePage?.key}
                    className={`admin-club-tab${
                      tried && !filled ? " has-error" : ""
                    }`}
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
                {["title", "content"].map((part) => {
                  const id = `page-${activePage.key}-${part}`;
                  const Tag = part === "title" ? "input" : "textarea";
                  const label = part === "title" ? "Page Title" : "Page Content";

                  return (
                    <div className="admin-club-field" key={part}>
                      <label htmlFor={id}>
                        {label}
                        <Star />
                      </label>
                      <Tag
                        {...a11y(id)}
                        id={id}
                        onChange={(event) =>
                          updateMiniSite(activePage.key, part, event.target.value)
                        }
                        onKeyDown={(event) => {
                          if (part === "title" && event.key === "Enter") {
                            event.preventDefault();
                          }
                        }}
                        placeholder={label}
                        rows={part === "content" ? 7 : undefined}
                        type={part === "title" ? "text" : undefined}
                        value={form.miniSite[activePage.key]?.[part] || ""}
                      />
                      {note(id)}
                    </div>
                  );
                })}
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
            {hero && (
              <img
                alt=""
                className="admin-club-preview-hero"
                src={hero}
                style={{ opacity: form.heroBackgroundOpacity ?? 1 }}
              />
            )}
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
            <h4 style={{ color: color(form.textColor, secondary) }}>
              {form.name || "Your club name"}
            </h4>
            <span>/clubs/{form.slug || "your-club-slug"}</span>
            {/* <span
              className="admin-club-preview-cta"
              style={{
                background: color(form.accentColor, secondary),
                color: color(form.buttonTextColor, primary),
                borderRadius: form.buttonRadius || "999px",
              }}
            >
              Book a table
            </span> */}
          </div>

          {problems.length > 0 && (
            <div className="admin-club-todo">
              <strong>Still needed ({problems.length})</strong>
              {problems.slice(0, 5).map((item) => (
                <button key={item.id} onClick={() => goToField(item.id)} type="button">
                  {item.label}
                </button>
              ))}
            </div>
          )}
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
          {problems.length
            ? `${problems.length} ${problems.length === 1 ? "field" : "fields"} left`
            : "All fields are complete"}
        </span>

        <button
          className="admin-club-cancel-btn"
          onClick={closeEditor}
          type="button"
        >
          Cancel
        </button>
        {step > 1 && (
          <button
            className="admin-club-cancel-btn"
            key="back"
            onClick={() => showStep(step - 1)}
            type="button"
          >
            Back
          </button>
        )}
        {step < 4 && (
          <button
            className="admin-primary-button"
            key="next"
            onClick={goNext}
            type="button"
          >
            Next
            <ChevronRight size={16} />
          </button>
        )}
        {(step === 4 || editorMode === "edit") && (
          <button className="admin-primary-button" key="save" type="submit">
            <Plus size={16} />
            {submitLabel}
          </button>
        )}
      </div>
    </form>
  );
}
