import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { formatCurrency, formatNumber, getLocale, useLocaleChange } from "../../locale";
import useAnchoredPopover from "../../useAnchoredPopover";
import "./EventEndReport.css";

/* =====================================================
   DATA
===================================================== */

// DUMMY DATA: replace with your API responses
const completedEvents = [
  {
    id: "ev-255", number: 255, club: "Thalaasa", name: "Goa Sunsplash", date: "2026-12-01",
    time: "01 Dec 2026, 03:05 PM – 01 Dec 2026, 04:41 PM",
    startTime: "15:05:00",
    links: { amount: 23000, fee: 606 }, // part of the online table figures
    sales: { onlineTicket: 0, onlineTable: 57000, groundTicket: 0, groundTable: 33000 },
    fees: { ticket: 0, table: 1608 },
    scanners: [
      { name: "Gate 1", scans: 142, synced: true, closed: true },
      { name: "Gate 2", scans: 97, synced: true, closed: true },
    ],
  },
  {
    id: "ev-256", number: 256, club: "Thalaasa", name: "After Dark", date: "2026-12-03",
    time: "03 Dec 2026, 08:00 PM – 04 Dec 2026, 01:00 AM",
    startTime: "20:00:00",
    sales: { onlineTicket: 24500, onlineTable: 18000, groundTicket: 12000, groundTable: 9000 },
    fees: { ticket: 735, table: 540 },
    scanners: [
      { name: "Main Entry", scans: 210, synced: true, closed: true },
      { name: "VIP Entry", scans: 38, synced: false, closed: false },
    ],
  },
  {
    id: "ev-257", number: 257, club: "Goa Club", name: "Sunset Sessions", date: "2026-12-02",
    time: "02 Dec 2026, 05:00 PM – 02 Dec 2026, 11:00 PM",
    startTime: "17:00:00",
    sales: { onlineTicket: 41000, onlineTable: 22000, groundTicket: 15500, groundTable: 0 },
    fees: { ticket: 1230, table: 660 },
    scanners: [{ name: "Front Gate", scans: 305, synced: true, closed: true }],
  },
  {
    id: "ev-258", number: 258, club: "Rizztixx", name: "Bass Night", date: "2026-12-03",
    time: "03 Dec 2026, 09:00 PM – 04 Dec 2026, 02:00 AM",
    startTime: "21:00:00",
    sales: { onlineTicket: 32000, onlineTable: 15000, groundTicket: 8000, groundTable: 11000 },
    fees: { ticket: 960, table: 450 },
    scanners: [{ name: "Door A", scans: 188, synced: true, closed: true }],
  },
];

// PLACEHOLDER billing details: load the real ones from your API
const ISSUER = {
  name: "TIXXRIZZ CORPORATION PRIVATE LIMITED",
  address: ["Registered office address line 1", "Pune - 000000"],
  state: "Maharashtra",
  gstin: "XXXXXXXXXXXXXXX",
  pan: "XXXXXXXXXX",
};

const billing = (name, state) => ({
  name,
  address: [state],
  state,
  gstin: "XXXXXXXXXXXXXXX",
  pan: "XXXXXXXXXX",
});

const CLUB_BILLING = {
  Thalaasa: billing("Thalaasa", "Goa"),
  "Goa Club": billing("Goa Club", "Goa"),
  Rizztixx: billing("Rizztixx", "Maharashtra"),
};

const eventCount = (club) => completedEvents.filter((e) => e.club === club).length;

const clubs = [
  { value: "All Partners", label: "All Partners", description: "Every club", initials: "AP" },
  ...[["Thalaasa", "TH"], ["Goa Club", "GC"], ["Rizztixx", "RZ"]].map(([name, initials]) => ({
    value: name,
    label: name,
    description: `${eventCount(name)} event${eventCount(name) === 1 ? "" : "s"}`,
    initials,
  })),
];

const FORMATS = [
  { value: "xlsx", label: "XLSX", initials: "XL" },
  { value: "csv", label: "CSV", initials: "CS" },
];

const DEFAULT_FROM = "2026-12-01";
const DEFAULT_TO = "2026-12-04";

/* =====================================================
   MONEY + CALCULATION HELPERS
===================================================== */

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

const toNumber = (v) => Number(String(v).replace(/,/g, "")) || 0;

const money = (n) =>
  formatNumber(n, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const rupees = (n) => formatCurrency(n, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Reads "5 * 1000" or "2000*20%" safely (no eval). Returns null if incomplete.
const calculate = (text) => {
  const tokens = String(text).replace(/[,\s]/g, "").match(/\d+\.?\d*|\.\d+|./g);
  if (!tokens) return null;
  let i = 0;

  const factor = () => {
    const t = tokens[i++];
    if (t === "-") return -factor();
    let value;
    if (t === "(") {
      value = sum();
      if (tokens[i++] !== ")") return NaN;
    } else {
      value = Number(t);
    }
    while (tokens[i] === "%") {
      value /= 100;
      i++;
    }
    return value;
  };

  const product = () => {
    let value = factor();
    while (["*", "x", "X", "/"].includes(tokens[i])) {
      const op = tokens[i++];
      const next = factor();
      value = op === "/" ? value / next : value * next;
    }
    return value;
  };

  function sum() {
    let value = product();
    while (tokens[i] === "+" || tokens[i] === "-") {
      const op = tokens[i++];
      const next = product();
      value = op === "+" ? value + next : value - next;
    }
    return value;
  }

  const result = sum();
  return i === tokens.length && Number.isFinite(result) ? round2(result) : null;
};

const summaryRows = (ev) => [
  ["Field", "Value"],
  ["Event", ev.name],
  ["Event number", ev.number],
  ["Club", ev.club],
  ["Time", ev.time],
  ["Online ticket sales", ev.sales.onlineTicket],
  ["Online table booking", ev.sales.onlineTable],
  ["On-ground ticket sales", ev.sales.groundTicket],
  ["On-ground table booking", ev.sales.groundTable],
  ["Total scans", ev.scanners.reduce((n, d) => n + d.scans, 0)],
];

/* =====================================================
   DOWNLOADS: CSV, XLSX and PDF (no extra packages)
===================================================== */

const save = (data, name, type) => {
  const url = URL.createObjectURL(new Blob(Array.isArray(data) ? data : [data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const fileName = (text) =>
  String(text).trim().replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();

/* ---------- CSV ---------- */
function downloadCsv(name, rows) {
  const cell = (v) => `"${String(v).replace(/"/g, '""')}"`;
  save("﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n"), name, "text/csv;charset=utf-8");
}

/* ---------- XLSX (one sheet, zipped without compression) ---------- */
const crc32 = (bytes) => {
  let c = ~0;
  for (const b of bytes) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
};

const zip = (files) => {
  const enc = new TextEncoder();
  const le = (n, size) => Array.from({ length: size }, (_, i) => (n >>> (8 * i)) & 255);
  const parts = [];
  const central = [];
  let offset = 0;

  Object.entries(files).forEach(([path, text]) => {
    const name = enc.encode(path);
    const data = enc.encode(text);
    const meta = [...le(0, 2), ...le(0, 2), ...le(0, 2), ...le(33, 2), ...le(crc32(data), 4),
      ...le(data.length, 4), ...le(data.length, 4), ...le(name.length, 2), ...le(0, 2)];
    const local = new Uint8Array([...le(0x04034b50, 4), ...le(20, 2), ...meta]);

    parts.push(local, name, data);
    central.push(
      new Uint8Array([...le(0x02014b50, 4), ...le(20, 2), ...le(20, 2), ...meta,
        ...le(0, 2), ...le(0, 2), ...le(0, 2), ...le(0, 4), ...le(offset, 4)]),
      name
    );
    offset += local.length + name.length + data.length;
  });

  const count = Object.keys(files).length;
  const size = central.reduce((sum, p) => sum + p.length, 0);
  const end = new Uint8Array([...le(0x06054b50, 4), ...le(0, 4), ...le(count, 2), ...le(count, 2),
    ...le(size, 4), ...le(offset, 4), ...le(0, 2)]);

  return [...parts, ...central, end];
};

function downloadXlsx(name, rows) {
  const esc = (v) => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const sheet = rows
    .map(
      (r) =>
        `<row>${r
          .map((v) =>
            typeof v === "number"
              ? `<c><v>${v}</v></c>`
              : `<c t="inlineStr"><is><t>${esc(v)}</t></is></c>`
          )
          .join("")}</row>`
    )
    .join("");

  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const pkg = "http://schemas.openxmlformats.org/package/2006";
  const main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const type = "application/vnd.openxmlformats-officedocument.spreadsheetml";

  const parts = zip({
    "[Content_Types].xml": `${head}<Types xmlns="${pkg}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}.worksheet+xml"/></Types>`,
    "_rels/.rels": `${head}<Relationships xmlns="${pkg}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${head}<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="Summary" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${head}<Relationships xmlns="${pkg}/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    "xl/worksheets/sheet1.xml": `${head}<worksheet xmlns="${main}"><sheetData>${sheet}</sheetData></worksheet>`,
  });

  const blob = new Blob(parts);
  save(blob, name, `${type}.sheet`);
}

/* ---------- small PDF writer (A4, y is measured from the top) ---------- */

// Converts your logo file to a JPEG that can be placed in the PDF
const loadLogo = (src) =>
  new Promise((resolve) => {
    if (!src) return resolve(null);

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onerror = () => resolve(null);
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || 300;
        canvas.height = img.naturalHeight || 130;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({
          data: atob(canvas.toDataURL("image/jpeg", 0.92).split(",")[1]),
          width: canvas.width,
          height: canvas.height,
        });
      } catch {
        resolve(null);
      }
    };
    img.src = src;
  });

function createPdf() {
  const ops = [];
  const measure = document.createElement("canvas").getContext("2d");
  let image = null;

  const rgb = (hex) =>
    [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(" ");

  const clean = (t) => String(t).replace(/[–—]/g, "-").replace(/[^\x20-\x7e]/g, "?");

  const widthOf = (t, size, bold) => {
    measure.font = `${bold ? "bold " : ""}${size * 10}px Helvetica, Arial, sans-serif`;
    return measure.measureText(clean(t)).width / 10;
  };

  const text = (value, x, y, { size = 8, bold = false, color = "#111111", align = "left" } = {}) => {
    const w = widthOf(value, size, bold);
    const left = align === "right" ? x - w : align === "center" ? x - w / 2 : x;
    const safe = clean(value).replace(/([\\()])/g, "\\$1");
    ops.push(
      `BT /${bold ? "F2" : "F1"} ${size} Tf ${rgb(color)} rg ${left.toFixed(2)} ${842 - y} Td (${safe}) Tj ET`
    );
  };

  const rect = (x, y, w, h, fill, stroke = "#bdbdbd") => {
    if (fill) ops.push(`${rgb(fill)} rg ${x} ${842 - y - h} ${w} ${h} re f`);
    if (stroke) ops.push(`${rgb(stroke)} RG 0.7 w ${x} ${842 - y - h} ${w} ${h} re S`);
  };

  // breaks long text into lines that fit the given width
  const wrap = (value, max, size, bold) => {
    const lines = [""];
    String(value).split(" ").forEach((word) => {
      const last = lines[lines.length - 1];
      const next = last ? `${last} ${word}` : word;
      if (last && widthOf(next, size, bold) > max) lines.push(word);
      else lines[lines.length - 1] = next;
    });
    return lines;
  };

  const addImage = (img, x, y, w, h) => {
    image = img;
    ops.push(`q ${w} 0 0 ${h} ${x} ${842 - y - h} cm /Im1 Do Q`);
  };

  const download = (name) => {
    const body = ops.join("\n");
    const objects = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >>${
        image ? " /XObject << /Im1 7 0 R >>" : ""
      } >> /Contents 6 0 R >>`,
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
      `<< /Length ${body.length} >>\nstream\n${body}\nendstream`,
    ];

    if (image) {
      objects.push(
        `<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.data.length} >>\nstream\n${image.data}\nendstream`
      );
    }

    let pdf = "%PDF-1.4\n";
    const offsets = objects.map((obj, i) => {
      const at = pdf.length;
      pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
      return at;
    });

    const xref = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    pdf += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;

    save(Uint8Array.from(pdf, (c) => c.charCodeAt(0) & 255), name, "application/pdf");
  };

  return { text, rect, wrap, addImage, download };
}

/* ---------- shared PDF text helpers ---------- */

const pad = (n) => String(n).padStart(2, "0");

const stamp = (d, seconds) => {
  const day = d.toLocaleDateString(getLocale(), { weekday: "short" });
  const date = d.toLocaleDateString(getLocale(), { day: "2-digit", month: "short", year: "numeric" });
  const time = seconds
    ? `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
    : d.toLocaleTimeString(getLocale(), { hour: "2-digit", minute: "2-digit" });
  return `${day}, ${date}, ${time}`;
};

const randomHex = (length) =>
  Array.from({ length }, () => Math.floor(Math.random() * 16).toString(16)).join("");

const inWords = (amount) => {
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
    "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  const words = (n) => {
    if (n < 20) return ones[n];
    if (n < 100) return `${tens[Math.floor(n / 10)]} ${ones[n % 10]}`.trim();
    const [size, name] =
      n >= 10000000 ? [10000000, "Crore"] : n >= 100000 ? [100000, "Lakh"]
        : n >= 1000 ? [1000, "Thousand"] : [100, "Hundred"];
    return `${words(Math.floor(n / size))} ${name} ${words(n % size)}`.trim();
  };

  const total = Math.round(amount * 100);
  const rupee = Math.floor(total / 100);
  const paisa = total % 100;
  return `${words(rupee) || "Zero"} Rupee(s)${paisa ? ` And ${words(paisa)} Paisa` : ""} Only.`;
};

/* ---------- TAX INVOICE ---------- */

function invoicePdf(ev) {
  const pdf = createPdf();
  const now = new Date();
  const club = CLUB_BILLING[ev.club];

  const links = ev.links || { amount: 0, fee: 0 };
  const items = [
    ["Online Ticket Booking", ev.sales.onlineTicket, ev.fees.ticket],
    ["Online Table Booking", ev.sales.onlineTable - links.amount, ev.fees.table - links.fee],
    ["Payment Links (Ticket+Table)", links.amount, links.fee],
  ];

  const sales = round2(items.reduce((sum, i) => sum + i[1], 0));
  const fee = round2(items.reduce((sum, i) => sum + i[2], 0));

  const sameState = club.state === ISSUER.state;
  const taxes = sameState
    ? [["CGST @ 9%", round2(fee * 0.09)], ["SGST @ 9%", round2(fee * 0.09)]]
    : [["IGST @ 18%", round2(fee * 0.18)]];
  const netPayable = round2(taxes.reduce((sum, t) => sum + t[1], sales + fee));
  const rs = (n) => `Rs.${n.toFixed(2)}`;

  pdf.text("Tax Invoice", 40, 46, { size: 20, bold: true });
  pdf.text("RizzTix", 555, 42, { size: 12, bold: true, color: "#1d5fbf", align: "right" });

  const eventDate = `${fmtDate(ev.date)}, ${ev.startTime}`;
  [
    ["Invoice Number:", `TINV-${randomHex(8).toUpperCase()}-${formatISO(now).replace(/-/g, "")}`],
    ["Date and time of issue:", stamp(now, true)],
    ["Event:", ev.name],
    ["Event date:", eventDate],
  ].forEach(([label, value], i) => {
    const y = 72 + i * 11;
    pdf.text(label, 40, y, { size: 7.5, bold: true });
    pdf.text(value, 135, y, { size: 7.5 });
  });

  const party = (x, heading, p) => {
    pdf.text(heading, x, 123, { size: 7.5, bold: true, color: "#666666" });
    pdf.text(p.name, x, 135, { size: 8.5, bold: true });
    let y = 147;
    [
      ...p.address.flatMap((line) => pdf.wrap(line, 240, 7.5)),
      `State: ${p.state}`,
      `GSTIN: ${p.gstin}`,
      `PAN: ${p.pan}`,
    ].forEach((line) => {
      pdf.text(line, x, y, { size: 7.5, color: "#333333" });
      y += 11;
    });
  };

  party(40, "Invoice issued by", ISSUER);
  party(305, "Billed to", club);

  let y = 209;
  const row = (label, value, { head = false, bold = false } = {}) => {
    const h = head ? 24 : 22;
    pdf.rect(40, y, 515, h, head ? "#f1f2f4" : null);
    const style = { size: 7.5, bold: head || bold };
    pdf.text(label, 45, y + 13, style);
    pdf.text(value, 550, y + 13, { ...style, align: "right" });
    y += h;
  };

  row("Description", "Amount", { head: true });
  items.forEach(([label, amount]) => row(label, rs(amount)));

  y += 18;
  pdf.text("Taxable amount (booking fee only)", 40, y, { size: 8.5, bold: true });
  y += 9;
  row("Description", "Amount", { head: true });
  items.forEach(([label, , bookingFee]) => row(`${label} (Booking fee)`, rs(bookingFee)));
  row("Total", rs(fee), { bold: true });
  taxes.forEach(([label, value]) => row(label, rs(value)));

  y += 10;
  row("", "", { head: true });
  row("Net Payable", rs(netPayable), { bold: true });

  pdf.text(inWords(netPayable), 555, y + 17, { size: 7.5, color: "#333333", align: "right" });
  pdf.text(
    "GST applies to the booking fees only. Offline and on-ground cash, UPI, and card collections are not included.",
    40, y + 40, { size: 6.5, color: "#777777" }
  );
  pdf.text("SAMPLE - dummy data, not a valid tax invoice", 40, y + 54, { size: 7, bold: true, color: "#c0392b" });

  pdf.download(`tax_invoice_${fileName(ev.name)}.pdf`);
}

/* ---------- PAYSLIP ---------- */

async function payslipPdf(ev, slip, logoSrc) {
  const pdf = createPdf();
  const logo = await loadLogo(logoSrc);
  const center = { align: "center" };

  if (logo) {
    const scale = Math.min(120 / logo.width, 48 / logo.height);
    const w = logo.width * scale;
    const h = logo.height * scale;
    pdf.addImage(logo, 297.5 - w / 2, 34 + (48 - h) / 2, w, h);
  } else {
    pdf.text("RIZZTIX", 297.5, 66, { ...center, size: 22, bold: true, color: "#f0562f" });
  }

  pdf.text("PAYSLIP", 297.5, 100, { ...center, size: 13, bold: true });
  pdf.text(`${ev.name} (${ev.number})`, 297.5, 116, { ...center, size: 9.5, bold: true });
  pdf.text(ev.time.replace("–", "to"), 297.5, 129, { ...center, size: 8 });
  pdf.text(`Downloaded: ${stamp(new Date())}`, 297.5, 142, { ...center, size: 7, color: "#666666" });

  let y = 153;

  const header = (label, value = "") => {
    pdf.rect(63, y, 473, 22, "#5c5c5c", "#5c5c5c");
    pdf.text(label, 71, y + 13, { size: 8, bold: true, color: "#ffffff" });
    pdf.text(value, 528, y + 13, { size: 8, bold: true, color: "#ffffff", align: "right" });
    y += 22;
  };

  // level: 0 = normal, 1 = light total, 2 = dark total
  const row = (label, amount, note, level = 0) => {
    const h = note ? 32 : level === 2 ? 24 : 22;
    const fill = [null, "#e6e6e6", "#d4d4d4"][level];
    pdf.rect(63, y, 342, h, fill, "#9e9e9e");
    pdf.rect(405, y, 131, h, fill, "#9e9e9e");
    pdf.text(label, 71, y + (note ? 13 : h / 2 + 3), { size: 8, bold: level > 0 });
    if (note) pdf.text(`(${note})`, 71, y + 24, { size: 6.5, color: "#555555" });
    pdf.text(money(amount), 528, y + h / 2 + 3, { size: 8, bold: level > 0, align: "right" });
    y += h;
  };

  // lines with a zero amount are left out, like the original payslip
  const optional = (list) =>
    list.forEach(([label, key, note]) => slip[key] !== 0 && row(label, slip[key], note));

  header("Particulars", "Amount");
  optional([
    ["Online ticket sales (ticket price only)", "onlineTicket", "Platform + On-ground link through"],
    ["Online table booking (table price only)", "onlineTable", "Platform + On-ground link through"],
    ["On-ground ticket sales (club collected)", "groundTicket", "Cash, UPI, Card"],
    ["On-ground table booking (club collected)", "groundTable", "Cash, UPI, Card"],
  ]);
  row("Gross Collection", slip.gross, null, 1);
  row("Net collection on behalf of client", slip.net, "Gross Collection minus on-ground collection", 2);

  y += 10;
  header("Rizztix Charges");
  optional([
    ["Manpower cost", "manpower"],
    ["MDR charges", "mdr"],
    ["Online ticket sales (booking fee)", "ticketFee", "Online portal + Link through"],
    ["Online table sales (booking fee)", "tableFee", "Online portal + Link through"],
  ]);
  row("SUB TOTAL", slip.subTotal, null, 1);
  row("GST (18%)", slip.gst);
  row("Rizztix charges (C)", slip.charges, null, 2);

  y += 10;
  row("Total Net Collection", slip.net, "Gross Collection minus on-ground collection", 1);
  row("Final Net Amount with Rizztix (B-C)", slip.payable);
  row("Amount Payable to Client", slip.payable, null, 2);

  pdf.text(
    "SYSTEM-GENERATED: CONFIDENTIAL. FOR INTENDED RECIPIENT ONLY. DO NOT SHARE WITHOUT WRITTEN CONSENT",
    297.5, y + 28, { ...center, size: 6.5 }
  );
  pdf.text(`Ref : ${randomHex(24)}`, 297.5, y + 47, { ...center, size: 6.5 });
  pdf.text("1/1", 548, 817, { size: 6.5, color: "#666666", align: "right" });

  pdf.download(`payslip_${fileName(ev.name)}.pdf`);
}

/* The portal wrapper keeps the theme colours for anything rendered in <body> */
const ThemeContext = createContext("light");

function Portal({ children }) {
  const theme = useContext(ThemeContext);
  return createPortal(
    <div className="er-portal" data-theme={theme}>
      {children}
    </div>,
    document.body
  );
}

/* =====================================================
   DATE HELPERS
===================================================== */

const fmtDate = (d) => {
  if (!d) return "";
  const [year, month, day] = d.split("-").map(Number);
  return new Intl.DateTimeFormat(getLocale(), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
};

const parseDate = (value) => {
  if (!value) return new Date();
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
};

const formatISO = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const sameDate = (a, b) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const quickRanges = [
  {
    key: "today",
    label: "Today",
    get: () => {
      const t = new Date();
      return [t, t];
    },
  },
  {
    key: "7d",
    label: "Last 7 days",
    get: () => {
      const t = new Date();
      return [new Date(t.getFullYear(), t.getMonth(), t.getDate() - 6), t];
    },
  },
  {
    key: "month",
    label: "This month",
    get: () => {
      const t = new Date();
      return [
        new Date(t.getFullYear(), t.getMonth(), 1),
        new Date(t.getFullYear(), t.getMonth() + 1, 0),
      ];
    },
  },
  {
    key: "last",
    label: "Last month",
    get: () => {
      const t = new Date();
      return [
        new Date(t.getFullYear(), t.getMonth() - 1, 1),
        new Date(t.getFullYear(), t.getMonth(), 0),
      ];
    },
  },
];

/* =====================================================
   THEME DETECTION
   Works with class / data-attribute toggles AND falls back
   to reading the real background colour behind the page,
   so it matches your dashboard's Light / Dark button.
===================================================== */

const parseRgb = (str) => {
  const m = str && str.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const parts = m[1].split(/[,\s/]+/).filter(Boolean).map(parseFloat);
  const [r, g, b] = parts;
  const a = parts.length > 3 ? parts[3] : 1;
  return { r, g, b, a };
};

const luminance = ({ r, g, b }) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;

const detectTheme = (el) => {
  if (typeof document === "undefined") return "light";

  /* 1. explicit attribute / class on <html> or <body> */
  const roots = [document.documentElement, document.body];

  for (const root of roots) {
    if (!root) continue;

    for (const attr of ["data-theme", "data-bs-theme", "data-mode", "data-color-mode"]) {
      const v = (root.getAttribute(attr) || "").toLowerCase();
      if (v === "dark") return "dark";
      if (v === "light") return "light";
    }

    const c = root.classList;
    if (c.contains("dark") || c.contains("dark-mode") || c.contains("theme-dark") || c.contains("dark-theme")) {
      return "dark";
    }
    if (c.contains("light") || c.contains("light-mode") || c.contains("theme-light") || c.contains("light-theme")) {
      return "light";
    }
  }

  /* 2. nearest solid background behind the page */
  let node = el ? el.parentElement : null;
  while (node) {
    const bg = parseRgb(getComputedStyle(node).backgroundColor);
    if (bg && bg.a > 0.5) return luminance(bg) < 0.5 ? "dark" : "light";
    node = node.parentElement;
  }

  /* 3. inherited text colour (light text => dark theme) */
  if (el && el.parentElement) {
    const fg = parseRgb(getComputedStyle(el.parentElement).color);
    if (fg) return luminance(fg) > 0.6 ? "dark" : "light";
  }

  return "light";
};

function useTheme(ref, forced) {
  const [detected, setDetected] = useState("light");

  useLayoutEffect(() => {
    if (forced) return undefined;

    let timers = [];

    const run = () => {
      const next = detectTheme(ref.current);
      setDetected((prev) => (prev === next ? prev : next));
    };

    const schedule = () => {
      timers.forEach(clearTimeout);
      timers = [setTimeout(run, 0), setTimeout(run, 450)];
    };

    run();

    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, {
      attributes: true,
      subtree: true,
      attributeFilter: ["class", "data-theme", "data-bs-theme", "data-mode", "style"],
    });

    const media = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    if (media && media.addEventListener) media.addEventListener("change", schedule);

    return () => {
      timers.forEach(clearTimeout);
      observer.disconnect();
      if (media && media.removeEventListener) media.removeEventListener("change", schedule);
    };
  }, [forced, ref]);

  return forced || detected;
}

/* =====================================================
   ICONS
===================================================== */

const Svg = ({ children, className = "", ...rest }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    {...rest}
  >
    {children}
  </svg>
);

const IconClub = () => (
  <Svg>
    <rect x="4" y="3" width="16" height="18" rx="3" />
    <path d="M9 8h6M9 12h6M10 21v-4h4v4" />
  </Svg>
);

const IconCalendar = () => (
  <Svg>
    <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
    <path d="M8 3v4M16 3v4M3.5 10h17" />
  </Svg>
);

const IconTicket = () => (
  <Svg>
    <path d="M4 8a2 2 0 0 0 0 4v0a2 2 0 0 1 0 4v1.5A1.5 1.5 0 0 0 5.5 19h13a1.5 1.5 0 0 0 1.5-1.5V16a2 2 0 0 1 0-4v0a2 2 0 0 0 0-4V6.5A1.5 1.5 0 0 0 18.5 5h-13A1.5 1.5 0 0 0 4 6.5Z" />
    <path d="M14 5v14" strokeDasharray="2 2.4" />
  </Svg>
);

const IconDownload = () => (
  <Svg>
    <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />
  </Svg>
);

const IconChevron = ({ open }) => (
  <Svg className={`er-chevron${open ? " is-open" : ""}`}>
    <path d="m6 9 6 6 6-6" />
  </Svg>
);

const IconCheck = () => (
  <Svg className="er-check">
    <path d="m5 12.5 4.2 4.2L19 7" />
  </Svg>
);

const IconClose = () => (
  <Svg>
    <path d="M6 6l12 12M18 6 6 18" />
  </Svg>
);

/* =====================================================
   THEMED SELECT
===================================================== */

function Select({
  label,
  value,
  options,
  onChange,
  placeholder = "Select",
  disabled = false,
  icon,
  onClear,
  hideLabel = false,
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const popRef = useRef(null);
  const close = useCallback(() => setOpen(false), [setOpen]);

  const popoverStyle = useAnchoredPopover(open, close, ref, popRef, {
    minWidth: 200,
  });

  const current = options.find((o) => o.value === value);

  return (
    <div className="er-field">
      {!hideLabel && <span className="er-label">{label}</span>}

      <div className="er-control-wrap">
        <button
          ref={ref}
          type="button"
          className={`er-control${open ? " is-open" : ""}`}
          disabled={disabled}
          onClick={() => setOpen((o) => !o)}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`${label}: ${current ? current.label : placeholder}`}
        >
          <span className="er-icon-badge">
            {current?.initials ? <b>{current.initials}</b> : icon}
          </span>
          <span className={`er-control-text${current ? "" : " is-placeholder"}`}>
            {current ? current.label : placeholder}
          </span>
          <span className="er-control-end">
            <IconChevron open={open} />
          </span>
        </button>

        {onClear && (
          <button
            type="button"
            className="er-clear"
            onClick={onClear}
            aria-label={`Clear ${label}`}
          >
            <IconClose />
          </button>
        )}

        {open && (
        <Portal>
          <div className="er-menu" ref={popRef} style={popoverStyle} role="listbox" aria-label={label}>
            {options.map((o) => {
              const selected = o.value === value;
              return (
                <button
                  key={o.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`er-option${selected ? " is-selected" : ""}`}
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                >
                  <span className="er-icon-badge er-icon-badge--sm">
                    {o.initials ? <b>{o.initials}</b> : icon}
                  </span>
                  <span className="er-option-copy">
                    <span className="er-option-title">{o.label}</span>
                    {o.description && (
                      <span className="er-option-desc">{o.description}</span>
                    )}
                  </span>
                  {selected && <IconCheck />}
                </button>
              );
            })}
          </div>
        </Portal>
        )}
      </div>
    </div>
  );
}

/* =====================================================
   DATE PICKER
===================================================== */

function DatePicker({ label, value, onChange, rangeStart, rangeEnd }) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(() => parseDate(value));
  const ref = useRef(null);
  const popRef = useRef(null);
  const close = useCallback(() => setIsOpen(false), [setIsOpen]);

  const popoverStyle = useAnchoredPopover(isOpen, close, ref, popRef, {
    matchAnchor: false,
  });

  useEffect(() => {
    if (value) setCurrentMonth(parseDate(value));
  }, [value]);

  const selectedDate = parseDate(value);
  const today = new Date();

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startOffset = (firstDay.getDay() + 6) % 7; /* Monday first */
  const totalCells = Math.ceil((startOffset + lastDay.getDate()) / 7) * 7;

  const calendarDays = Array.from(
    { length: totalCells },
    (_, i) => new Date(year, month, i - startOffset + 1)
  );

  const weekdays = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

  const start = rangeStart ? parseDate(rangeStart) : null;
  const end = rangeEnd ? parseDate(rangeEnd) : null;
  const rangeIsValid = start && end && start <= end;

  const monthTitle = currentMonth.toLocaleDateString(getLocale(), {
    month: "long",
    year: "numeric",
  });

  const shiftMonth = (delta) =>
    setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));

  const pick = (date) => {
    onChange(formatISO(date));
    setIsOpen(false);
  };

  return (
    <div className="er-field">
      <span className="er-label">{label}</span>

      <div className="er-control-wrap">
        <button
          ref={ref}
          type="button"
          className={`er-control${isOpen ? " is-open" : ""}`}
          onClick={() => setIsOpen((o) => !o)}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          aria-label={`${label} date: ${fmtDate(value)}`}
        >
          <span className="er-icon-badge">
            <IconCalendar />
          </span>
          <span className={`er-control-text${value ? "" : " is-placeholder"}`}>
            {value ? fmtDate(value) : "DD-MM-YYYY"}
          </span>
          <span className="er-control-end">
            <IconChevron open={isOpen} />
          </span>
        </button>

        {isOpen && (
        <Portal>
          <div className="dp" ref={popRef} style={popoverStyle} role="dialog" aria-label={`${label} date picker`}>
            <p className="dp-eyebrow">Select date</p>

            <div className="dp-header">
              <button
                type="button"
                className="dp-nav"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
              >
                <Svg>
                  <path d="m15 6-6 6 6 6" />
                </Svg>
              </button>

              <h3 className="dp-title">{monthTitle}</h3>

              <button
                type="button"
                className="dp-nav"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
              >
                <Svg>
                  <path d="m9 6 6 6-6 6" />
                </Svg>
              </button>
            </div>

            <div className="dp-weekdays">
              {weekdays.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>

            <div className="dp-grid">
              {calendarDays.map((date, index) => {
                const iso = formatISO(date);
                const isOutside = date.getMonth() !== month;
                const isSelected = sameDate(date, selectedDate);
                const isToday = sameDate(date, today);
                const isRangeStart = rangeIsValid && sameDate(date, start);
                const isRangeEnd = rangeIsValid && sameDate(date, end);
                const isInRange = rangeIsValid && date > start && date < end;

                const classes = [
                  "dp-day",
                  isOutside && "is-outside",
                  isToday && "is-today",
                  isSelected && "is-selected",
                  isInRange && "in-range",
                  isRangeStart && "range-start",
                  isRangeEnd && "range-end",
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <button
                    key={`${iso}-${index}`}
                    type="button"
                    className={classes}
                    onClick={() => pick(date)}
                    aria-label={date.toLocaleDateString(getLocale(), { dateStyle: "full" })}
                    aria-pressed={isSelected}
                  >
                    <span className="dp-day-num">{date.getDate()}</span>
                  </button>
                );
              })}
            </div>

            <p className="dp-footer">
              {value ? `Selected: ${fmtDate(value)}` : "Choose a date"}
            </p>
          </div>
        </Portal>
        )}
      </div>
    </div>
  );
}

/* =====================================================
   MODAL
===================================================== */

function Modal({ title, onClose, footer, children }) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const boxRef = useRef(null);

  useEffect(() => {
    const before = document.activeElement;
    const overflow = document.body.style.overflow;
    const onKey = (e) => e.key === "Escape" && closeRef.current();

    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    boxRef.current?.focus();

    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, []);

  return (
    <Portal>
      <div className="er-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="er-modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={boxRef}>
          <div className="er-modal-head">
            <h3>{title}</h3>
            <button type="button" className="er-modal-close" onClick={onClose} aria-label="Close">
              <IconClose />
            </button>
          </div>
          <div className="er-modal-body">{children}</div>
          <div className="er-modal-foot">{footer}</div>
        </div>
      </div>
    </Portal>
  );
}

/* =====================================================
   PAYSLIP
===================================================== */

function MoneyInput({ label, value, onChange }) {
  const [editing, setEditing] = useState(false);

  return (
    <div className="er-money">
      <span>₹</span>
      <input
        inputMode="decimal"
        aria-label={label}
        value={editing ? value : money(toNumber(value))}
        onFocus={(e) => {
          setEditing(true);
          const el = e.target;
          requestAnimationFrame(() => el.select());
        }}
        onBlur={() => setEditing(false)}
        onChange={(e) => onChange(e.target.value.replace(/[^\d.]/g, ""))}
      />
    </div>
  );
}

function Row({ title, note, total, children, highlight }) {
  return (
    <div className={`er-row${highlight ? " is-highlight" : ""}`}>
      <div>
        <b>{title}</b>
        <small>{note}</small>
      </div>
      <div className="er-row-value">
        {total !== undefined ? <output>{rupees(total)}</output> : children}
      </div>
    </div>
  );
}

function PayslipModal({ event, onClose, onDownload }) {
  const [values, setValues] = useState(() => ({
    onlineTicket: String(event.sales.onlineTicket),
    onlineTable: String(event.sales.onlineTable),
    groundTicket: String(event.sales.groundTicket),
    groundTable: String(event.sales.groundTable),
    manpower: "0",
    mdr: "0",
    ticketFee: String(event.fees.ticket),
    tableFee: String(event.fees.table),
  }));
  const [formula, setFormula] = useState({ manpower: "", mdr: "" });
  const [gstTyped, setGstTyped] = useState(""); // empty = automatic 18%
  const [busy, setBusy] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const set = (key) => (value) => setValues((v) => ({ ...v, [key]: value }));

  const applyFormula = (key, text) => {
    setFormula((f) => ({ ...f, [key]: text }));
    if (!text.trim()) return set(key)("0");
    const result = calculate(text);
    if (result !== null && result >= 0) set(key)(String(result));
  };

  const n = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, toNumber(v)]));
  const gross = round2(n.onlineTicket + n.onlineTable + n.groundTicket + n.groundTable);
  const net = round2(gross - n.groundTicket - n.groundTable);
  const subTotal = round2(n.manpower + n.mdr + n.ticketFee + n.tableFee);
  const gst = gstTyped === "" ? round2(subTotal * 0.18) : toNumber(gstTyped);
  const charges = round2(subTotal + gst);
  const payable = round2(net - charges);

  const collection = [
    ["onlineTicket", "Online Ticket Sales (Ticket Price Only)", "Platform + On-ground link through"],
    ["onlineTable", "Online Table Booking (Table Price Only)", "Platform + On-ground link through"],
    ["groundTicket", "On-ground Ticket Sales (Club Collected)", "Cash, UPI, Card"],
    ["groundTable", "On-ground Table Booking (Club Collected)", "Cash, UPI, Card"],
  ];

  const formulas = [
    ["manpower", "Manpower Cost", "Filled from the calculation below. You can still type an amount.", "5 * 1000"],
    ["mdr", "MDR Charges", "Entered by admin. Filled from the calculation below.", "2000*20%"],
  ];

  const bookingFees = [
    ["ticketFee", "Online Ticket Sales (Booking Fee)", "Online portal + link through. Booking fee on online ticket sales and ticket payment links, excluding GST."],
    ["tableFee", "Online Table Sales (Booking Fee)", "Online portal + link through. Booking fee on online table sales and table payment links, excluding GST."],
  ];

  const download = () => {
    setBusy(true);
    const slip = { ...n, gross, net, subTotal, gst, charges, payable };

    // short delay so the loading state is visible with dummy data
    timer.current = setTimeout(async () => {
      try {
        await onDownload(event, slip);
      } finally {
        setBusy(false);
      }
    }, 900);
  };

  return (
    <Modal
      title="Payslip"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="er-action" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="er-download-button" onClick={download} disabled={busy}>
            {busy && <i className="er-spinner" />}
            {busy ? "Downloading..." : "Download"}
          </button>
        </>
      }
    >
      <div className="er-panel er-event-info">
        <b>{event.name}</b>
        <small>Event Number: {event.number}</small>
        <small>{event.time}</small>
      </div>

      <section className="er-panel">
        <h4>Collection</h4>
        {collection.map(([key, title, note]) => (
          <Row key={key} title={title} note={note}>
            <MoneyInput label={title} value={values[key]} onChange={set(key)} />
          </Row>
        ))}
        <Row title="Gross Collection" note="Sum of the four sales lines" total={gross} />
        <Row
          title="Net Collection On Behalf Of Client"
          note="Gross collection minus on-ground ticket and on-ground table"
          total={net}
        />
      </section>

      <section className="er-panel">
        <h4>Charges</h4>
        {formulas.map(([key, title, note, example]) => (
          <Row key={key} title={title} note={note}>
            <MoneyInput
              label={title}
              value={values[key]}
              onChange={(v) => {
                set(key)(v);
                setFormula((f) => ({ ...f, [key]: "" }));
              }}
            />
            <input
              className={`er-formula${
                formula[key] && calculate(formula[key]) === null ? " has-error" : ""
              }`}
              aria-label={`${title} calculation`}
              placeholder={example}
              value={formula[key]}
              onChange={(e) => applyFormula(key, e.target.value)}
            />
          </Row>
        ))}
        {bookingFees.map(([key, title, note]) => (
          <Row key={key} title={title} note={note}>
            <MoneyInput label={title} value={values[key]} onChange={set(key)} />
          </Row>
        ))}
        <Row title="Sub Total" note="Manpower + MDR + both booking fees" total={subTotal} />
        <Row title="GST (18%)" note="18% of sub total until a GST amount is typed">
          <MoneyInput label="GST" value={gstTyped === "" ? String(gst) : gstTyped} onChange={setGstTyped} />
        </Row>
        <Row title="Rizztix Charges (C)" note="Sub total + GST" total={charges} />
      </section>

      <section className="er-panel">
        <h4>Payable</h4>
        <Row title="Total Net Collection" note="Gross collection minus on-ground collection" total={net} />
        <Row
          title="Amount Payable To Client"
          note="Total net collection minus Rizztix charges"
          total={payable}
          highlight
        />
      </section>
    </Modal>
  );
}

/* =====================================================
   SCANNER STATUS TOAST (top centre)
===================================================== */

const scannerResult = (event) => {
  const pending = event.scanners.filter((d) => !d.synced || !d.closed);

  return pending.length
    ? {
        ok: false,
        message: `Scanner devices not ready: ${pending
          .map((d) => d.name)
          .join(", ")}. Sync and close them before downloading the report.`,
      }
    : { ok: true, message: "All scanner devices are ready. You can download the report." };
};

function Toast({ toast, onClose }) {
  return (
    <Portal>
      <div className={`er-toast${toast.ok ? " is-ok" : ""}`} role={toast.ok ? "status" : "alert"}>
        <i aria-hidden="true">{toast.ok ? <IconCheck /> : "!"}</i>
        <span>{toast.message}</span>
        <button type="button" onClick={onClose} aria-label="Close message">
          <IconClose />
        </button>
      </div>
    </Portal>
  );
}

/* =====================================================
   PAGE
   Optional prop: theme="light" | "dark" forces a theme.
   Without it, the page follows your dashboard theme.
===================================================== */

export default function EventEndReport({
  onDownload, // (event, format) => your API call for the event summary
  onDownloadInvoice, // (event) => your invoice PDF
  onDownloadPayslip, // (event, amounts) => your payslip PDF
  theme,
  logoSrc, // your logo file for the payslip PDF, e.g. import logo from "../../assets/logo.png"
}) {
  useLocaleChange();
  const rootRef = useRef(null);
  const activeTheme = useTheme(rootRef, theme);

  /* card hover spotlight: writes --mx / --my on the card under the pointer */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    let raf = 0;

    const onMove = (e) => {
      const card = e.target.closest ? e.target.closest(".er-card") : null;
      if (!card || !root.contains(card)) return;

      const { clientX, clientY } = e;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${clientX - rect.left}px`);
        card.style.setProperty("--my", `${clientY - rect.top}px`);
      });
    };

    root.addEventListener("pointermove", onMove);
    return () => {
      cancelAnimationFrame(raf);
      root.removeEventListener("pointermove", onMove);
    };
  }, []);

  const [club, setClub] = useState("All Partners");
  const [fromDate, setFromDate] = useState(DEFAULT_FROM);
  const [toDate, setToDate] = useState(DEFAULT_TO);
  const [selectedEvent, setSelectedEvent] = useState("");
  const [format, setFormat] = useState("csv");
  const [modal, setModal] = useState(null); // "payslip" | null
  const [checking, setChecking] = useState(false);
  const [toast, setToast] = useState(null); // { ok, message }
  const checkTimer = useRef(null);
  const [activeAction, setActiveAction] = useState(""); // last clicked button

  const clubSelected = club !== "All Partners";

  const available = completedEvents.filter(
    (e) => e.club === club && e.date >= fromDate && e.date <= toDate
  );

  const eventOptions = available.map((e) => ({
    value: e.id,
    label: e.name,
    description: fmtDate(e.date),
  }));

  const changeClub = (value) => {
    setClub(value);
    setSelectedEvent("");
  };

  const changeFrom = (date) => {
    setFromDate(date);
    if (date > toDate) setToDate(date);
    setSelectedEvent("");
  };

  const changeTo = (date) => {
    setToDate(date);
    if (date < fromDate) setFromDate(date);
    setSelectedEvent("");
  };

  const applyQuickRange = (range) => {
    const [s, e] = range.get();
    setFromDate(formatISO(s));
    setToDate(formatISO(e));
    setSelectedEvent("");
  };

  const resetFilters = () => {
    setClub("All Partners");
    setFromDate(DEFAULT_FROM);
    setToDate(DEFAULT_TO);
    setSelectedEvent("");
  };

  const current = available.find((e) => e.id === selectedEvent);

  // forget an old result when the selected event changes
  useEffect(() => {
    setChecking(false);
    setToast(null);
    return () => clearTimeout(checkTimer.current);
  }, [selectedEvent]);

  // hide the message after a few seconds
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const checkScanners = () => {
    if (!current || checking) return;
    setToast(null);
    setChecking(true);

    // dummy delay: replace with your scanner status API call
    checkTimer.current = setTimeout(() => {
      setChecking(false);
      setToast(scannerResult(current));
    }, 900);
  };

  const handleDownload = () => {
    if (!current) return;
    if (onDownload) return onDownload(current, format);

    const save = format === "xlsx" ? downloadXlsx : downloadCsv;
    save(`${fileName(current.name)}-summary.${format}`, summaryRows(current));
  };

  const handleInvoice = () => {
    if (!current) return;
    if (onDownloadInvoice) return onDownloadInvoice(current);
    invoicePdf(current);
  };

  const handlePayslip = (ev, slip) => {
    if (onDownloadPayslip) return onDownloadPayslip(ev, slip);
    return payslipPdf(ev, slip, logoSrc);
  };

  const activeRangeKey = quickRanges.find((r) => {
    const [s, e] = r.get();
    return formatISO(s) === fromDate && formatISO(e) === toDate;
  })?.key;

  return (
    <ThemeContext.Provider value={activeTheme}>
    <div className="event-end-page" data-theme={activeTheme} ref={rootRef}>
      {/* HEADER */}
      <header className="er-header">
        <h2>
          Event End <span>Report</span>
        </h2>
        <p className="er-subtitle">
          {clubSelected
            ? `${club} · ${fmtDate(fromDate)} to ${fmtDate(toDate)}`
            : "Choose a club to begin"}
        </p>
      </header>

      {/* CLUB FILTER */}
      <section className="er-card er-club-card">
        <div className="er-card-head">
          <h3>Filters</h3>
          <span className="er-status">
            {clubSelected ? "1 filter applied" : "No filters applied"}
          </span>
        </div>

        <div className="er-club-field">
          <Select
            label="Club (Admin)"
            value={club}
            options={clubs}
            onChange={changeClub}
            icon={<IconClub />}
            onClear={clubSelected ? () => changeClub("All Partners") : undefined}
          />
        </div>

        {!clubSelected && (
          <p className="er-hint">
            <i />
            Select a club to set the event date range and load completed events.
          </p>
        )}
      </section>

      {/* DATE RANGE + COMPLETED EVENTS (after a club is chosen) */}
      {clubSelected && (
        <section className="er-card er-main-card">
          {/* DATE RANGE */}
          <div className="er-card-head er-card-head--top">
            <div>
              <h3>Event Date Range</h3>
              <p className="er-desc">
                Filters events by start date and matches the sales report. Pick
                ongoing, upcoming, or past dates.
              </p>
            </div>

            <span className="er-badge">{club}</span>
          </div>

          <div className="er-date-fields">
            <DatePicker
              label="From"
              value={fromDate}
              onChange={changeFrom}
              rangeStart={fromDate}
              rangeEnd={toDate}
            />

            <DatePicker
              label="To"
              value={toDate}
              onChange={changeTo}
              rangeStart={fromDate}
              rangeEnd={toDate}
            />
          </div>

          <div className="er-actions">
            <div className="er-pills">
              {quickRanges.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  className={`er-pill${activeRangeKey === r.key ? " is-active" : ""}`}
                  onClick={() => applyQuickRange(r)}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <button type="button" className="er-reset" onClick={resetFilters}>
              Reset filters
            </button>
          </div>

          <div className="er-divider" />

          {/* COMPLETED EVENTS */}
          <div className="er-card-head er-card-head--top">
            <div>
              <h3>Completed Events</h3>
              <p className="er-desc">
                Download the full event summary after all scanner devices have
                synced and closed. Separate from the sales report event filter
                above.
              </p>
            </div>
          </div>

          <div className="er-download-row">
            <div className="er-completed-field">
              <Select
                label="Completed Event"
                value={selectedEvent}
                options={eventOptions}
                onChange={setSelectedEvent}
                onClear={selectedEvent ? () => setSelectedEvent("") : undefined}
                icon={<IconTicket />}
                disabled={available.length === 0}
                placeholder={
                  available.length === 0
                    ? "No completed events in this date range"
                    : "Select a completed event"
                }
              />
            </div>

            <div className="er-download-actions">
              <div className="er-format">
                <Select
                  label="File format"
                  hideLabel
                  value={format}
                  options={FORMATS}
                  onChange={setFormat}
                />
              </div>

              {[
                {
                  key: "scanner",
                  label: checking ? "Checking..." : "Check Scanner Status",
                  run: checkScanners,
                  icon: checking && <i className="er-spinner" />,
                  busy: checking,
                },
                { key: "summary", label: "Download Event Summary", run: handleDownload, icon: <IconDownload /> },
                { key: "invoice", label: "Download Invoice", run: handleInvoice },
                { key: "payslip", label: "Payslip", run: () => setModal("payslip") },
              ].map((action) => {
                const isActive = Boolean(current) && activeAction === action.key;

                return (
                  <button
                    key={action.key}
                    type="button"
                    className={`er-action${isActive ? " is-active" : ""}`}
                    aria-pressed={isActive}
                    disabled={!current || action.busy}
                    onClick={() => {
                      setActiveAction(action.key);
                      action.run();
                    }}
                  >
                    {action.icon}
                    {action.label}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="er-count">
            {available.length} completed event{available.length === 1 ? "" : "s"} between{" "}
            {fmtDate(fromDate)} and {fmtDate(toDate)}
          </p>
        </section>
      )}

      {modal === "payslip" && current && (
        <PayslipModal event={current} onClose={() => setModal(null)} onDownload={handlePayslip} />
      )}

      {toast && <Toast toast={toast} onClose={() => setToast(null)} />}
    </div>
    </ThemeContext.Provider>
  );
}
