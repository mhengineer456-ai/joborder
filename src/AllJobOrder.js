import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BACKEND_API_URL, CUTTING_SPREADSHEET_ID } from "./config/api";

/** ====== set these ====== */
const API_KEY = "AIzaSyAomDFBkOySlIxKWSKGHe6ATv9gvaBr7uk";
const SHEET_ID = "1fKSwGBIpzWEFk566WRQ4bzQ0anJlmasoY8TwrTLQHXI";
const TAB_NAME = "JobOrder";
const TRACKING_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbzV1WU0QyYN1brvsX1GNttlehah1eQMsgpnBshjRXpf7GxW2KfFJyYNqPGJiclE0NRX/exec"; // Original PDF tracking URL
const QR_SCAN_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbzFNn-bwuxvmGt7tu5SZnBtxRNLlpMa056e5Awi09TBrZkoMJICq6aVEMrILBGfb08uMQ/exec"; // New QR code scanning URL
const TRACKING_SHEET_ID = "1jTju43L6-M1_f-zl67IMsI-sj7RMiLXOXN6z0vzSyck"; // Your tracking sheet ID
const TRACKING_TAB_NAME = "PDF_Log"; // Tab name for tracking



/** ====== sheet columns ====== */
/** ====== sheet columns ====== */
/** ====== sheet columns ====== */
// Update this section around line 20
// Update this section around line 20
const HEADERS = [
  "Job Order No", "Date", "Fabric", "Brand", "Shade", "Size", "Quantity", "Unit",
  "Party Name", "Garment Type", "Section", "Season", "Emb", "Emb Details",
  "Printing", "Printing Details", "Pattern", "Style", "Remarks", "Direct Stitching",
  "Submitted By", "Image URL", "Lot Number", "Component", "Priority",
  "Tape/Lace", "Bottom Type", "Zip", "Sticker",
  "Collar", "Bone", "FULL BAJU",
  "FABRIC_SUPERVISOR", "Order No."  // Add these two new columns
];
// Function to log PDF generation to Google Sheets
const logPdfGeneration = async (row, pdfType, status = "Generated", notes = "") => {
  try {
    const jobOrderNo = row?.["Job Order No"] || "";
    const lotNumber = row?.["Lot Number"] || "";
    const generatedBy = "JobOrders Component";
    const fileName = `JobOrder_${jobOrderNo}_${new Date().toISOString().slice(0, 10)}.pdf`;

    let ipAddress = "";
    try {
      const ipResponse = await fetch('https://api.ipify.org?format=json');
      const ipData = await ipResponse.json();
      ipAddress = ipData.ip;
    } catch (e) {
      console.log("Could not fetch IP:", e);
    }

    const sessionId = Math.random().toString(36).substring(2, 15) +
      Math.random().toString(36).substring(2, 15);

    const trackingData = {
      trackingSheetId: TRACKING_SHEET_ID,
      tabName: TRACKING_TAB_NAME,
      jobOrderNo: jobOrderNo,
      lotNumber: lotNumber,
      generatedBy: generatedBy,
      fileName: fileName,
      ipAddress: ipAddress,
      sessionId: sessionId,
      status: status,
      pdfType: pdfType,
      notes: notes,
      updateMainSheet: true,
      mainSheetId: SHEET_ID,
      mainTabName: TAB_NAME
    };

    await fetch(TRACKING_WEB_APP_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(trackingData)
    });

    console.log(`PDF generation logged for ${pdfType}: ${jobOrderNo}`);
  } catch (error) {
    console.error("Failed to log PDF generation:", error);
  }
};
/* ---------- helpers ---------- */
async function loadJsPDF() {
  const mod = await import("jspdf");
  return mod.jsPDF || mod.default;
}
const pause = (ms = 0) => new Promise((r) => setTimeout(r, ms));

function withTimeout(promise, ms = 4000) {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(""), ms);
    promise.then((v) => { clearTimeout(t); resolve(v); })
      .catch(() => { clearTimeout(t); resolve(""); });
  });
}
function drawStar(doc, x, y, size = 12) {
  const spikeCount = 5;
  const outerRadius = size;
  const innerRadius = size / 2;
  const rotation = Math.PI / 2 * 3;

  // Create points for the star
  const points = [];
  for (let i = 0; i < spikeCount; i++) {
    // Outer point
    points.push([
      x + Math.cos(rotation + i * 2 * Math.PI / spikeCount) * outerRadius,
      y + Math.sin(rotation + i * 2 * Math.PI / spikeCount) * outerRadius
    ]);

    // Inner point
    points.push([
      x + Math.cos(rotation + (i + 0.5) * 2 * Math.PI / spikeCount) * innerRadius,
      y + Math.sin(rotation + (i + 0.5) * 2 * Math.PI / spikeCount) * innerRadius
    ]);
  }

  // Set drawing properties
  doc.setFillColor(0, 0, 0);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.5);

  // Create a polygon path - use lowercase 'f' for fill
  doc.setLineJoin('miter');
  doc.setLineCap('butt');

  // Start the path at the first point
  doc.moveTo(points[0][0], points[0][1]);

  // Draw lines to all other points
  for (let i = 1; i < points.length; i++) {
    doc.lineTo(points[i][0], points[i][1]);
  }

  // Close the path back to the start
  doc.lineTo(points[0][0], points[0][1]);

  // Fill and stroke the path
  doc.fill();    // Fill the shape
  doc.stroke();  // Draw the outline
}

function tryParseDateToISO(s) {
  if (!s) return "";
  const d1 = new Date(s);
  if (!isNaN(d1)) return d1.toISOString();
  const m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})$/);
  if (m) {
    const dd = Number(m[1]), mm = Number(m[2]),
      yyyy = Number(m[3] < 100 ? 2000 + Number(m[3]) : m[3]);
    const d2 = new Date(yyyy, mm - 1, dd);
    if (!isNaN(d2)) return d2.toISOString();
  }
  return "";
}
function pickDateISO(row) {
  const candidates = [row["Created At (ISO)"], row["Date"]].filter(Boolean);
  for (const s of candidates) {
    const iso = tryParseDateToISO(s);
    if (iso) return iso;
  }
  return "";
}
function normalizePriority(v) {
  const s = String(v || "").trim().toUpperCase();

  // Check for LOT REPEATED or REPEATED (with anything after it)
  if (s.includes("REPEATED") || s.includes("LOT_REPEATED")) {
    return ""; // Return empty string - will show as "—" in the UI
  }

  // Check for Super Urgent Lot
  if (s.includes("SUPER")) return "SUPER URGENT LOT";

  // Check for regular priorities
  if (s.startsWith("H")) return "HIGH";
  if (s.startsWith("M")) return "MEDIUM";
  if (s.startsWith("L")) return "LOW";

  return "";
}
function priorityClass(level) {
  switch (level) {
    case "SUPER URGENT LOT": return "jox-prio jox-prio--urgent";
    case "HIGH": return "jox-prio jox-prio--high";
    case "MEDIUM": return "jox-prio jox-prio--med";
    case "LOW": return "jox-prio jox-prio--low";
    default: return "jox-prio";
  }
}

function formatDateForPdf(input) {
  const iso = tryParseDateToISO(input);
  if (!iso) return input || "";
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "2-digit" });
}
function getCell(row, idx) {
  if (idx == null) return "";
  return (row[idx] ?? "").toString().trim();
}
function csvCell(v) {
  const s = String(v ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
function formatCell(header, value) {
  if (header === "Quantity" && typeof value === "number") {
    return new Intl.NumberFormat().format(value);
  }
  if ((header === "Date" || header === "Created At (ISO)") && value) {
    const d = new Date(value);
    if (!isNaN(d)) return d.toLocaleDateString();
  }
  return value ?? "";
}
function extractDriveFileId(url) {
  try {
    const u = new URL(url);
    const m = u.pathname.match(/\/file\/d\/([^/]+)/) || u.search.match(/[?&]id=([^&]+)/);
    return m ? m[1] : "";
  } catch { return ""; }
}
function driveUcUrl(fileId) {
  return `https://drive.google.com/uc?export=download&id=${fileId}`;
}
function getEmbeddableImageSrc(raw) {
  const s = (raw || "").toString().trim();
  if (!s) return "";
  const id = extractDriveFileId(s);
  if (id) return `https://drive.google.com/file/d/${id}/preview`;
  return s;
}

/** light image loader for jsPDF (downscale, jpeg) */
async function loadImageAsBase64ForPdf(url, opts = {}) {
  return new Promise((resolve) => {
    try {
      const fileId = extractDriveFileId(url);
      const direct = fileId ? driveUcUrl(fileId) : (url || "").toString().trim();
      if (!direct) return resolve("");

      const clean = direct.replace(/^https?:\/\//, "");
      const proxied = `https://images.weserv.nl/?url=${encodeURIComponent(clean)}`;

      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          // A4 @ 72dpi: content width ~ 500–520pt; 880px is plenty for print
          const maxW = opts.maxWidth || 880;
          const maxH = opts.maxHeight || 880;
          let { width, height } = img;

          if (width > maxW || height > maxH) {
            const r = Math.min(maxW / width, maxH / height);
            width = Math.max(1, Math.floor(width * r));
            height = Math.max(1, Math.floor(height * r));
          }

          const canvas = document.createElement("canvas");
          canvas.width = width; canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);

          canvas.toBlob(
            (blob) => {
              if (!blob) return resolve("");
              const fr = new FileReader();
              fr.onloadend = () => resolve(fr.result || "");
              fr.readAsDataURL(blob);
            },
            "image/jpeg",
            0.65
          );
        } catch { resolve(""); }
      };
      img.onerror = () => resolve("");
      img.src = proxied;
    } catch { resolve(""); }
  });
}

/** Load QRCode.js library dynamically from CDN */
const loadQRCodeLib = () => {
  return new Promise((resolve) => {
    if (window.QRCode) return resolve(window.QRCode);
    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";
    script.onload = () => resolve(window.QRCode);
    script.onerror = () => resolve(null);
    document.body.appendChild(script);
  });
};

/** Generate QR code as Base64 locally using QRCode.js */
const getQrCodeBase64 = async (data) => {
  const QRCodeLib = await loadQRCodeLib();
  if (!QRCodeLib) return "";

  return new Promise((resolve) => {
    try {
      const container = document.createElement("div");
      container.style.position = "absolute";
      container.style.left = "-9999px";
      container.style.top = "-9999px";
      document.body.appendChild(container);

      new QRCodeLib(container, {
        text: data,
        width: 150,
        height: 150,
        colorDark: "#000000",
        colorLight: "#ffffff",
        correctLevel: QRCodeLib.CorrectLevel.M
      });

      const checkAndExtract = () => {
        const canvas = container.querySelector("canvas");
        if (canvas) {
          const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
          document.body.removeChild(container);
          resolve(dataUrl);
          return true;
        }
        const img = container.querySelector("img");
        if (img && img.src && img.src.startsWith("data:")) {
          document.body.removeChild(container);
          resolve(img.src);
          return true;
        }
        return false;
      };

      if (!checkAndExtract()) {
        let attempts = 0;
        const interval = setInterval(() => {
          attempts++;
          if (checkAndExtract() || attempts > 10) {
            clearInterval(interval);
            if (attempts > 10) {
              if (container.parentNode) document.body.removeChild(container);
              resolve("");
            }
          }
        }, 50);
      }
    } catch (err) {
      console.error("Local QR generation failed:", err);
      resolve("");
    }
  });
};

/** Draw a clean vector fallback QR code offline */
const drawVectorQrCode = (doc, x, y, size) => {
  doc.setDrawColor(0, 0, 0);
  doc.setFillColor(0, 0, 0);

  // 1. Draw outer boundary box
  doc.setLineWidth(1.0);
  doc.rect(x, y, size, size, "S");

  // 2. Draw 3 corner finder patterns
  const finderSize = size * 0.22;
  const innerSize = size * 0.10;
  const innerOffset = (finderSize - innerSize) / 2;

  // Top-left
  doc.rect(x + 2, y + 2, finderSize, finderSize, "S");
  doc.rect(x + 2 + innerOffset, y + 2 + innerOffset, innerSize, innerSize, "F");

  // Top-right
  doc.rect(x + size - finderSize - 2, y + 2, finderSize, finderSize, "S");
  doc.rect(x + size - finderSize - 2 + innerOffset, y + 2 + innerOffset, innerSize, innerSize, "F");

  // Bottom-left
  doc.rect(x + 2, y + size - finderSize - 2, finderSize, finderSize, "S");
  doc.rect(x + 2 + innerOffset, y + size - finderSize - 2 + innerOffset, innerSize, innerSize, "F");

  // 3. Draw alignment pattern bottom-right
  const alignSize = size * 0.08;
  const ax = x + size - alignSize - 8;
  const ay = y + size - alignSize - 8;
  doc.rect(ax, ay, alignSize, alignSize, "S");
  doc.rect(ax + alignSize / 3, ay + alignSize / 3, alignSize / 3, alignSize / 3, "F");

  // 4. Draw timing lines (dashed)
  doc.setLineWidth(0.5);
  if (typeof doc.setLineDash === 'function') {
    doc.setLineDash([2, 2], 0);
  }
  doc.line(x + finderSize + 4, y + finderSize / 2 + 2, x + size - finderSize - 4, y + finderSize / 2 + 2);
  doc.line(x + finderSize / 2 + 2, y + finderSize + 4, x + finderSize / 2 + 2, y + size - finderSize - 4);
  if (typeof doc.setLineDash === 'function') {
    doc.setLineDash([], 0); // Reset
  }

  // 5. Draw simulated QR content pixels
  const cell = size / 15;
  const drawCell = (col, row, w = 1, h = 1) => {
    doc.rect(x + col * cell, y + row * cell, cell * w, cell * h, "F");
  };

  drawCell(6, 4, 2, 1);
  drawCell(8, 2, 1, 2);
  drawCell(10, 5, 2, 2);
  drawCell(5, 7, 1, 3);
  drawCell(7, 8, 3, 1);
  drawCell(8, 10, 2, 2);
  drawCell(11, 8, 2, 1);
  drawCell(4, 11, 2, 1);
  drawCell(5, 12, 1, 2);
  drawCell(11, 11, 1, 2);
};

/** Generate RFD shrinkage check instruction box as Base64 image using HTML Canvas */
const getRfdInstructionBoxImage = async (width = 310, height = 80) => {
  return new Promise(async (resolve) => {
    try {
      if (typeof document === "undefined") return resolve("");

      if (document.fonts && typeof document.fonts.ready?.then === "function") {
        try {
          await document.fonts.ready;
        } catch { }
      }

      const scale = 3;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve("");

      ctx.scale(scale, scale);

      // Background
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);

      // Outer border matching other stickers
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(0.75, 0.75, width - 1.5, height - 1.5);

      // Hindi instruction lines (with RFD and SHRINKAGE in English)
      ctx.fillStyle = "#000000";
      const fontFamily = '"Noto Sans Devanagari", "Nirmala UI", "Mangal", "Arial Unicode MS", "Segoe UI", sans-serif';

      ctx.font = `bold 10px ${fontFamily}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("कटिंग से पहले RFD की SHRINKAGE चेक करें।", width / 2, 13);
      ctx.fillText("SHRINKAGE के अनुसार ही PATTERN लगाएं।", width / 2, 25);

      // Separator line
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(10, 34);
      ctx.lineTo(width - 10, 34);
      ctx.stroke();

      // Signature lines for individual cutting masters
      ctx.font = `bold 8.5px ${fontFamily}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";

      const masters = [
        { name: "MONU MASTER JI:", y: 45 },
        { name: "ASLAM MASTER JI:", y: 58 },
        { name: "RAHUL MASTER JI:", y: 70 },
      ];

      const lineStartX = 98;
      const lineEndX = width - 12;

      masters.forEach((m) => {
        ctx.fillText(m.name, 12, m.y);
        ctx.beginPath();
        ctx.moveTo(lineStartX, m.y + 1);
        ctx.lineTo(lineEndX, m.y + 1);
        ctx.stroke();
      });

      const dataUrl = canvas.toDataURL("image/png");
      resolve(dataUrl);
    } catch (e) {
      console.warn("Failed to generate RFD box canvas image:", e);
      resolve("");
    }
  });
};

/** Vector fallback if canvas image fails */
const drawFallbackRfdBox = (doc, x, y, width, height) => {
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(1.5);
  doc.rect(x, y, width, height);

  doc.setFillColor(255, 255, 255);
  doc.rect(x, y, width, height, "F");

  doc.setFont("Helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(0, 0, 0);
  doc.text("RFD KI SHRINKAGE CHECK KARNI HAI KAATNA S PEHLA,", x + width / 2, y + 13, { align: "center" });
  doc.text("SHRINKAGE K HISAB SE HI PATTERN LGANA HAI.", x + width / 2, y + 25, { align: "center" });

  doc.setLineWidth(0.8);
  doc.line(x + 10, y + 34, x + width - 10, y + 34);

  doc.setFont("Helvetica", "bold");
  doc.setFontSize(7.5);
  const lineStartX = x + 98;
  const lineEndX = x + width - 12;

  doc.text("MONU MASTER JI:", x + 12, y + 45);
  doc.line(lineStartX, y + 46, lineEndX, y + 46);

  doc.text("ASLAM MASTER JI:", x + 12, y + 58);
  doc.line(lineStartX, y + 59, lineEndX, y + 59);

  doc.text("RAHUL MASTER:", x + 12, y + 71);
  doc.line(lineStartX, y + 72, lineEndX, y + 72);
};

/** Generate post-cutting Pattern check instruction as Base64 image using HTML Canvas */
const getPatternCheckInstructionImage = async (width = 116, height = 24) => {
  return new Promise(async (resolve) => {
    try {
      if (typeof document === "undefined") return resolve("");
      if (document.fonts && typeof document.fonts.ready?.then === "function") {
        try {
          await document.fonts.ready;
        } catch { }
      }
      const scale = 3;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve("");

      ctx.scale(scale, scale);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = "#000000";
      const fontFamily = '"Noto Sans Devanagari", "Nirmala UI", "Mangal", "Arial Unicode MS", "Segoe UI", sans-serif';
      ctx.font = `bold 8.2px ${fontFamily}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("कटिंग के बाद Pattern", width / 2, 7.5);
      ctx.fillText("लगाकर चेक करना है।", width / 2, 17.5);

      resolve(canvas.toDataURL("image/png"));
    } catch (e) {
      console.warn("Canvas Pattern check box generation failed", e);
      resolve("");
    }
  });
};

function parseShades(value) {
  return String(value || "")
    .split(/[,\/&+]|(?:\s{2,})/)
    .map((s) => s.trim())
    .filter(Boolean);
}
function cmpSmart(a, b) {
  const A = String(a ?? "").trim();
  const B = String(b ?? "").trim();
  // try numeric compare if both contain a number
  const nA = Number((A.match(/[\d.]+/) || [""])[0]);
  const nB = Number((B.match(/[\d.]+/) || [""])[0]);
  const bothNum = Number.isFinite(nA) && Number.isFinite(nB);
  if (bothNum) return nA - nB;
  return A.localeCompare(B, undefined, { numeric: true, sensitivity: "base" });
}
function inRange(value, start, end) {
  if (!start && !end) return true;
  if (start && cmpSmart(value, start) < 0) return false;
  if (end && cmpSmart(value, end) > 0) return false;
  return true;
}

/* ========== Searchable Dropdown Component ========== */
function SearchableSelect({
  value = "",
  onChange,
  options = [],
  placeholder = "Select...",
  searchPlaceholder = "Search...",
  allowCustom = true,
  width = "100%",
  fontWeight = 600,
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0, width: 240, openUp: false });
  const wrapRef = useRef(null);
  const menuRef = useRef(null);
  const inputRef = useRef(null);

  const normalizedOpts = useMemo(() => {
    return (options || []).map((opt) =>
      typeof opt === "string" ? { label: opt, sublabel: "" } : { label: String(opt.label || ""), sublabel: String(opt.sublabel || "") }
    );
  }, [options]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return normalizedOpts;
    return normalizedOpts.filter(
      (o) => o.label.toLowerCase().includes(q) || o.sublabel.toLowerCase().includes(q)
    );
  }, [normalizedOpts, search]);

  const updatePosition = () => {
    if (!wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 260 && rect.top > 260;
    setMenuPos({
      top: openUp ? rect.top - 4 : rect.bottom + 4,
      left: Math.min(rect.left, window.innerWidth - Math.max(rect.width, 250) - 12),
      width: Math.max(rect.width, 250),
      openUp,
    });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    setTimeout(() => inputRef.current?.focus(), 20);
    const onDocClick = (e) => {
      if (
        wrapRef.current &&
        !wrapRef.current.contains(e.target) &&
        (!menuRef.current || !menuRef.current.contains(e.target))
      ) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open]);

  const upperSearch = search.trim().toUpperCase();
  const hasExact = normalizedOpts.some((o) => o.label.toUpperCase() === upperSearch);

  return (
    <div ref={wrapRef} style={{ position: "relative", width }}>
      <button
        type="button"
        onClick={() => {
          setSearch("");
          setOpen((o) => !o);
        }}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "6px",
          padding: "6px 9px",
          borderRadius: "8px",
          border: open ? "1.5px solid #2563eb" : "1px solid #cbd5e1",
          background: "#ffffff",
          color: value ? "#0f172a" : "#94a3b8",
          fontWeight: value ? fontWeight : 500,
          fontSize: "0.82rem",
          cursor: "pointer",
          textAlign: "left",
          boxShadow: open ? "0 0 0 3px rgba(37, 99, 235, 0.14)" : "none",
          minHeight: "33px",
        }}
      >
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>
          {value || placeholder}
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", flexShrink: 0 }}>
          {value && (
            <span
              role="button"
              tabIndex={-1}
              title="Clear"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
              }}
              style={{ color: "#94a3b8", fontSize: "0.85rem", lineHeight: 1, padding: "0 2px" }}
            >
              ×
            </span>
          )}
          <span style={{ color: "#64748b", fontSize: "0.68rem" }}>▼</span>
        </span>
      </button>

      {open && (
        <div
          ref={menuRef}
          style={{
            position: "fixed",
            top: menuPos.openUp ? "auto" : `${menuPos.top}px`,
            bottom: menuPos.openUp ? `${window.innerHeight - menuPos.top}px` : "auto",
            left: `${Math.max(8, menuPos.left)}px`,
            width: `${menuPos.width}px`,
            zIndex: 99999,
            background: "#ffffff",
            border: "1px solid #cbd5e1",
            borderRadius: "12px",
            boxShadow: "0 16px 40px rgba(15, 23, 42, 0.22)",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div style={{ padding: "8px", borderBottom: "1px solid #e2e8f0", background: "#f8fafc" }}>
            <input
              ref={inputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value.toUpperCase())}
              placeholder={searchPlaceholder}
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "7px 10px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                fontSize: "0.82rem",
                fontWeight: 600,
                outline: "none",
                color: "#0f172a",
              }}
            />
          </div>

          <div style={{ maxHeight: "230px", overflowY: "auto", padding: "4px" }}>
            {filtered.length === 0 && !allowCustom && (
              <div style={{ padding: "10px 12px", fontSize: "0.8rem", color: "#94a3b8", textAlign: "center" }}>
                No matches found
              </div>
            )}
            {filtered.map((opt, idx) => {
              const isSelected = String(value || "").toUpperCase() === opt.label.toUpperCase();

              return (
                <button
                  key={`${opt.label}-${idx}`}
                  type="button"
                  onClick={() => {
                    onChange(opt.label.toUpperCase());
                    setOpen(false);
                  }}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "8px",
                    padding: "7px 10px",
                    borderRadius: "8px",
                    border: "none",
                    background: isSelected ? "#eff6ff" : "transparent",
                    color: isSelected ? "#1d4ed8" : "#0f172a",
                    fontSize: "0.81rem",
                    fontWeight: isSelected ? 800 : 600,
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {opt.label}
                  </span>
                  {opt.sublabel && (
                    <span
                      style={{
                        fontSize: "0.66rem",
                        fontWeight: 800,
                        padding: "2px 6px",
                        borderRadius: "999px",
                        background: "#f1f5f9",
                        color: "#475569",
                        border: "1px solid #e2e8f0",
                        flexShrink: 0,
                      }}
                    >
                      {opt.sublabel}
                    </span>
                  )}
                </button>
              );
            })}
            {allowCustom && upperSearch && !hasExact && (
              <button
                type="button"
                onClick={() => {
                  onChange(upperSearch);
                  setOpen(false);
                }}
                style={{
                  width: "100%",
                  padding: "8px 10px",
                  marginTop: "2px",
                  borderRadius: "8px",
                  border: "1px dashed #93c5fd",
                  background: "#eff6ff",
                  color: "#1d4ed8",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                + Use "{upperSearch}"
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ========== Main Component (lighter PDF) ========== */
const JobOrders = ({ ambulanceOnly = false } = {}) => {
  const navigate = useNavigate();

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [pdfLandscapeBusy, setPdfLandscapeBusy] = useState(null);

  const [lastRow, setLastRow] = useState(null);

  // UI state
  const [q, setQ] = useState("");
  const [sort, setSort] = useState({ key: "Job Order No", dir: "asc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [joStart, setJoStart] = useState("");
  const [joEnd, setJoEnd] = useState("");
  const [lotStart, setLotStart] = useState("");
  const [lotEnd, setLotEnd] = useState("");

  // per-row PDF busy status (stores JO number; null = idle)
  const [pdfBusyId, setPdfBusyId] = useState(null);

  const [fFabric, setFFabric] = useState("");
  const [fBrand, setFBrand] = useState("");
  const [fShade, setFShade] = useState("");
  const [fParty, setFParty] = useState("");
  const [fSeason, setFSeason] = useState("");
  const [fSection, setFSection] = useState("");
  const [fPattern, setFPattern] = useState("");
  const [fLot, setFLot] = useState("");
  const [fUnit, setFUnit] = useState("");
  const [fDS, setFDS] = useState("");
  const [fSubmittedBy, setFSubmittedBy] = useState("");
  const [pdfBatchBusy, setPdfBatchBusy] = useState(null);
  const [timelineBusyId, setTimelineBusyId] = useState(null);
  const [accessoryOptions, setAccessoryOptions] = useState([]);
  const [supervisorOptions, setSupervisorOptions] = useState([]);
  const [departmentOptions, setDepartmentOptions] = useState([]);
  const [savedTimelinesByLot, setSavedTimelinesByLot] = useState({});
  const [midProcessUrgentByLot, setMidProcessUrgentByLot] = useState({});
  const [cuttingDoneLots, setCuttingDoneLots] = useState(() => new Set());
  const [stitchingDoneLots, setStitchingDoneLots] = useState(() => new Set());
  const [timelineModal, setTimelineModal] = useState({
    open: false,
    existingId: null,
    row: null,
    lotType: "TYPE 1 — URGENT FROM BEGINNING",
    filledBy: "Deepak Ji & Pintu",
    primaryFollowUp: "Deepak Ji",
    supportFollowUp: "Pintu",
    approvalBy: "Mohit Sir",
    approvalStatus: "Pending Mohit Sir Sign",
    remarks: "",
    stages: [],
    accessoryOrderSupervisor: "",
    accessorySupervisor: "Pooja",
    accessoryReadyDate: "",
    accessories: [],
  });
  const [fPriority, setFPriority] = useState("");
  const [fTapeLace, setFTapeLace] = useState("");
  const [fBottomType, setFBottomType] = useState("");
  const [fZip, setFZip] = useState("");
  const [fSticker, setFSticker] = useState(""); // Add this line
  const [fCollar, setFCollar] = useState("");
  const [fBone, setFBone] = useState("");
  const [fFullBaju, setFFullBaju] = useState("");
  const [fPdfStatus, setFPdfStatus] = useState(""); // "", "not_created", "created"
  const [showAdvFilters, setShowAdvFilters] = useState(false);

  const [generatedLots, setGeneratedLots] = useState(new Set()); // Track which lots have PDFs generated
  const [loadingGeneratedLots, setLoadingGeneratedLots] = useState(false);


  const [preview, setPreview] = useState({ open: false, src: "", alt: "" });
  // Default visible table columns: JobOrderNo, Date, Lot Number, Fabric, Garment Type, Brand, Style, Collar, Bone, Bottom Type, Sticker (and Actions)
  const VISIBLE_HEADERS = [
    "Job Order No", "Date", "Lot Number", "Fabric", "Garment Type", "Brand", "Style",
    "Collar", "Bone", "Bottom Type", "Sticker"
  ];
  const DETAIL_HEADERS = HEADERS.filter((h) => !VISIBLE_HEADERS.includes(h));
  const [expanded, setExpanded] = useState(() => new Set());

  /** ====== fetch only REAL rows ====== */
  const fetchData = async ({ isRefresh = false, signal } = {}) => {
    try {
      if (isRefresh) setRefreshing(true); else setLoading(true);
      setError("");

      // Fetch all rows from A1 through AW (no row limit)
      const range = `${encodeURIComponent(TAB_NAME)}!A1:AW`;
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${range}?key=${API_KEY}`;
      const res = await fetch(url, { signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data = await res.json();
      const values = data.values || [];
      if (values.length === 0) throw new Error("No data found.");

      setLastRow(values.length);

      const headerRow = values[0].map((h) => (h || "").trim());
      console.log("Sheet headers found:", headerRow); // Debug: see what columns exist

      const body = values.slice(1);

      const norm = (s) => s.replace(/\s+/g, " ").trim().toLowerCase();
      const hIndex = {};
      headerRow.forEach((h, i) => {
        const exact = h.trim();
        const normalized = norm(h);
        if (!(exact in hIndex)) hIndex[exact] = i;
        if (!(normalized in hIndex)) hIndex[normalized] = i;
      });

      console.log("Column index for 'Full Baju':", hIndex["Full Baju"]); // Debug: check if column found

      const parsed = body
        .filter((r) => r.some((cell) => (cell ?? "").toString().trim() !== ""))
        .map((r, i) => {
          const obj = {};
          HEADERS.forEach((H) => {
            obj[H] = getCell(r, hIndex[H]);
          });

          if (obj["Quantity"] !== "") {
            const n = Number(obj["Quantity"]);
            if (Number.isFinite(n)) obj["Quantity"] = n;
          }

          obj.__dateISO = pickDateISO(obj);
          obj.__sheetRow = i + 2; // header = 1

          // Debug: log first row's Full Baju value
          if (i === 0) {
            console.log("First row - Full Baju value:", obj["Full Baju"]);
            console.log("First row - All values:", obj);
          }

          return obj;
        });

      console.log("Total rows parsed:", parsed.length);
      console.log("Sample Full Baju values:", parsed.slice(0, 5).map(r => r["Full Baju"]));

      setRows(parsed);
    } catch (e) {
      if (e?.name !== "AbortError") {
        setError(`Failed to load: ${e.message}`);
        console.error("Fetch error:", e);
      }
    } finally {
      if (isRefresh) setRefreshing(false); else setLoading(false);
    }
  };



  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") setPreview({ open: false, src: "", alt: "" }); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // Add this new function to fetch already generated lots from PDF_log
  // Add this new function to fetch successfully generated lots from PDF_log
  // Fetch only Lot Numbers from the tracking sheet
  // Fetch only Lot Numbers from the tracking sheet
  // Fetch successfully generated lots from the tracking sheet
  const fetchAccessoryOptions = async () => {
    const candidates =
      typeof window !== "undefined" && window.location.hostname === "localhost"
        ? ["http://localhost:5002/api/timeline/accessories", "http://localhost:5000/api/timeline/accessories", `${BACKEND_API_URL}/timeline/accessories`]
        : [`${BACKEND_API_URL}/timeline/accessories`];
    for (const url of candidates) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          const json = await res.json();
          if (json.ok && Array.isArray(json.data)) {
            setAccessoryOptions(json.data);
            return;
          }
        }
      } catch {
        // try next
      }
    }
  };

  const fetchSavedTimelines = async () => {
    const candidates =
      typeof window !== "undefined" && window.location.hostname === "localhost"
        ? ["http://localhost:5002/api/timeline/list", "http://localhost:5000/api/timeline/list", `${BACKEND_API_URL}/timeline/list`]
        : [`${BACKEND_API_URL}/timeline/list`];
    for (const url of candidates) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          const json = await res.json();
          if (json.ok && Array.isArray(json.data)) {
            const byLot = {};
            json.data.forEach((item) => {
              const k = String(item.lot_number || "").trim();
              if (k && !byLot[k]) byLot[k] = item;
            });
            setSavedTimelinesByLot(byLot);
            return;
          }
        }
      } catch {
        // try next
      }
    }
  };

  const downloadSavedTimelinePdf = async (savedRecord) => {
    if (!savedRecord?.id) return;
    const candidates =
      typeof window !== "undefined" && window.location.hostname === "localhost"
        ? [
          `http://localhost:5002/api/timeline/pdf/${savedRecord.id}`,
          `http://localhost:5000/api/timeline/pdf/${savedRecord.id}`,
          `${BACKEND_API_URL}/timeline/pdf/${savedRecord.id}`,
        ]
        : [`${BACKEND_API_URL}/timeline/pdf/${savedRecord.id}`];

    for (const url of candidates) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          const blob = await res.blob();
          const blobUrl = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = blobUrl;
          a.download = savedRecord.pdf_filename || `TimelineReport_${savedRecord.lot_number || savedRecord.id}.pdf`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
          return;
        }
      } catch {
        // try next
      }
    }
    alert("Could not download saved Timeline PDF. Please check backend connection.");
  };

  const fetchSupervisorOptions = async () => {
    try {
      const sheetId = "1iBDfsxA9XEC9nhQE-ALBYlyGRZWOaCYvWsnGfYYbr1I";
      const range = encodeURIComponent("StitchingSupervisors!A1:G");
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${range}?key=${API_KEY}`;
      const res = await fetch(url);
      if (!res.ok) return;
      const json = await res.json();
      const vals = json.values || [];
      if (vals.length < 2) return;
      const hdrs = vals[0].map((h) => String(h || "").trim().toLowerCase());
      const nameIdx = hdrs.indexOf("name") !== -1 ? hdrs.indexOf("name") : 3;
      const deptIdx = hdrs.indexOf("department") !== -1 ? hdrs.indexOf("department") : 4;
      const seenNames = new Set();
      const seenDepts = new Set();
      const supItems = [];
      const depts = [];
      for (let i = 1; i < vals.length; i++) {
        const rawName = String(vals[i]?.[nameIdx] || "").trim().toUpperCase();
        const rawDept = String(vals[i]?.[deptIdx] || "").trim().toUpperCase();
        if (rawDept && !seenDepts.has(rawDept)) {
          seenDepts.add(rawDept);
          depts.push(rawDept);
        }
        const pairKey = `${rawName}:::${rawDept}`;
        if (rawName && !seenNames.has(pairKey)) {
          seenNames.add(pairKey);
          supItems.push({ label: rawName, sublabel: rawDept });
        }
      }
      if (supItems.length > 0) {
        setSupervisorOptions(supItems);
      }
      if (depts.length > 0) {
        setDepartmentOptions(depts);
      }
    } catch (err) {
      console.warn("Failed to fetch supervisor names:", err);
    }
  };

  const fetchMidProcessUrgentLots = async () => {
    const candidates =
      typeof window !== "undefined" && window.location.hostname === "localhost"
        ? [
          "http://localhost:5002/api/timeline/mid-process-urgent",
          "http://localhost:5000/api/timeline/mid-process-urgent",
          `${BACKEND_API_URL}/timeline/mid-process-urgent`,
        ]
        : [`${BACKEND_API_URL}/timeline/mid-process-urgent`];
    for (const url of candidates) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          const json = await res.json();
          if (json.ok && Array.isArray(json.data)) {
            const byLot = {};
            json.data.forEach((item) => {
              const k = String(item.lot_number || "").trim();
              if (k && !byLot[k]) byLot[k] = item;
            });
            setMidProcessUrgentByLot(byLot);
            return;
          }
        }
      } catch {
        // try next
      }
    }
  };

  const fetchCuttingIndexLots = async () => {
    try {
      const res = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${CUTTING_SPREADSHEET_ID}/values/${encodeURIComponent(
          "Index!A1:Z"
        )}?key=${API_KEY}`
      );
      if (!res.ok) return;
      const json = await res.json();
      const idxRows = json.values || [];
      const doneSet = new Set();
      const completedSet = new Set();
      if (idxRows.length > 0) {
        const idxHeaders = idxRows[0].map((h) => String(h || "").trim().toLowerCase());
        const lotCol = idxHeaders.indexOf("lot number") >= 0 ? idxHeaders.indexOf("lot number") : 0;
        const compCol = idxHeaders.indexOf("completed status") >= 0 ? idxHeaders.indexOf("completed status") : 21;
        idxRows.slice(1).forEach((r) => {
          const lotVal = String(r?.[lotCol] || "").trim().toUpperCase();
          if (lotVal) {
            doneSet.add(lotVal);
            if (String(r?.[compCol] || "").trim()) completedSet.add(lotVal);
          }
        });
      }
      setCuttingDoneLots(doneSet);
      setStitchingDoneLots(completedSet);
    } catch {
      // ignore non-blocking index fetch error
    }
  };

  useEffect(() => {
    fetchMidProcessUrgentLots();
    fetchCuttingIndexLots();
    if (ambulanceOnly) {
      fetchAccessoryOptions();
      fetchSupervisorOptions();
      fetchSavedTimelines();
    }
  }, [ambulanceOnly]);

  const openTimelineModal = (row, savedRecord = null) => {
    if (accessoryOptions.length === 0) {
      fetchAccessoryOptions();
    }
    if (supervisorOptions.length === 0) {
      fetchSupervisorOptions();
    }
    if (savedRecord) {
      let parsedStages = [];
      let parsedAccessories = [];
      try {
        parsedStages = JSON.parse(savedRecord.stages_json || "[]");
      } catch {
        parsedStages = [];
      }
      try {
        parsedAccessories = JSON.parse(savedRecord.accessories_json || "[]");
      } catch {
        parsedAccessories = [];
      }
      if (!Array.isArray(parsedAccessories) || parsedAccessories.length === 0) {
        parsedAccessories = [{ name: "", qtySpec: "", notes: "" }];
      }
      const savedAccOrderSup =
        parsedAccessories.find((a) => String(a?.orderSupervisor || "").trim())?.orderSupervisor || "";
      const savedAccSup =
        parsedAccessories.find((a) => String(a?.supervisor || "").trim())?.supervisor || "Pooja";
      const savedAccReadyDate =
        parsedAccessories.find((a) => String(a?.accessoryReadyDate || "").trim())?.accessoryReadyDate || "";

      setTimelineModal({
        open: true,
        existingId: savedRecord.id,
        row,
        lotType: savedRecord.lot_type || "TYPE 1 — URGENT FROM BEGINNING",
        filledBy: savedRecord.filled_by || "Deepak Ji & Pintu",
        primaryFollowUp: savedRecord.primary_follow_up || "Deepak Ji",
        supportFollowUp: savedRecord.support_follow_up || "Pintu",
        approvalBy: savedRecord.approval_by || "Mohit Sir",
        approvalStatus: savedRecord.approval_status || "Pending Mohit Sir Sign",
        remarks: savedRecord.remarks || String(row["Remarks"] || ""),
        stages: Array.isArray(parsedStages) && parsedStages.length > 0 ? parsedStages : [],
        accessoryOrderSupervisor: savedAccOrderSup,
        accessorySupervisor: savedAccSup,
        accessoryReadyDate: savedAccReadyDate,
        accessories: parsedAccessories,
      });
      return;
    }
    const excludedDepts = new Set([
      "ADMIN",
      "CRM",
      "MANAGER",
      "FILLING",
      "FOLDING",
      "CHECKING",
      "FEED UP",
      "WASHING",
      "ELASTIC",
    ]);
    const sheetDepts = (
      departmentOptions.length > 0
        ? departmentOptions
        : ["STITCHING", "PACKING", "OVELOCK", "KAJBUTTON", "PRESS"]
    )
      .map((d) => String(d || "").trim().toUpperCase())
      .filter((d) => d && !excludedDepts.has(d));

    const orderedDepts = [];
    const seenDeptSet = new Set();
    const pushDept = (deptName) => {
      const upper = String(deptName || "").trim().toUpperCase();
      if (upper && !seenDeptSet.has(upper)) {
        seenDeptSet.add(upper);
        orderedDepts.push(upper);
      }
    };

    ["CUTTING", "EMBROIDERY", "PRINTING", "STITCHING"].forEach(pushDept);
    sheetDepts.forEach((d) => {
      if (!["PACKING", "READY TO DISPATCH"].includes(d)) {
        pushDept(d);
      }
    });
    ["PACKING", "READY TO DISPATCH"].forEach(pushDept);

    const lotStr = String(row["Lot Number"] || "").trim();
    const lotUpper = lotStr.toUpperCase();
    const isDirectStitching =
      String(row["Direct Stitching"] || "").trim().toLowerCase() === "yes";
    const completedDepts = new Set();
    if (lotUpper && cuttingDoneLots.has(lotUpper)) completedDepts.add("CUTTING");
    try {
      const hist = JSON.parse(row["Challan History JSON"] || "[]");
      if (Array.isArray(hist)) {
        if (hist.some((h) => h?.embCompleted === true)) completedDepts.add("EMBROIDERY");
        if (hist.some((h) => h?.printCompleted === true)) completedDepts.add("PRINTING");
      }
    } catch {
      // ignore malformed JSON
    }
    if (lotUpper && stitchingDoneLots.has(lotUpper)) {
      completedDepts.add("STITCHING");
      completedDepts.add("OVELOCK");
      completedDepts.add("KAJBUTTON");
    }

    const midUrgent = midProcessUrgentByLot[lotStr] || null;
    const startStageUpper = midUrgent
      ? String(midUrgent.current_stage || "").trim().toUpperCase()
      : "";
    let finalDepts = orderedDepts;
    if (startStageUpper) {
      const idxInOrdered = orderedDepts.indexOf(startStageUpper);
      if (idxInOrdered >= 0) {
        finalDepts = orderedDepts.slice(idxInOrdered);
      } else {
        const packIdx = orderedDepts.indexOf("PACKING");
        finalDepts =
          packIdx >= 0
            ? [startStageUpper, ...orderedDepts.slice(packIdx)]
            : [startStageUpper, "PACKING", "READY TO DISPATCH"];
      }
    }
    if (completedDepts.size > 0) {
      finalDepts = finalDepts.filter((d) => !completedDepts.has(d));
    }
    if (isDirectStitching) {
      finalDepts = finalDepts.filter((d) => d !== "EMBROIDERY" && d !== "PRINTING");
    }
    const isMidProcessAuto = Boolean(midUrgent) || completedDepts.size > 0;

    const defaultStages = finalDepts.map((dept) => ({
      department: dept,
      responsiblePerson: "",
      status:
        dept === "EMBROIDERY"
          ? row["Emb"]
            ? "Pending"
            : "N/A"
          : dept === "PRINTING"
            ? row["Printing"]
              ? "Pending"
              : "N/A"
            : "Pending",
      startDate: "",
      targetDate: "",
      days: !midUrgent && dept === "CUTTING" ? "2" : !midUrgent && dept === "EMBROIDERY" && row["Emb"] ? "2" : "",
      notes: "",
    }));
    const initialAccessories = [
      ["Collar", row["Collar"]],
      ["Bone", row["Bone"]],
      ["Tape/Lace", row["Tape/Lace"]],
      ["Bottom Type", row["Bottom Type"]],
      ["Zip", row["Zip"]],
      ["Sticker", row["Sticker"]],
    ]
      .filter(([, val]) => {
        const s = String(val || "").trim();
        return s && s !== "-" && s.toLowerCase() !== "no" && s.toLowerCase() !== "na";
      })
      .map(([name, val]) => ({
        name,
        supervisor: "",
        targetDate: "",
        qtySpec: String(val).trim(),
        notes: "",
      }));

    if (initialAccessories.length === 0) {
      initialAccessories.push({ name: "", supervisor: "", targetDate: "", qtySpec: "", notes: "" });
    }

    const midUrgentRemarks = midUrgent
      ? [
        midUrgent.urgent_reason ? `TYPE 2 REASON: ${midUrgent.urgent_reason}` : "",
        midUrgent.special_instructions ? `INSTRUCTIONS: ${midUrgent.special_instructions}` : "",
        row["Remarks"] ? `JO REMARKS: ${row["Remarks"]}` : "",
      ]
        .filter(Boolean)
        .join(" | ")
      : String(row["Remarks"] || "");

    setTimelineModal({
      open: true,
      existingId: null,
      row,
      lotType: isMidProcessAuto
        ? `TYPE 2 — MID-PROCESS URGENT${
            startStageUpper || finalDepts[0] ? ` (FROM ${startStageUpper || finalDepts[0]})` : ""
          }`
        : "TYPE 1 — URGENT FROM BEGINNING",
      filledBy: (midUrgent?.requested_by || "Deepak Ji & Pintu"),
      primaryFollowUp: (midUrgent?.requested_by || "Deepak Ji"),
      supportFollowUp: "Pintu",
      approvalBy: (midUrgent?.approved_by || "Mohit Sir"),
      approvalStatus: "Pending Mohit Sir Sign",
      remarks: midUrgentRemarks,
      stages: defaultStages,
      accessoryOrderSupervisor: "",
      accessorySupervisor: "Pooja",
      accessoryReadyDate: "",
      accessories: initialAccessories,
    });
  };

  const addTimelineAccessory = () => {
    setTimelineModal((prev) => ({
      ...prev,
      accessories: [
        ...(prev.accessories || []),
        { name: "", supervisor: "", targetDate: "", qtySpec: "", notes: "" },
      ],
    }));
  };

  const updateTimelineAccessory = (idx, field, value) => {
    const nextVal = typeof value === "string" ? value.toUpperCase() : value;
    setTimelineModal((prev) => ({
      ...prev,
      accessories: (prev.accessories || []).map((acc, i) =>
        i === idx ? { ...acc, [field]: nextVal } : acc
      ),
    }));
  };

  const removeTimelineAccessory = (idx) => {
    setTimelineModal((prev) => ({
      ...prev,
      accessories: (prev.accessories || []).filter((_, i) => i !== idx),
    }));
  };

  const addDaysToIso = (isoDate, daysInt) => {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return "";
    const [y, m, d] = isoDate.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + Number(daysInt || 0)));
    return dt.toISOString().slice(0, 10);
  };

  const applyAccessoryDependencyToStages = (stages, accessoryReadyDate) => {
    const cleanReady = String(accessoryReadyDate || "").trim();
    if (!cleanReady || !Array.isArray(stages)) return stages;

    const stitchIdx = stages.findIndex(
      (s) => String(s?.department || "").trim().toUpperCase() === "STITCHING"
    );
    if (stitchIdx < 0) return stages;

    let maxUpstreamEnd = "";
    for (let i = 0; i < stitchIdx; i++) {
      const td = String(stages[i]?.targetDate || "").trim();
      if (td && (!maxUpstreamEnd || td > maxUpstreamEnd)) {
        maxUpstreamEnd = td;
      }
    }

    const effectiveStart =
      maxUpstreamEnd && maxUpstreamEnd > cleanReady ? maxUpstreamEnd : cleanReady;

    return stages.map((st, idx) => {
      if (idx !== stitchIdx) return st;
      const updated = { ...st, startDate: effectiveStart };
      const daysStr = String(updated.days || "").trim();
      if (/^\d+$/.test(daysStr)) {
        updated.targetDate = addDaysToIso(effectiveStart, Number(daysStr));
      } else if (updated.targetDate && updated.targetDate >= effectiveStart) {
        const d1 = new Date(effectiveStart);
        const d2 = new Date(updated.targetDate);
        if (!Number.isNaN(d1.getTime()) && !Number.isNaN(d2.getTime())) {
          updated.days = String(Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)));
        }
      }
      return updated;
    });
  };

  const updateAccessoryReadyDate = (nextDate) => {
    setTimelineModal((prev) => ({
      ...prev,
      accessoryReadyDate: nextDate,
      stages: applyAccessoryDependencyToStages(prev.stages || [], nextDate),
    }));
  };

  const updateTimelineStage = (idx, field, value) => {
    const isDateField = field === "startDate" || field === "targetDate";
    const nextVal = !isDateField && typeof value === "string" ? value.toUpperCase() : value;
    setTimelineModal((prev) => {
      let nextStages = prev.stages.map((st, i) => {
        if (i !== idx) return st;
        const updated = { ...st, [field]: nextVal };
        if (field === "days" && /^\d+$/.test(String(nextVal || "").trim()) && updated.startDate) {
          updated.targetDate = addDaysToIso(updated.startDate, Number(nextVal));
        } else if ((field === "startDate" || field === "targetDate") && updated.startDate && updated.targetDate) {
          const d1 = new Date(updated.startDate);
          const d2 = new Date(updated.targetDate);
          if (!Number.isNaN(d1.getTime()) && !Number.isNaN(d2.getTime())) {
            const diff = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
            updated.days = diff >= 0 ? String(diff) : "";
          }
        }
        return updated;
      });
      if (prev.accessoryReadyDate) {
        nextStages = applyAccessoryDependencyToStages(nextStages, prev.accessoryReadyDate);
      }
      return { ...prev, stages: nextStages };
    });
  };

  const addTimelineStage = () => {
    setTimelineModal((prev) => ({
      ...prev,
      stages: [
        ...prev.stages,
        { department: "", responsiblePerson: "", status: "Pending", startDate: "", targetDate: "", days: "", notes: "" },
      ],
    }));
  };

  const removeTimelineStage = (idx) => {
    setTimelineModal((prev) => ({
      ...prev,
      stages: prev.stages.filter((_, i) => i !== idx),
    }));
  };

  const computeOverallTimelineDays = (stages = []) => {
    const startTimes = [];
    const endTimes = [];
    for (const s of stages) {
      if (s.startDate) {
        const d = new Date(s.startDate);
        if (!Number.isNaN(d.getTime())) startTimes.push(d.getTime());
      }
      if (s.targetDate) {
        const d = new Date(s.targetDate);
        if (!Number.isNaN(d.getTime())) endTimes.push(d.getTime());
      }
    }
    if (startTimes.length > 0 && endTimes.length > 0) {
      const minStart = Math.min(...startTimes);
      const maxEnd = Math.max(...endTimes);
      const diff = Math.round((maxEnd - minStart) / (1000 * 60 * 60 * 24));
      return diff >= 0 ? diff : 0;
    }
    return stages.reduce((acc, s) => {
      const n = parseFloat(s.days);
      return Number.isFinite(n) && n > 0 ? acc + n : acc;
    }, 0);
  };

  const downloadTimelinePdf = async () => {
    const row = timelineModal.row;
    if (!row) return;
    const lotNumber = String(row["Lot Number"] ?? "").trim();
    const jo = String(row["Job Order No"] ?? "").trim();
    const busyKey = jo || lotNumber || "row";
    setTimelineBusyId(busyKey);

    try {
      const jsPDFConstructor = await loadJsPDF();
      const doc = new jsPDFConstructor({ orientation: "portrait", unit: "mm", format: "a4" });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const margin = 10;
      const contentW = pageW - margin * 2;

      // Load reference image if available (non-blocking fallback)
      let refImgData = "";
      const rawImg = String(row["Image URL"] || "").trim();
      if (rawImg) {
        try {
          refImgData = await loadImageAsBase64ForPdf(rawImg, { maxWidth: 420, maxHeight: 260 });
        } catch {
          refImgData = "";
        }
      }

      const totalPlannedDays = computeOverallTimelineDays(timelineModal.stages);

      const cleanDash = (v) => String(v || "-").replace(/—/g, "-");

      // Pure Black & White print-ready outer page frame
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.55);
      doc.roundedRect(6, 6, pageW - 12, pageH - 12, 2.5, 2.5);

      let y = 10;

      // 1. Black & White Executive Header Banner
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.55);
      doc.roundedRect(margin, y, contentW, 21, 2, 2, "FD");

      // Black-outlined MH monogram circle
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.6);
      doc.circle(margin + 9.5, y + 10.5, 6, "D");
      doc.setTextColor(0, 0, 0);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.text("MH", margin + 9.5, y + 12, { align: "center" });

      // Title & Subtitle in bold black
      doc.setTextColor(0, 0, 0);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13.5);
      doc.text("MOHIT HOSIERY  |  AMBULANCE LOT TIMELINE", margin + 19, y + 9);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.text("SOP: AMBULANCE / URGENT LOT MANAGEMENT", margin + 19, y + 15.2);

      // Right-aligned B&W badges
      doc.setFillColor(0, 0, 0);
      doc.roundedRect(pageW - margin - 42, y + 3, 38, 6.5, 1.5, 1.5, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.6);
      doc.text("SUPER URGENT", pageW - margin - 23, y + 7.4, { align: "center" });

      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.45);
      doc.roundedRect(pageW - margin - 48, y + 11.4, 44, 6.2, 1.5, 1.5, "FD");
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(7.4);
      doc.text(`LOT: ${lotNumber || "-"}  |  ${jo || "-"}`, pageW - margin - 26, y + 15.6, { align: "center" });

      y += 24;

      // 2. Meta Info Strip (B&W)
      doc.setFillColor(245, 245, 245);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.35);
      doc.roundedRect(margin, y, contentW, 8, 1.5, 1.5, "FD");
      doc.setTextColor(0, 0, 0);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.text(cleanDash(timelineModal.lotType || "TYPE 1 - URGENT FROM BEGINNING"), margin + 3.5, y + 5.2);
      doc.setFont("helvetica", "bold");
      doc.text(`Total Planned: ${totalPlannedDays} Days   |   Generated: ${new Date().toLocaleString()}`, pageW - margin - 3.5, y + 5.2, { align: "right" });

      y += 11.5;

      // 3. SOP Governance & Ownership Card (B&W)
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.4);
      doc.roundedRect(margin, y, contentW, 20, 2, 2, "FD");
      doc.setFillColor(240, 240, 240);
      doc.rect(margin + 0.3, y + 0.3, contentW - 0.6, 6.2, "F");
      doc.line(margin, y + 6.5, margin + contentW, y + 6.5);

      doc.setTextColor(0, 0, 0);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.8);
      doc.text("SOP PLANNING, FOLLOW-UP & APPROVAL GOVERNANCE", margin + 3.5, y + 4.5);

      const govCols = [
        ["FORM FILLED BY", timelineModal.filledBy || "Deepak Ji & Pintu"],
        ["PRIMARY FOLLOW-UP", timelineModal.primaryFollowUp || "Deepak Ji"],
        ["SUPPORT FOLLOW-UP", timelineModal.supportFollowUp || "Pintu"],
        ["MANDATORY APPROVAL", `${timelineModal.approvalBy || "Mohit Sir"} (${timelineModal.approvalStatus === "Approved & Signed by Mohit Sir" ? "Approved" : "Pending Sign"})`],
      ];
      const govW = (contentW - 7) / 4;
      govCols.forEach(([lbl, val], i) => {
        const gx = margin + 3.5 + i * govW;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.5);
        doc.setTextColor(0, 0, 0);
        doc.text(lbl, gx, y + 11.2);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.2);
        doc.setTextColor(0, 0, 0);
        doc.text(cleanDash(val).slice(0, 26), gx, y + 16.5);
      });

      y += 24;

      // 4. Lot & Order Passport (B&W)
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.4);
      doc.roundedRect(margin, y, contentW, 36, 2, 2, "FD");
      doc.setFillColor(240, 240, 240);
      doc.rect(margin + 0.3, y + 0.3, contentW - 0.6, 6.2, "F");
      doc.line(margin, y + 6.5, margin + contentW, y + 6.5);

      doc.setTextColor(0, 0, 0);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.8);
      doc.text("LOT & ORDER PASSPORT", margin + 3.5, y + 4.5);

      const passportItems = [
        ["JOB ORDER NO", jo || "-"],
        ["LOT NUMBER", lotNumber || "-"],
        ["ORDER DATE", formatCell("Date", row["Date"]) || "-"],
        ["PARTY NAME", row["Party Name"] || "-"],
        ["BRAND", row["Brand"] || "-"],
        ["FABRIC", row["Fabric"] || "-"],
        ["GARMENT TYPE", row["Garment Type"] || "-"],
        ["STYLE", row["Style"] || "-"],
        ["QUANTITY", `${row["Quantity"] || "-"} ${row["Unit"] || ""}`.trim()],
        ["PATTERN", row["Pattern"] || "-"],
        ["FABRIC SUPERVISOR", row["FABRIC_SUPERVISOR"] || "-"],
        ["SHADE", row["Shade"] || "-"],
      ];

      const pColW = (contentW - 7) / 4;
      passportItems.forEach(([lbl, val], idx) => {
        const col = idx % 4;
        const rIdx = Math.floor(idx / 4);
        const px = margin + 3.5 + col * pColW;
        const py = y + 11 + rIdx * 8.6;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.2);
        doc.setTextColor(0, 0, 0);
        doc.text(lbl, px, py);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(0, 0, 0);
        doc.text(cleanDash(val).slice(0, 26), px, py + 4);
      });

      y += 42;

      // 5. Department Timeline Plan Table (B&W)
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(0, 0, 0);
      doc.text("DEPARTMENT-WISE TIMELINE & SUPERVISOR SCHEDULE", margin, y);
      y += 3;

      const colWidths = [9, 30, 33, 21, 21, 12, 34, contentW - 160];
      const headers = ["#", "DEPARTMENT", "SUPERVISOR", "START", "TARGET", "DAYS", "NOTES", "SIGNATURE"];

      doc.setFillColor(235, 235, 235);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.45);
      doc.rect(margin, y, contentW, 8.5, "FD");
      doc.setTextColor(0, 0, 0);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.4);
      let cx = margin;
      headers.forEach((h, i) => {
        if (i > 0) doc.line(cx, y, cx, y + 8.5);
        doc.text(h, i === 0 || i === 5 ? cx + colWidths[i] / 2 : cx + 2, y + 5.6, i === 0 || i === 5 ? { align: "center" } : undefined);
        cx += colWidths[i];
      });
      y += 8.5;

      const formatShortDate = (d) => {
        if (!d) return "-";
        const parts = String(d).split("-");
        return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : String(d);
      };

      timelineModal.stages.forEach((st, idx) => {
        const rowH = 8.2;
        if (y + rowH > pageH - 18) {
          doc.addPage();
          doc.setDrawColor(0, 0, 0);
          doc.setLineWidth(0.55);
          doc.roundedRect(6, 6, pageW - 12, pageH - 12, 2.5, 2.5);
          y = 14;
          doc.setFillColor(235, 235, 235);
          doc.setDrawColor(0, 0, 0);
          doc.setLineWidth(0.45);
          doc.rect(margin, y, contentW, 8.5, "FD");
          doc.setTextColor(0, 0, 0);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(7.4);
          let hcx = margin;
          headers.forEach((h, i) => {
            if (i > 0) doc.line(hcx, y, hcx, y + 8.5);
            doc.text(h, i === 0 || i === 5 ? hcx + colWidths[i] / 2 : hcx + 2, y + 5.6, i === 0 || i === 5 ? { align: "center" } : undefined);
            hcx += colWidths[i];
          });
          y += 8.5;
        }
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.3);
        doc.rect(margin, y, contentW, rowH, "FD");

        const rowCells = [
          String(idx + 1).padStart(2, "0"),
          cleanDash(st.department),
          cleanDash(st.responsiblePerson),
          formatShortDate(st.startDate),
          formatShortDate(st.targetDate),
          st.days ? `${st.days}d` : "-",
          cleanDash(st.notes),
          "",
        ];

        let rx = margin;
        rowCells.forEach((cell, i) => {
          if (i > 0) {
            doc.setDrawColor(0, 0, 0);
            doc.setLineWidth(0.25);
            doc.line(rx, y, rx, y + rowH);
          }

          if (i === 0 || i === 5) {
            doc.setTextColor(0, 0, 0);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(i === 5 ? 7.8 : 7.4);
            doc.text(cell, rx + colWidths[i] / 2, y + 5.8, { align: "center" });
          } else if (i === 7) {
            // Blank Signature box for physical sign-off
          } else {
            doc.setTextColor(0, 0, 0);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(7.5);
            doc.text(String(cell).slice(0, i === 6 ? 20 : 18), rx + 1.8, y + 5.9);
          }
          rx += colWidths[i];
        });
        y += rowH;
      });

      y += 6;

      // 5B. Accessory Planning Table (B&W) if any accessories are filled
      const filledAccessories = (timelineModal.accessories || []).filter(
        (a) =>
          String(a.name || "").trim() ||
          String(a.supervisor || "").trim() ||
          String(a.qtySpec || "").trim() ||
          String(a.notes || "").trim()
      );

      // Page 1 ends with Remarks + Reference Image + Sign-Off Cards (Accessory Planning goes on Page 2)
      if (y + 68 > pageH - 10) {
        doc.addPage();
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.55);
        doc.roundedRect(6, 6, pageW - 12, pageH - 12, 2.5, 2.5);
        y = 14;
      }

      // 6. Two-Column Bottom Section: Remarks + Reference Image (B&W)
      const remH = 42;
      const leftW = contentW * 0.62;
      const rightW = contentW - leftW - 5;

      // Left: Remarks & SOP Note
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.4);
      doc.roundedRect(margin, y, leftW, remH, 2, 2, "FD");
      doc.setFillColor(240, 240, 240);
      doc.rect(margin + 0.3, y + 0.3, leftW - 0.6, 6.8, "F");
      doc.line(margin, y + 7.1, margin + leftW, y + 7.1);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.8);
      doc.setTextColor(0, 0, 0);
      doc.text("REMARKS & PRIORITY INSTRUCTIONS", margin + 3.5, y + 4.8);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.4);
      doc.setTextColor(0, 0, 0);
      const remLines = doc.splitTextToSize(cleanDash(timelineModal.remarks || "No additional remarks."), leftW - 7);
      doc.text(remLines.slice(0, 4), margin + 3.5, y + 12.5);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.2);
      doc.setTextColor(0, 0, 0);
      doc.text("SOP RULE: Zero delay allowed. Daily follow-up by Deepak Ji (Support: Pintu).", margin + 3.5, y + remH - 3.8);

      // Right: Reference Image
      const imgBoxX = margin + leftW + 5;
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.4);
      doc.roundedRect(imgBoxX, y, rightW, remH, 2, 2, "FD");
      doc.setFillColor(240, 240, 240);
      doc.rect(imgBoxX + 0.3, y + 0.3, rightW - 0.6, 6.8, "F");
      doc.line(imgBoxX, y + 7.1, imgBoxX + rightW, y + 7.1);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.8);
      doc.setTextColor(0, 0, 0);
      doc.text("REFERENCE IMAGE", imgBoxX + 3.5, y + 4.8);

      if (refImgData) {
        try {
          doc.addImage(refImgData, "JPEG", imgBoxX + 3, y + 8.5, rightW - 6, remH - 11, "lot_ref_img", "FAST");
        } catch {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(7.5);
          doc.setTextColor(0, 0, 0);
          doc.text("Image preview unavailable", imgBoxX + rightW / 2, y + remH / 2 + 2, { align: "center" });
        }
      } else {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(0, 0, 0);
        doc.text("No image attached", imgBoxX + rightW / 2, y + remH / 2 + 2, { align: "center" });
      }

      y += remH + 7.5;

      // 7. Three Sign-Off Cards at Footer (B&W)
      const sigW = (contentW - 8) / 3;
      const sigH = 20;
      const sigBlocks = [
        ["PREPARED BY", `${timelineModal.filledBy || "Deepak Ji & Pintu"}`],
        ["FOLLOW-UP HEAD", `${timelineModal.primaryFollowUp || "Deepak Ji"}`],
        ["MANDATORY APPROVAL", `${timelineModal.approvalBy || "Mohit Sir"}`],
      ];

      sigBlocks.forEach(([role, person], i) => {
        const sx = margin + i * (sigW + 4);
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.4);
        doc.roundedRect(sx, y, sigW, sigH, 1.8, 1.8, "FD");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.8);
        doc.setTextColor(0, 0, 0);
        doc.text(role, sx + 3, y + 4.5);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(0, 0, 0);
        doc.text(cleanDash(person), sx + 3, y + 9);
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.3);
        doc.line(sx + 3, y + 15.5, sx + sigW - 3, y + 15.5);
      });

      // =========================================================
      // PAGE 2: DEDICATED ACCESSORY PLANNING & TRACKING SHEET
      // =========================================================
      doc.addPage();
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.55);
      doc.roundedRect(6, 6, pageW - 12, pageH - 12, 2.5, 2.5);

      let ay = 10;

      // Page 2 Header Banner (B&W)
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.55);
      doc.roundedRect(margin, ay, contentW, 21, 2, 2, "FD");

      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.6);
      doc.circle(margin + 9.5, ay + 10.5, 6, "D");
      doc.setTextColor(0, 0, 0);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.text("MH", margin + 9.5, ay + 12, { align: "center" });

      doc.setFont("helvetica", "bold");
      doc.setFontSize(13.5);
      doc.text("MOHIT HOSIERY  |  ACCESSORY PLANNING", margin + 19, ay + 9);
      doc.setFontSize(8);
      doc.text("PAGE 2: AMBULANCE / URGENT LOT ACCESSORY SHEET", margin + 19, ay + 15.2);

      doc.setFillColor(0, 0, 0);
      doc.roundedRect(pageW - margin - 42, ay + 3, 38, 6.5, 1.5, 1.5, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.6);
      doc.text("SUPER URGENT", pageW - margin - 23, ay + 7.4, { align: "center" });

      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.45);
      doc.roundedRect(pageW - margin - 48, ay + 11.4, 44, 6.2, 1.5, 1.5, "FD");
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(7.4);
      doc.text(`LOT: ${lotNumber || "-"}  |  ${jo || "-"}`, pageW - margin - 26, ay + 15.6, { align: "center" });

      ay += 24;

      // Page 2 Lot & Accessory Responsible Summary Card
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.4);
      doc.roundedRect(margin, ay, contentW, 25, 2, 2, "FD");
      doc.setFillColor(240, 240, 240);
      doc.rect(margin + 0.3, ay + 0.3, contentW - 0.6, 6.2, "F");
      doc.line(margin, ay + 6.5, margin + contentW, ay + 6.5);

      doc.setTextColor(0, 0, 0);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.8);
      doc.text("LOT & ACCESSORY RESPONSIBILITY", margin + 3.5, ay + 4.5);

      const accMeta = [
        ["LOT / JOB ORDER", `${lotNumber || "-"} | ${jo || "-"}`],
        ["PARTY NAME", row["Party Name"] || "-"],
        ["BRAND", row["Brand"] || "-"],
        ["GARMENT TYPE", row["Garment Type"] || "-"],
        ["QUANTITY", `${row["Quantity"] || "-"} ${row["Unit"] || ""}`.trim()],
        ["ORDER / PURCHASE RESP.", timelineModal.accessoryOrderSupervisor || "-"],
        ["COLLECTION & BUNCHING", timelineModal.accessorySupervisor || "Pooja"],
        ["ACCESSORY READY DATE", timelineModal.accessoryReadyDate ? String(timelineModal.accessoryReadyDate).split("-").reverse().join("/") : "-"],
      ];
      const amW = (contentW - 7) / 4;
      accMeta.forEach(([lbl, val], idx) => {
        const col = idx % 4;
        const rIdx = Math.floor(idx / 4);
        const ax = margin + 3.5 + col * amW;
        const py = ay + 10.8 + rIdx * 8;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.2);
        doc.text(lbl, ax, py);
        doc.setFontSize(8);
        doc.text(cleanDash(val).slice(0, 26), ax, py + 3.8);
      });

      ay += 31;

      // Page 2 Accessory Planning Table
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(0, 0, 0);
      doc.text("ACCESSORY PLANNING & TRACKING", margin, ay);
      ay += 3;

      const accWidths = [10, 56, 44, contentW - 110];
      const accHeaders = ["#", "ACCESSORY", "QTY / PCS", "NOTES"];

      doc.setFillColor(235, 235, 235);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.45);
      doc.rect(margin, ay, contentW, 8.5, "FD");
      doc.setTextColor(0, 0, 0);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.4);
      let acx = margin;
      accHeaders.forEach((h, i) => {
        if (i > 0) doc.line(acx, ay, acx, ay + 8.5);
        doc.text(h, i === 0 ? acx + accWidths[i] / 2 : acx + 2, ay + 5.6, i === 0 ? { align: "center" } : undefined);
        acx += accWidths[i];
      });
      ay += 8.5;

      const accRowsToRender =
        filledAccessories.length > 0
          ? filledAccessories
          : [{ name: "No accessories specified", qtySpec: "-", notes: "-" }];

      accRowsToRender.forEach((acc, idx) => {
        const aRowH = 9.5;
        if (ay + aRowH > pageH - 34) {
          doc.addPage();
          doc.setDrawColor(0, 0, 0);
          doc.setLineWidth(0.55);
          doc.roundedRect(6, 6, pageW - 12, pageH - 12, 2.5, 2.5);
          ay = 14;
        }
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.3);
        doc.rect(margin, ay, contentW, aRowH, "FD");

        const aCells = [
          String(idx + 1).padStart(2, "0"),
          cleanDash(acc.name),
          cleanDash(acc.qtySpec),
          cleanDash(acc.notes),
        ];

        let arx = margin;
        aCells.forEach((cell, i) => {
          if (i > 0) {
            doc.setDrawColor(0, 0, 0);
            doc.setLineWidth(0.25);
            doc.line(arx, ay, arx, ay + aRowH);
          }
          doc.setTextColor(0, 0, 0);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(7.8);
          if (i === 0) {
            doc.text(cell, arx + accWidths[i] / 2, ay + 5.9, { align: "center" });
          } else {
            doc.text(String(cell).slice(0, i === 3 ? 38 : 26), arx + 2, ay + 5.9);
          }
          arx += accWidths[i];
        });
        ay += aRowH;
      });

      ay += 7;
      if (ay + 70 > pageH - 10) {
        doc.addPage();
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.55);
        doc.roundedRect(6, 6, pageW - 12, pageH - 12, 2.5, 2.5);
        ay = 14;
      }

      // Page 2 Two-Column Bottom Section: Accessory Notes + Reference Image (B&W)
      const accRemH = 44;
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.4);
      doc.roundedRect(margin, ay, leftW, accRemH, 2, 2, "FD");
      doc.setFillColor(240, 240, 240);
      doc.rect(margin + 0.3, ay + 0.3, leftW - 0.6, 6.8, "F");
      doc.line(margin, ay + 7.1, margin + leftW, ay + 7.1);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.8);
      doc.setTextColor(0, 0, 0);
      doc.text("ACCESSORY INSTRUCTIONS & REMARKS", margin + 3.5, ay + 4.8);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.4);
      doc.setTextColor(0, 0, 0);
      const accRemLines = doc.splitTextToSize(cleanDash(timelineModal.remarks || "Ensure all accessories are ready before stitching."), leftW - 7);
      doc.text(accRemLines.slice(0, 4), margin + 3.5, ay + 12.5);
      doc.setFontSize(7.2);
      doc.text(
        `Order Resp: ${cleanDash(timelineModal.accessoryOrderSupervisor)}  |  Collection & Bunching: ${cleanDash(timelineModal.accessorySupervisor || "Pooja")}`,
        margin + 3.5,
        ay + accRemH - 3.8
      );

      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.4);
      doc.roundedRect(imgBoxX, ay, rightW, accRemH, 2, 2, "FD");
      doc.setFillColor(240, 240, 240);
      doc.rect(imgBoxX + 0.3, ay + 0.3, rightW - 0.6, 6.8, "F");
      doc.line(imgBoxX, ay + 7.1, imgBoxX + rightW, ay + 7.1);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.8);
      doc.setTextColor(0, 0, 0);
      doc.text("REFERENCE IMAGE", imgBoxX + 3.5, ay + 4.8);

      if (refImgData) {
        try {
          doc.addImage(refImgData, "JPEG", imgBoxX + 3, ay + 8.5, rightW - 6, accRemH - 11, "lot_ref_img", "FAST");
        } catch {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(7.5);
          doc.setTextColor(0, 0, 0);
          doc.text("Image preview unavailable", imgBoxX + rightW / 2, ay + accRemH / 2 + 2, { align: "center" });
        }
      } else {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(0, 0, 0);
        doc.text("No image attached", imgBoxX + rightW / 2, ay + accRemH / 2 + 2, { align: "center" });
      }

      ay += accRemH + 6;

      // Page 2 Footer Sign-Off Cards with Proper Responsibility Descriptions
      const accSigH = 28;
      if (ay + accSigH > pageH - 10) {
        doc.addPage();
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.55);
        doc.roundedRect(6, 6, pageW - 12, pageH - 12, 2.5, 2.5);
        ay = 14;
      }
      const accSigY = Math.max(ay, pageH - 38);
      const accSigBlocks = [
        [
          "ORDER & FULFILLMENT",
          `${timelineModal.accessoryOrderSupervisor || "-"}`,
          "Resp: Place accessory orders for out-of-stock items & fulfill requirement.",
        ],
        [
          "COLLECTION & BUNCHING",
          `${timelineModal.accessorySupervisor || "Pooja"}`,
          "Resp: Collect all lot accessories & prepare complete material bunch.",
        ],
        [
          "MANDATORY APPROVAL",
          `${timelineModal.approvalBy || "Mohit Sir"}`,
          "Resp: Verify accessory readiness & approve lot for production.",
        ],
      ];

      accSigBlocks.forEach(([role, person, desc], i) => {
        const sx = margin + i * (sigW + 4);
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.4);
        doc.roundedRect(sx, accSigY, sigW, accSigH, 1.8, 1.8, "FD");
        doc.setFillColor(240, 240, 240);
        doc.rect(sx + 0.3, accSigY + 0.3, sigW - 0.6, 5.2, "F");
        doc.line(sx, accSigY + 5.5, sx + sigW, accSigY + 5.5);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.6);
        doc.setTextColor(0, 0, 0);
        doc.text(role, sx + 2.5, accSigY + 4);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.text(cleanDash(person).slice(0, 24), sx + 2.5, accSigY + 10.2);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.3);
        const descLines = doc.splitTextToSize(desc, sigW - 5);
        doc.text(descLines.slice(0, 2), sx + 2.5, accSigY + 14.5);

        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.3);
        doc.line(sx + 2.5, accSigY + accSigH - 4, sx + sigW - 2.5, accSigY + accSigH - 4);
      });

      const safeLot = (lotNumber || jo || "Lot").replace(/[^a-zA-Z0-9_-]/g, "_");
      const pdfFilename = `TimelineReport_${safeLot}.pdf`;
      const dataUri = doc.output("datauristring");
      const pdfBase64 = dataUri.includes(",") ? dataUri.split(",")[1] : "";

      doc.save(pdfFilename);

      // Store generated Timeline PDF + metadata into dedicated SQL table (ambulance_lot_timelines)
      if (pdfBase64) {
        const candidates =
          typeof window !== "undefined" && window.location.hostname === "localhost"
            ? ["http://localhost:5002/api/timeline/save", "http://localhost:5000/api/timeline/save", `${BACKEND_API_URL}/timeline/save`]
            : [`${BACKEND_API_URL}/timeline/save`];

        let savedInSql = false;
        let lastSqlError = "";
        for (const url of candidates) {
          try {
            const resp = await fetch(url, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                id: timelineModal.existingId || null,
                lotNumber,
                jobOrderNo: jo,
                partyName: row["Party Name"] || "",
                brand: row["Brand"] || "",
                fabric: row["Fabric"] || "",
                garmentType: row["Garment Type"] || "",
                lotType: timelineModal.lotType || "",
                filledBy: timelineModal.filledBy || "",
                primaryFollowUp: timelineModal.primaryFollowUp || "",
                supportFollowUp: timelineModal.supportFollowUp || "",
                approvalBy: timelineModal.approvalBy || "",
                approvalStatus: timelineModal.approvalStatus || "",
                totalPlannedDays,
                remarks: timelineModal.remarks || "",
                stages: timelineModal.stages || [],
                accessories: (timelineModal.accessories || []).map((a) => ({
                  ...a,
                  orderSupervisor: timelineModal.accessoryOrderSupervisor || "",
                  supervisor: timelineModal.accessorySupervisor || "Pooja",
                  accessoryReadyDate: timelineModal.accessoryReadyDate || "",
                })),
                imageUrl: String(row["Image URL"] || "").trim(),
                jobOrder: row,
                pdfFilename,
                pdfBase64,
              }),
            });
            const json = await resp.json().catch(() => ({}));
            if (resp.ok && json.ok) {
              savedInSql = true;
              fetchSavedTimelines();
              break;
            }
            lastSqlError = json.error || `HTTP ${resp.status}`;
          } catch (e) {
            lastSqlError = e.message;
          }
        }
        if (!savedInSql) {
          console.warn("Timeline PDF downloaded, but SQL save failed:", lastSqlError);
        }
      }

      setTimelineModal((prev) => ({ ...prev, open: false }));
    } catch (err) {
      console.error("Failed to generate timeline report:", err);
      alert("Failed to generate Timeline Report PDF. Please try again.");
    } finally {
      setTimelineBusyId(null);
    }
  };

  const fetchGeneratedLots = async () => {
    try {
      setLoadingGeneratedLots(true);

      // Fetch all data from the tracking sheet
      const range = `${encodeURIComponent(TRACKING_TAB_NAME)}!A:Z`; // Fetch up to column Z
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${TRACKING_SHEET_ID}/values/${range}?key=${API_KEY}`;

      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data = await res.json();
      const values = data.values || [];

      if (values.length === 0) {
        console.log("No data found in tracking sheet");
        setGeneratedLots(new Set());
        return;
      }

      console.log("Tracking sheet headers:", values[0]);

      // Find the column indices
      const headers = values[0] || [];
      let lotNumberColIndex = -1;
      let statusColIndex = -1;
      let jobOrderColIndex = -1;

      // Map headers to find correct columns
      headers.forEach((header, index) => {
        const headerLower = (header || "").toString().toLowerCase().trim();

        // Look for Lot Number column
        if (headerLower.includes("lot") && headerLower.includes("number")) {
          lotNumberColIndex = index;
          console.log(`Found Lot Number column at index ${index}: "${header}"`);
        } else if (headerLower === "lot" || headerLower === "lot no" || headerLower === "lot #") {
          lotNumberColIndex = index;
          console.log(`Found Lot Number column at index ${index}: "${header}"`);
        }

        // Look for Status column
        if (headerLower.includes("status")) {
          statusColIndex = index;
          console.log(`Found Status column at index ${index}: "${header}"`);
        }

        // Look for Job Order column (optional, for debugging)
        if (headerLower.includes("job") || headerLower.includes("order")) {
          jobOrderColIndex = index;
        }
      });

      // If Lot Number column not found by header, try common positions
      if (lotNumberColIndex === -1) {
        console.warn("Lot Number column not found in headers, trying common positions");
        // Try common positions (A=0, B=1, C=2, D=3) - usually Lot Number is in column C (index 2)
        const possibleIndices = [2, 1, 3, 0]; // C, B, D, A in order of likelihood

        for (const idx of possibleIndices) {
          if (idx < headers.length) {
            lotNumberColIndex = idx;
            console.log(`Using column ${String.fromCharCode(65 + idx)} as Lot Number column (header: "${headers[idx] || 'empty'}")`);
            break;
          }
        }
      }

      // If still not found, default to column C (index 2)
      if (lotNumberColIndex === -1) {
        console.warn("Could not determine Lot Number column, defaulting to column C (index 2)");
        lotNumberColIndex = 2;
      }

      // Collect all lot numbers with successful status
      const lots = new Set();
      let successCount = 0;
      let totalRows = 0;
      let failedCount = 0;
      let startedCount = 0;

      // Start from index 1 to skip header row
      for (let i = 1; i < values.length; i++) {
        const row = values[i];
        if (!row || row.length === 0) continue;

        totalRows++;

        // Get lot number if available
        if (row.length > lotNumberColIndex) {
          const lot = row[lotNumberColIndex]?.toString().trim();

          if (lot) {
            // Check status if status column exists
            let includeLot = false;

            if (statusColIndex !== -1 && row.length > statusColIndex) {
              const status = row[statusColIndex]?.toString().toLowerCase().trim() || "";

              // Only include if status is successful (not "Failed" or "Started")
              if (status === "generated" || status === "success" || status === "completed" || status === "done") {
                includeLot = true;
                successCount++;
              } else if (status === "failed") {
                failedCount++;
              } else if (status === "started") {
                startedCount++;
              } else if (status) {
                // Unknown status - include it to be safe
                includeLot = true;
                console.log(`Unknown status "${status}" for lot ${lot} - including it`);
              }
            } else {
              // If no status column, include all lots that appear
              includeLot = true;
            }

            if (includeLot) {
              lots.add(lot);
            }
          }
        }
      }

      setGeneratedLots(lots);
      console.log(`=== Tracking Summary ===`);
      console.log(`Total rows in tracking sheet: ${totalRows}`);
      console.log(`Lots with successful PDFs: ${lots.size}`);
      console.log(`Success count: ${successCount}, Failed: ${failedCount}, Started: ${startedCount}`);
      console.log(`Sample of tracked lots:`, Array.from(lots).slice(0, 10));

    } catch (error) {
      console.error("Failed to fetch generated lots:", error);
      setGeneratedLots(new Set()); // Reset on error
    } finally {
      setLoadingGeneratedLots(false);
    }
  };
  useEffect(() => {
    const c = new AbortController();
    fetchData({ isRefresh: false, signal: c.signal });
    fetchGeneratedLots(); // Fetch generated lots on component mount
    return () => c.abort();
  }, []);
  /* --------- Unique options --------- */
  const uniqueOptions = (key) => {
    const s = new Set();
    for (const r of rows) {
      const v = (r[key] ?? "").toString().trim();
      if (v) s.add(v);
    }
    return Array.from(s).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" })
    );
  };
  const fabricOpts = useMemo(() => uniqueOptions("Fabric"), [rows]);
  const brandOpts = useMemo(() => uniqueOptions("Brand"), [rows]);
  const shadeOpts = useMemo(() => uniqueOptions("Shade"), [rows]);
  const partyOpts = useMemo(() => uniqueOptions("Party Name"), [rows]);
  const seasonOpts = useMemo(() => uniqueOptions("Season"), [rows]);
  const sectionOpts = useMemo(() => uniqueOptions("Section"), [rows]);
  const unitOpts = useMemo(() => uniqueOptions("Unit"), [rows]);
  const dsOpts = useMemo(() => uniqueOptions("Direct Stitching"), [rows]);
  const patternOpts = useMemo(() => uniqueOptions("Pattern"), [rows]);
  const submittedByOpts = useMemo(() => uniqueOptions("Submitted By"), [rows]);
  const lotOpts = useMemo(() => uniqueOptions("Lot Number"), [rows]);
  const priorityOpts = useMemo(() => uniqueOptions("Priority"), [rows]);
  // Add these near other uniqueOptions calls
  const tapeLaceOpts = useMemo(() => uniqueOptions("Tape/Lace"), [rows]);
  const bottomTypeOpts = useMemo(() => uniqueOptions("Bottom Type"), [rows]);
  const zipOpts = useMemo(() => uniqueOptions("Zip"), [rows]);
  const stickerOpts = useMemo(() => uniqueOptions("Sticker"), [rows]); // Add this line
  // Add these near other uniqueOptions calls
  const collarOpts = useMemo(() => uniqueOptions("Collar"), [rows]);
  const boneOpts = useMemo(() => uniqueOptions("Bone"), [rows]);
  const fullBajuOpts = useMemo(() => uniqueOptions("FULL BAJU"), [rows]);  // Changed to "FULL BAJU"

  /* --------- Filter + search --------- */
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();

    return rows.filter((row) => {
      const rowLotKey = String(row["Lot Number"] ?? "").trim();
      const isSuperUrgent =
        normalizePriority(row["Priority"]) === "SUPER URGENT LOT" ||
        Boolean(rowLotKey && midProcessUrgentByLot[rowLotKey]);
      if (ambulanceOnly && !isSuperUrgent) {
        return false;
      }

      // text search across all HEADERS
      const matchesText = !needle
        ? true
        : HEADERS.some((H) => String(row[H] ?? "").toLowerCase().includes(needle));

      // exact-match select filters
      const matchesFabric = !fFabric || (row["Fabric"] ?? "") === fFabric;
      const matchesBrand = !fBrand || (row["Brand"] ?? "") === fBrand;
      const matchesShade = !fShade || (row["Shade"] ?? "") === fShade;
      const matchesParty = !fParty || (row["Party Name"] ?? "") === fParty;
      const matchesSeason = !fSeason || (row["Season"] ?? "") === fSeason;
      const matchesSection = !fSection || (row["Section"] ?? "") === fSection;
      const matchesUnit = !fUnit || (row["Unit"] ?? "") === fUnit;
      const matchesDS = !fDS || (row["Direct Stitching"] ?? "") === fDS;
      const matchesLotSelect = !fLot || (row["Lot Number"] ?? "") === fLot;
      const matchesPattern = !fPattern || (row["Pattern"] ?? "") === fPattern;
      const matchesSubmittedBy = !fSubmittedBy || (row["Submitted By"] ?? "") === fSubmittedBy;
      const matchesPriority = !fPriority || (row["Priority"] ?? "") === fPriority;
      const matchesTapeLace = !fTapeLace || (row["Tape/Lace"] ?? "") === fTapeLace;
      const matchesBottomType = !fBottomType || (row["Bottom Type"] ?? "") === fBottomType;
      const matchesZip = !fZip || (row["Zip"] ?? "") === fZip;
      const matchesSticker = !fSticker || (row["Sticker"] ?? "") === fSticker;
      const matchesCollar = !fCollar || (row["Collar"] ?? "") === fCollar;  // <-- ADDED
      const matchesBone = !fBone || (row["Bone"] ?? "") === fBone;          // <-- ADDED
      const matchesFullBaju = !fFullBaju || (row["FULL BAJU"] ?? "") === fFullBaju;  // Changed to "FULL BAJU"

      // PDF status filter check
      const lotNum = (row["Lot Number"] ?? "").toString().trim();
      const isPdfGenerated = lotNum ? generatedLots.has(lotNum) : false;
      let matchesPdfStatus = true;
      if (fPdfStatus === "not_created") {
        matchesPdfStatus = !isPdfGenerated;
      } else if (fPdfStatus === "created") {
        matchesPdfStatus = isPdfGenerated;
      }

      // NEW: inclusive range filters for JO No and Lot Number
      const matchesJoRange = inRange(row["Job Order No"], joStart, joEnd);
      const matchesLotRange = inRange(row["Lot Number"], lotStart, lotEnd);

      return (
        matchesText &&
        matchesFabric &&
        matchesBrand &&
        matchesShade &&
        matchesParty &&
        matchesSeason &&
        matchesSection &&
        matchesUnit &&
        matchesDS &&
        matchesLotSelect &&
        matchesPattern &&
        matchesSubmittedBy &&
        matchesJoRange &&
        matchesLotRange &&
        matchesTapeLace &&
        matchesBottomType &&
        matchesZip &&
        matchesSticker &&
        matchesCollar &&      // <-- ADDED
        matchesBone &&
        matchesFullBaju &&      // <-- ADDED
        matchesPriority &&
        matchesPdfStatus
      );
    });
  }, [
    rows, ambulanceOnly, q, generatedLots, fPdfStatus,
    fFabric, fBrand, fShade, fParty, fSeason, fSection, fUnit, fDS, fLot,
    fPattern, fSubmittedBy, fPriority,
    fTapeLace, fBottomType, fZip, fSticker,
    fCollar, fBone, fFullBaju,
    joStart, joEnd, lotStart, lotEnd
  ]);

  /* --------- KPI Metrics & Active Filters Count --------- */
  const kpiStats = useMemo(() => {
    let generated = 0;
    let pending = 0;
    for (const r of filtered) {
      const lot = (r["Lot Number"] ?? "").toString().trim();
      if (lot && generatedLots.has(lot)) {
        generated++;
      } else {
        pending++;
      }
    }
    return { generated, pending };
  }, [filtered, generatedLots]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (fParty) count++;
    if (fSeason) count++;
    if (fUnit) count++;
    if (fTapeLace) count++;
    if (fBottomType) count++;
    if (fZip) count++;
    if (fSticker) count++;
    if (fCollar) count++;
    if (fBone) count++;
    if (fFullBaju) count++;
    if (fDS) count++;
    if (fLot) count++;
    if (fSection) count++;
    if (fPattern) count++;
    if (fPriority) count++;
    if (fSubmittedBy) count++;
    if (fShade) count++;
    if (joStart || joEnd) count++;
    if (lotStart || lotEnd) count++;
    return count;
  }, [fParty, fSeason, fUnit, fTapeLace, fBottomType, fZip, fSticker, fCollar, fBone, fFullBaju, fDS, fLot, fSection, fPattern, fPriority, fSubmittedBy, fShade, joStart, joEnd, lotStart, lotEnd]);

  /* --------- Sorting --------- */
  const sorted = useMemo(() => {
    const arr = [...filtered];
    const { key, dir } = sort;
    const f = dir === "asc" ? 1 : -1;

    arr.sort((a, b) => {
      if (key === "Date" || key === "Created At (ISO)") {
        const A = a.__dateISO || a[key] || "";
        const B = b.__dateISO || b[key] || "";
        return A.localeCompare(B) * f;
      }
      if (key === "Job Order No") {
        const A = String(a[key] ?? "");
        const B = String(b[key] ?? "");
        return A.localeCompare(B, undefined, { numeric: true, sensitivity: "base" }) * f;
      }
      if (key === "Quantity") {
        const A = Number(a[key]);
        const B = Number(b[key]);
        if (Number.isFinite(A) && Number.isFinite(B)) return (A - B) * f;
      }
      return String(a[key] ?? "").localeCompare(String(b[key] ?? ""), undefined, { numeric: true }) * f;
    });
    return arr;
  }, [filtered, sort]);

  /* --------- Pagination --------- */
  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const pageSafe = Math.min(page, totalPages);
  const start = (pageSafe - 1) * pageSize;
  const paged = sorted.slice(start, start + pageSize);

  const clickHeader = (H) => {
    setPage(1);
    setSort((prev) => {
      if (prev.key === H) return { key: H, dir: prev.dir === "asc" ? "desc" : "asc" };
      return { key: H, dir: "asc" };
    });
  };

  const exportCsv = () => {
    const rowsCsv = sorted.map((r) => HEADERS.map((H) => csvCell(r[H])).join(","));
    const csv = [HEADERS.join(","), ...rowsCsv].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `job_orders_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const clearFilters = () => {
    setFFabric(""); setFBrand(""); setFShade(""); setFParty(""); setFSeason(""); setFSection("");
    setFPattern(""); setFSubmittedBy(""); setFUnit(""); setFDS(""); setFLot("");
    setFPriority("");
    setFTapeLace(""); setFBottomType(""); setFZip(""); setFSticker("");
    setFCollar("");
    setFBone("");
    setFFullBaju("");    // <-- ADDED
    setFPdfStatus("");
    setQ(""); setPage(1);
    setJoStart(""); setJoEnd("");
    setLotStart(""); setLotEnd("");
  };
  const exportLandscapePages = async () => {
    if (pdfLandscapeBusy) return;
    setPdfLandscapeBusy(true);

    try {
      await pause(0);

      // Load jsPDF - using your existing method
      const jsPDFConstructor = await loadJsPDF();

      // Create main document
      const doc = new jsPDFConstructor({
        orientation: "landscape",
        unit: "pt",
        format: "a3",
        compress: true,
      });

      // ====== LANDSCAPE PRODUCTION TABLE PAGE FUNCTION ======
      const renderLandscapeTablePage = async (doc, row, isFirstPage = false) => {
        // Fetch QR Code data
        const lotNumber = (row?.["Lot Number"] ?? "").toString().trim();
        const qrData = lotNumber
          ? `${QR_SCAN_WEB_APP_URL}?lot=${encodeURIComponent(lotNumber)}`
          : (row?.["Job Order No"] ?? "").toString().trim() || "SampleQR";
        const qrBase64 = await withTimeout(getQrCodeBase64(qrData), 3000);

        // Check if fabric includes RFD
        const fabricValue = (row?.["Fabric"] ?? row?.Fabric ?? "").toString().trim();
        const isRfdFabric = fabricValue.toLowerCase().includes("rfd");
        const rfdBoxImg = isRfdFabric ? await withTimeout(getRfdInstructionBoxImage(310, 80), 3000) : null;
        const patternCheckImg = await withTimeout(getPatternCheckInstructionImage(116, 24), 3000);

        // For first row, use existing page. For subsequent rows, create new page
        if (!isFirstPage) {
          try {
            if (typeof doc.addPage === 'function') {
              doc.addPage("a4", "landscape");
            }
          } catch (error) {
            console.warn("Could not add page:", error);
          }
        }

        const LANDSCAPE_W = doc.internal.pageSize.getWidth();
        const LANDSCAPE_H = doc.internal.pageSize.getHeight();

        // ====== SHADES INFORMATION ======
        const parseShadesForTable = (value) => {
          return String(value || "")
            .split(/[,;|/]+/)
            .map((s) => s.trim())
            .filter(Boolean);
        };

        const shades = parseShadesForTable(row["Shade"] || "");

        // Parse sizes for column headers
        const parseSizes = (sizeText) => {
          if (!sizeText || sizeText === "—") return [];
          const sizes = String(sizeText).split(/[,;|/]+/).map(s => s.trim()).filter(Boolean);
          return sizes;
        };

        const sizes = parseSizes(row["Size"] || "");

        // Calculate table dimensions - REDUCED MARGINS
        const M = 25; // Reduced from 42 to 25 to give more space
        const tableX = M;
        const tableWidth = LANDSCAPE_W - 2 * M;
        const tableMaxHeight = LANDSCAPE_H - 100 - 90;

        const ROW_HEIGHT = 30;
        const HEADER_HEIGHT = ROW_HEIGHT * 1.1;

        const maxRowsPerPage = Math.floor(tableMaxHeight / ROW_HEIGHT) - 1;
        const colorsPerPage = Math.min(7, maxRowsPerPage - 1);

        const shadeBatches = [];
        for (let i = 0; i < shades.length; i += colorsPerPage) {
          shadeBatches.push(shades.slice(i, i + colorsPerPage));
        }

        if (shadeBatches.length === 0) {
          shadeBatches.push([]);
        }

        const C = {
          black: [0, 0, 0],
          white: [255, 255, 255],
        };

        const setFont = (weight, size) => {
          doc.setFont("Helvetica", weight);
          doc.setFontSize(size);
          doc.setTextColor(...C.black);
        };

        const val = (k) => (row?.[k] ?? "").toString().trim() || "—";
        const joNum = val("Job Order No");

        // Helper function to format date
        // Helper function to format date as "9 Dec 2026"
        const formatJobDate = (dateValue) => {
          if (!dateValue) return "—";

          // Try to parse different date formats
          let date;

          // Try parsing as "9/27/202" format (month/day/year)
          if (typeof dateValue === 'string') {
            const parts = dateValue.split('/');
            if (parts.length === 3) {
              const month = parseInt(parts[0], 10);
              const day = parseInt(parts[1], 10);
              let year = parseInt(parts[2], 10);

              // Handle 3-digit year (like 202 for 2020, 226 for 2026)
              if (year < 1000) {
                // Assuming 2000s for years like 202, 226
                year = 2000 + year;
              }

              // Return formatted as "27 Sep 2022"
              if (!isNaN(month) && !isNaN(day) && !isNaN(year)) {
                const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                const monthName = monthNames[month - 1] || '';
                return `${day} ${monthName} ${year}`;
              }
            }
          }

          // Fallback to original value
          return String(dateValue);
        };

        // OR update the existing vDate function to accept row parameter:
        const vDate = (k, rowData) => {
          const value = rowData?.[k];
          if (!value) return "—";

          // Try to parse different date formats
          let date;

          // Try parsing as "9/27/202" format (month/day/year)
          if (typeof value === 'string') {
            const parts = value.split('/');
            if (parts.length === 3) {
              const month = parseInt(parts[0], 10);
              const day = parseInt(parts[1], 10);
              let year = parseInt(parts[2], 10);

              // Handle 3-digit year
              if (year < 1000) {
                year = 2000 + year;
              }

              // Return formatted as "27 Sep 2022"
              if (!isNaN(month) && !isNaN(day) && !isNaN(year)) {
                const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                const monthName = monthNames[month - 1] || '';
                return `${day} ${monthName} ${year}`;
              }
            }
          }

          // Fallback: try the existing method
          const iso = tryParseDateToISO(value);
          if (!iso) return value;
          const d = new Date(iso);

          // Format: "27 Dec 2026"
          const day = d.getDate(); // No leading zero
          const month = d.toLocaleDateString('en-US', { month: 'short' });
          const year = d.getFullYear();

          return `${day} ${month} ${year}`;
        };

        // Helper function to shorten text
        const shortenText = (text, maxLength) => {
          if (!text || text === "—") return "—";
          if (text.length <= maxLength) return text;
          return text.substring(0, maxLength - 3) + "...";
        };


        const drawPageHeader = (pageNumber, totalPages) => {
          // Add top margin
          const TOP_MARGIN = 19; // Add 15pt margin from top

          // Set white background for header area - extend height by TOP_MARGIN
          doc.setFillColor(...C.white);
          doc.rect(0, 0, LANDSCAPE_W, 85 + TOP_MARGIN, "F");

          const quantity = val("Quantity");
          const unit = val("Unit") || "sets";
          const lotNumber = val("Lot Number");

          // LEFT SIDE: Basic Info + Style - Add TOP_MARGIN to all Y positions
          let leftY = 22 + TOP_MARGIN;

          setFont("bold", 10);
          doc.text(`JOB: ${joNum} | ${vDate("Date", row)}`, M, leftY);
          leftY += 14;

          // STYLE on left side
          const style = val("Style");
          setFont("normal", 10);
          doc.text(`STYLE: ${style}`, M, leftY);
          leftY += 14;

          if (quantity) {
            setFont("bold", 10);
            doc.text(`QTY: ${quantity} ${unit}`, M, leftY);
            leftY += 14;
          }
          const season = val("Season");
          if (season && season !== "—") {
            setFont("normal", 9);
            doc.text(`SEASON: ${season}`, M, leftY);
            leftY += 12;
          }
          const section = val("Section");
          if (section && section !== "—") {
            setFont("normal", 9);
            doc.text(`SECTION: ${section}`, M, leftY);
            leftY += 12;
          }

          // RIGHT SIDE: Brand + NEW FIELDS (Tape/Lace, Zip, Bottom Type) - Add TOP_MARGIN
          let rightY = 22 + TOP_MARGIN;

          setFont("bold", 10);
          const brand = val("Brand");
          doc.text(`BRAND: ${brand}`, LANDSCAPE_W - M, rightY, { align: "right" });
          rightY += 14;

          // NEW FIELDS: Tape/Lace, Zip, Bottom Type
          const tapeLace = val("Tape/Lace") || val("Tape Lace") || val("Tape") || val("Lace") || "—";
          const zip = val("Zip") || val("Zipper") || "—";
          const bottomType = val("Bottom Type") || val("Bottom") || "—";

          // Add Tape/Lace if available
          if (tapeLace && tapeLace !== "—") {
            setFont("normal", 9);
            doc.text(`Tape/Lace: ${shortenText(tapeLace, 20)}`, LANDSCAPE_W - M, rightY, { align: "right" });
            rightY += 12;
          }

          // Add Zip if available
          if (zip && zip !== "—") {
            setFont("normal", 9);
            doc.text(`Zip: ${shortenText(zip, 20)}`, LANDSCAPE_W - M, rightY, { align: "right" });
            rightY += 12;
          }

          // Add Bottom Type if available
          if (bottomType && bottomType !== "—") {
            setFont("normal", 9);
            doc.text(`Bottom: ${shortenText(bottomType, 20)}`, LANDSCAPE_W - M, rightY, { align: "right" });
            rightY += 12;
          }

          // Pattern | Garment Type on right side
          setFont("normal", 9);
          const pattern = val("Pattern");
          const garmentType = val("Garment Type");
          const patternGarment = `${pattern} | ${garmentType}`;
          if (patternGarment !== "— | —") {
            doc.text(patternGarment, LANDSCAPE_W - M, rightY, { align: "right" });
          }

          // CENTER: Main Heading with LOT NUMBER - Add TOP_MARGIN
          let centerY = 22 + TOP_MARGIN;

          setFont("bold", 16);
          doc.text("CUTTING TABLE ______", LANDSCAPE_W / 2, centerY, { align: "center" });
          centerY += 16;

          // LOT NUMBER in center
          setFont("bold", 14);
          doc.text(`LOT NUMBER: ${lotNumber}`, LANDSCAPE_W / 2, centerY, { align: "center" });
          centerY += 16;

          // Fabric information
          setFont("bold", 10);
          const fabric = val("Fabric");
          doc.text(`Fabric: ${fabric}`, LANDSCAPE_W / 2, centerY, { align: "center" });
          centerY += 14;

          // REMARKS
          setFont("normal", 9);
          const remarksText = row?.["Remarks"] ? String(row["Remarks"]).trim() : "";
          if (remarksText && remarksText !== "") {
            const maxRemarksLength = 80;
            const displayRemarks = remarksText.length > maxRemarksLength
              ? remarksText.substring(0, maxRemarksLength - 3) + "..."
              : remarksText;

            doc.text(`Remarks: ${displayRemarks}`, LANDSCAPE_W / 2, centerY, { align: "center" });
            centerY += 14;
          }

          // Calculate header height - Add TOP_MARGIN to base
          let headerHeight = 75 + TOP_MARGIN; // Add TOP_MARGIN

          // Adjust header height for content
          if (remarksText && remarksText !== "") headerHeight += 14;

          // Separator line under header - PROPER GAP
          const separatorY = headerHeight + 5;
          doc.setDrawColor(...C.black);
          doc.setLineWidth(0.5);
          doc.line(M, separatorY, LANDSCAPE_W - M, separatorY);

          return separatorY + 10; // Good space between header and table
        };

        const drawStickerBox = (startY, pageNumber) => {
          const boxWidth = 130;
          const boxHeight = 70;
          const boxSpacing = 20;
          const boxX1 = LANDSCAPE_W - (boxWidth * 2 + boxSpacing) - M;
          const boxX2 = boxX1 + boxWidth + boxSpacing;

          // Draw RFD Warning & Signature box if fabric contains RFD
          if (isRfdFabric) {
            const rfdX = M;
            const rfdWidth = 310;
            const rfdHeight = 80;

            if (rfdBoxImg) {
              try {
                doc.addImage(rfdBoxImg, "PNG", rfdX, startY, rfdWidth, rfdHeight);
              } catch (err) {
                console.warn("Failed to add RFD warning image to PDF, using fallback", err);
                drawFallbackRfdBox(doc, rfdX, startY, rfdWidth, rfdHeight);
              }
            } else {
              drawFallbackRfdBox(doc, rfdX, startY, rfdWidth, rfdHeight);
            }
          }

          // Draw cutting completion scanning QR code next to stickers
          const qrSize = 50;
          const qrX = boxX1 - qrSize - 20;

          if (qrBase64) {
            try {
              doc.addImage(qrBase64, "JPEG", qrX, startY, qrSize, qrSize);
            } catch (err) {
              console.warn("Failed to add QR image to PDF, using fallback", err);
              drawVectorQrCode(doc, qrX, startY, qrSize);
            }
          } else {
            drawVectorQrCode(doc, qrX, startY, qrSize);
          }

          const labelX = qrX - 8;
          setFont("bold", 9);
          doc.text("CUTTING COMPLETION", labelX, startY + 16, { align: "right" });
          doc.text("SCANNING", labelX, startY + 28, { align: "right" });

          const lotLabel = (row?.["Lot Number"] ?? "").toString().trim() || (row?.["Job Order No"] ?? "").toString().trim() || "—";
          setFont("normal", 8);
          doc.text(`Lot: ${lotLabel}`, labelX, startY + 42, { align: "right" });

          // Draw signature line below QR code
          setFont("bold", 7.5);
          doc.text("Cutter Master Sign", qrX + qrSize / 2, startY + 60, { align: "center" });
          doc.setDrawColor(...C.black);
          doc.setLineWidth(0.8);
          doc.line(qrX - 10, startY + 68, qrX + qrSize + 10, startY + 68);

          // Draw PARTA CHECKED sticker
          doc.setDrawColor(...C.black);
          doc.setLineWidth(1.5);
          doc.rect(boxX1, startY, boxWidth, boxHeight);

          doc.setFillColor(255, 255, 255);
          doc.rect(boxX1, startY, boxWidth, boxHeight, "F");

          let contentY = startY + 10;

          setFont("bold", 11);
          doc.text("PARTA CHECKED", boxX1 + boxWidth / 2, contentY, { align: "center" });
          contentY += 15;

          doc.setDrawColor(...C.black);
          doc.setLineWidth(0.8);
          doc.line(boxX1 + 10, contentY, boxX1 + boxWidth - 10, contentY);
          contentY += 10;

          setFont("bold", 9);
          doc.text("DATE :", boxX1 + 12, contentY);

          const dateLineStartX1 = boxX1 + 45;
          const dateLineEndX1 = boxX1 + boxWidth - 12;

          doc.setDrawColor(...C.black);
          doc.setLineWidth(0.8);
          const dateLineY1 = contentY + 3;
          doc.line(dateLineStartX1, dateLineY1, dateLineEndX1, dateLineY1);
          contentY += 14;

          setFont("bold", 10);
          doc.text("Parta Incharge Sign", boxX1 + boxWidth / 2, contentY, { align: "center" });
          contentY += 7;

          doc.setDrawColor(...C.black);
          doc.setLineWidth(0.8);
          const signLineY1 = contentY + 1;
          const signLineStartX1 = boxX1 + 15;
          const signLineEndX1 = boxX1 + boxWidth - 15;
          doc.line(signLineStartX1, signLineY1, signLineEndX1, signLineY1);

          // Draw QUALITY CHECKED sticker
          const qcBoxHeight = boxHeight + 16;
          doc.setFillColor(255, 255, 255);
          doc.setDrawColor(...C.black);
          doc.setLineWidth(1.5);
          doc.rect(boxX2, startY, boxWidth, qcBoxHeight, "FD");

          contentY = startY + 10;

          setFont("bold", 11);
          doc.text("QUALITY CHECKED", boxX2 + boxWidth / 2, contentY, { align: "center" });
          contentY += 8;

          doc.setDrawColor(...C.black);
          doc.setLineWidth(0.8);
          doc.line(boxX2 + 10, contentY, boxX2 + boxWidth - 10, contentY);
          contentY += 10;

          setFont("bold", 9);
          doc.text("DATE :", boxX2 + 12, contentY);

          const dateLineStartX2 = boxX2 + 45;
          const dateLineEndX2 = boxX2 + boxWidth - 12;

          doc.setDrawColor(...C.black);
          doc.setLineWidth(0.8);
          const dateLineY2 = contentY + 3;
          doc.line(dateLineStartX2, dateLineY2, dateLineEndX2, dateLineY2);
          contentY += 7;

          // Post-cutting pattern check line inside QUALITY CHECKED box
          if (patternCheckImg) {
            try {
              doc.addImage(patternCheckImg, "PNG", boxX2 + 7, contentY, boxWidth - 14, 22);
            } catch {
              setFont("bold", 6.5);
              doc.text("Cutting ke baad Pattern lagakar check karna hai.", boxX2 + boxWidth / 2, contentY + 12, { align: "center", maxWidth: boxWidth - 12 });
            }
          } else {
            setFont("bold", 6.5);
            doc.text("Cutting ke baad Pattern lagakar check karna hai.", boxX2 + boxWidth / 2, contentY + 12, { align: "center", maxWidth: boxWidth - 12 });
          }
          contentY += 31;

          setFont("bold", 10);
          doc.text("Quality Incharge Sign", boxX2 + boxWidth / 2, contentY, { align: "center" });
          contentY += 7;

          doc.setDrawColor(...C.black);
          doc.setLineWidth(0.8);
          const signLineY2 = contentY + 1;
          const signLineStartX2 = boxX2 + 15;
          const signLineEndX2 = boxX2 + boxWidth - 15;
          doc.line(signLineStartX2, signLineY2, signLineEndX2, signLineY2);

          return startY + 95 + 8;
        };

        // Function to draw a table page
        const drawTablePage = (shadeBatch, pageIndex, totalPages, startSrNo) => {
          const tableStartY = drawPageHeader(pageIndex + 1, totalPages);
          let y = tableStartY;

          const tableData = [];
          const rowsNeeded = Math.max(colorsPerPage, shadeBatch.length);

          // Get Fabric Lot No and Rib Lot No values from the row
          const fabricLotNo = val("Fabric Lot No") || val("Fabric Lot") || "—";
          const ribLotNo = val("Rib Lot No") || val("Rib Lot") || "—";

          for (let i = 0; i < rowsNeeded; i++) {
            const srNo = startSrNo + i;
            const rowData = {
              sr_no: srNo.toString(),
              shade: i < shadeBatch.length ? shadeBatch[i] : "",
              fabric_lot_no: i === 0 ? fabricLotNo : "", // Only show in first row
              rib_lot_no: i === 0 ? ribLotNo : "", // Only show in first row
              rolls: "",
              kgs: ""
            };

            if (sizes.length > 0) {
              sizes.forEach(size => {
                rowData[`size_${size}`] = "";
              });
            }

            rowData.total_pcs = "";
            rowData.kapda_layer_weight = "";
            rowData.layer_piece = "";
            rowData.layer_inch = "";
            rowData.daya = "";
            rowData.cutting_weight = "";
            rowData.kapda_vapsi = "";

            tableData.push(rowData);
          }

          if (pageIndex === totalPages - 1) {
            const totalRow = {
              sr_no: "TOTAL",
              shade: "",
              fabric_lot_no: "",
              rib_lot_no: "",
              rolls: "",
              kgs: "",
              total_pcs: "",
              kapda_layer_weight: "",
              layer_piece: "",
              layer_inch: "",
              daya: "",
              cutting_weight: "",
              kapda_vapsi: "",
              isTotalRow: true
            };

            sizes.forEach(size => {
              totalRow[`size_${size}`] = "";
            });

            tableData.push(totalRow);
          }

          const generateTableHeaders = () => {
            const headers = [
              { label: "SR", key: "sr_no", width: 0.5 },
              { label: "SHADE", key: "shade", width: 1.5 },
              { label: "FABRIC\nLOT NO", key: "fabric_lot_no", width: 0.9 }, // New column
              { label: "RIB\nLOT NO", key: "rib_lot_no", width: 0.9 }, // New column
              { label: "ROLLS", key: "rolls", width: 0.7 },
              { label: "KGS", key: "kgs", width: 0.7 },
            ];

            sizes.forEach(size => {
              headers.push({
                label: size,
                key: `size_${size}`,
                width: 0.6
              });
            });

            headers.push(
              { label: "TOTAL\nPCS", key: "total_pcs", width: 0.7 },
              { label: "KAPDA\nLAYER WT", key: "kapda_layer_weight", width: 0.9 },
              { label: "LAYER\nPCS", key: "layer_piece", width: 0.7 },
              { label: "LAYER\nINCH", key: "layer_inch", width: 0.7 },
              { label: "DIA", key: "daya", width: 0.6 },
              { label: "CUTTING\nWEIGHT", key: "cutting_weight", width: 0.8 },
              { label: "KAPDA\nVAPSI", key: "kapda_vapsi", width: 0.7 }
            );

            return headers;
          };

          const tableHeaders = generateTableHeaders();

          // Draw table header
          const drawTableHeader = () => {
            doc.setFillColor(...C.white);
            doc.rect(tableX, y, tableWidth, HEADER_HEIGHT, "F");

            let currentX = tableX;
            const totalRatio = tableHeaders.reduce((sum, h) => sum + (h.width || 1), 0);

            tableHeaders.forEach((h, i) => {
              const colWidth = (h.width / totalRatio) * tableWidth;

              doc.setDrawColor(...C.black);
              doc.setLineWidth(0.5);
              doc.rect(currentX, y, colWidth, HEADER_HEIGHT);

              setFont("bold", 7); // Slightly reduced font size to fit more columns

              if (h.label.length <= 3 && /^[A-Z0-9]+$/.test(h.label) && !h.label.includes('\n')) {
                doc.text(h.label, currentX + colWidth / 2, y + HEADER_HEIGHT / 2 - 4, { align: "center" });

                doc.setDrawColor(...C.black);
                doc.setLineWidth(0.3);
                doc.line(currentX + 2, y + HEADER_HEIGHT / 2,
                  currentX + colWidth - 2, y + HEADER_HEIGHT / 2);
              } else {
                const lines = h.label.split('\n');
                const lineHeight = 7;
                const startY = y + (HEADER_HEIGHT - (lines.length * lineHeight)) / 2 + 5;

                lines.forEach((line, lineIdx) => {
                  doc.text(line, currentX + colWidth / 2, startY + (lineIdx * lineHeight), { align: "center" });
                });
              }

              currentX += colWidth;
            });

            doc.setDrawColor(...C.black);
            doc.setLineWidth(1.5);
            doc.line(tableX, y + HEADER_HEIGHT, tableX + tableWidth, y + HEADER_HEIGHT);

            return HEADER_HEIGHT;
          };

          // Draw table rows
          const drawTableRows = (headerHeight) => {
            const totalRatio = tableHeaders.reduce((sum, h) => sum + (h.width || 1), 0);
            const tableStartRowY = y + headerHeight;

            for (let rowIndex = 0; rowIndex < tableData.length; rowIndex++) {
              const rowData = tableData[rowIndex];
              const rowY = tableStartRowY + (rowIndex * ROW_HEIGHT);

              if (rowIndex % 2 === 0) {
                doc.setFillColor(...C.white);
              } else {
                doc.setFillColor(245, 245, 245);
              }
              doc.rect(tableX, rowY, tableWidth, ROW_HEIGHT, "F");

              if (rowData.isTotalRow) {
                doc.setDrawColor(...C.black);
                doc.setLineWidth(1.5);
                doc.line(tableX, rowY, tableX + tableWidth, rowY);
              }

              let currentX = tableX;

              tableHeaders.forEach((h, i) => {
                const colWidth = (h.width / totalRatio) * tableWidth;

                doc.setDrawColor(...C.black);
                doc.setLineWidth(0.3);
                doc.rect(currentX, rowY, colWidth, ROW_HEIGHT);

                const cellValue = rowData[h.key] || "";

                if (rowData.isTotalRow) {
                  setFont("bold", 8);
                } else if (h.key === "shade") {
                  setFont("bold", 8);
                } else {
                  setFont("normal", 8);
                }

                if (h.key === "shade" || h.key === "fabric_lot_no" || h.key === "rib_lot_no") {
                  const textValue = String(cellValue);
                  const maxWidth = colWidth - 6;
                  const lines = doc.splitTextToSize(textValue, maxWidth);
                  const lineHeight = 7;
                  const totalTextHeight = lines.length * lineHeight;
                  const startY = rowY + (ROW_HEIGHT - totalTextHeight) / 2 + 4;

                  lines.forEach((line, lineIdx) => {
                    doc.text(line, currentX + colWidth / 2, startY + (lineIdx * lineHeight), { align: "center" });
                  });
                } else {
                  doc.text(String(cellValue), currentX + colWidth / 2, rowY + ROW_HEIGHT / 2 + 2, { align: "center" });
                }

                currentX += colWidth;
              });
            }

            return tableStartRowY + (tableData.length * ROW_HEIGHT);
          };

          const headerHeight = drawTableHeader();
          const tableBottom = drawTableRows(headerHeight);

          const totalTableHeight = headerHeight + (tableData.length * ROW_HEIGHT);
          doc.setDrawColor(...C.black);
          doc.setLineWidth(1);
          doc.rect(tableX, y, tableWidth, totalTableHeight, "S");

          y = tableBottom + 20;

          const stickerBottom = drawStickerBox(y, pageIndex + 1);
          y = stickerBottom + 20;

          setFont("normal", 8);
          const now = new Date().toLocaleDateString("en-IN", {
            day: "2-digit", month: "short", year: "numeric"
          });
          doc.text(`Printed: ${now}`, LANDSCAPE_W / 2, LANDSCAPE_H - 10, { align: "center" });
          doc.text(`JOB: ${joNum}`, LANDSCAPE_W - M, LANDSCAPE_H - 10, { align: "right" });

          return startSrNo + rowsNeeded;
        };

        let currentSrNo = 1;

        // Draw all shade batches for this row
        for (let index = 0; index < shadeBatches.length; index++) {
          // Add new page for subsequent batches within the same row
          if (index > 0) {
            if (typeof doc.addPage === 'function') {
              try {
                doc.addPage("a4", "landscape");
              } catch (error) {
                console.warn("Could not add page for batch:", error);
              }
            }
          }

          currentSrNo = drawTablePage(
            shadeBatches[index],
            index,
            shadeBatches.length,
            currentSrNo
          );
        }
      };

      // Filter rows based on range filters
      const toExport = sorted.filter(r =>
        inRange(r["Job Order No"], joStart, joEnd) &&
        inRange(r["Lot Number"], lotStart, lotEnd)
      );

      let wroteAny = false;
      let skipped = 0;

      // Loop through filtered rows and create landscape pages
      for (let i = 0; i < toExport.length; i++) {
        const row = toExport[i];
        const hasLot = Boolean((row["Lot Number"] ?? "").toString().trim());
        if (!hasLot) { skipped++; continue; }

        await renderLandscapeTablePage(doc, row, !wroteAny);
        wroteAny = true;

        if (i % 2 === 0) await pause(0);
      }

      if (!wroteAny) {
        alert("No eligible rows to export (all filtered rows are missing Lot Number).");
        return;
      }

      // Save the document
      const safe = (s) => String(s || "").replace(/[\\/:*?"<>|]+/g, "_").slice(0, 80);
      const ts = new Date().toISOString().slice(0, 10);
      const fname = `CuttingTable_Pages_${ts}.pdf`;

      try {
        doc.save(safe(fname));
      } catch (error) {
        console.error("Error saving PDF:", error);
        alert(`Error saving PDF: ${error.message}`);
      }

      if (skipped > 0) {
        console.info(`Skipped ${skipped} row(s) without Lot Number`);
      }
    } catch (e) {
      console.error(e);
      alert(`Could not create landscape PDF: ${e.message}`);
    } finally {
      setPdfLandscapeBusy(false);
    }
  };
  const generatePdf = async (row) => {
    const lot = (row?.["Lot Number"] ?? "").toString().trim();
    if (!lot) {
      alert("Please enter a Lot Number first (this row has none).");
      return;
    }

    const joNum = (row?.["Job Order No"] ?? "").toString().trim() || "Unknown";

    // Check if lot already has successful PDF
    if (generatedLots.has(lot)) {
      alert(`PDF has already been successfully generated for Lot Number: ${lot}. Further generation is blocked.`);
      return;
    }

    if (pdfBusyId) return;
    setPdfBusyId(joNum);

    try {
      await logPdfGeneration(row, "single", "Started", "PDF generation started");

      await pause(0);

      const jsPDF = await loadJsPDF();
      const doc = new jsPDF({
        orientation: "portrait",
        unit: "pt",
        format: "a4",
        compress: true,
        putOnlyUsedFonts: true,
      });

      // ====== DESIGN TOKENS ======
      const M = 42;
      const FOOTER_H = 44;
      const GRID_ROW_GAP = 18;
      const GRID_COL_GAP = 20;
      const IMG_MAX = 900;
      const IMG_TIMEOUT_MS = 4000;

      const C = {
        black: [0, 0, 0],
        white: [255, 255, 255],
      };

      const F = {
        h1: 30,
        h2: 24,
        h3: 20,
        body: 13,
        label: 11.5,
        meta: 10.5,
        small: 8.5,
        xsmall: 8.5
      };

      const setFont = (weight, size) => {
        doc.setFont("Arial", weight);
        doc.setFontSize(size);
        doc.setTextColor(...C.black);
      };

      const asText = (v) => (v == null || String(v).trim() === "" ? "—" : String(v).trim());
      const asBool = (v) => /^(true|yes|y|1)$/i.test(String(v || "").trim());

      const vDate = (k) => {
        const value = row?.[k];
        if (!value) return "—";
        const iso = tryParseDateToISO(value);
        if (!iso) return value;

        const d = new Date(iso);
        const day = d.getDate();
        const month = d.toLocaleDateString('en-US', { month: 'short' });
        const year = d.getFullYear();

        return `${day} ${month} ${year}`;
      };

      const val = (k) => asText(row?.[k]);

      const parseSizes = (sizeText) => {
        if (!sizeText || sizeText === "—") return [];
        const sizes = String(sizeText).split(/[,;|/]+/).map(s => s.trim()).filter(Boolean);
        return sizes;
      };

      const parseShades = (shadeText) => {
        if (!shadeText || shadeText === "—") return [];
        const shades = String(shadeText).split(/[,;|/]+/).map(s => s.trim()).filter(Boolean);
        return shades;
      };

      const HIGHLIGHTS = new Set(["Lot Number", "Party Name", "Garment Type", "Priority", "Tape/Lace", "Bottom Type", "Zip"]);

      // ====== PAGE SCAFFOLDS ======
      const drawPageBorder = (PAGE) => {
        doc.setDrawColor(...C.black);
        doc.setLineWidth(0.8);
        doc.rect(12, 12, PAGE.w - 24, PAGE.h - 24);
      };

      const firstPageScaffold = () => {
        const PAGE = { w: doc.internal.pageSize.getWidth(), h: doc.internal.pageSize.getHeight() };
        doc.setFillColor(...C.white);
        doc.rect(0, 0, PAGE.w, PAGE.h, "F");
        drawPageBorder(PAGE);
        return PAGE;
      };

      const innerPageScaffold = () => {
        const PAGE = { w: doc.internal.pageSize.getWidth(), h: doc.internal.pageSize.getHeight() };
        doc.setFillColor(...C.white);
        doc.rect(0, 0, PAGE.w, PAGE.h, "F");
        drawPageBorder(PAGE);
        return PAGE;
      };

      // ====== LAYOUT HELPERS ======
      let PAGE = firstPageScaffold();
      let y = 130;
      const submittedBy = asText(row?.["Submitted By"] || "—");

      const contentW = () => PAGE.w - M * 2;

      const ensurePageRoom = async (needed, topPad = 0) => {
        const bottom = PAGE.h - FOOTER_H - 40;
        if (y + needed > bottom) {
          doc.addPage();
          PAGE = innerPageScaffold();
          y = 100 + topPad;
          await pause(0);
        }
      };

      const sectionHeader = async (text, opts = {}) => {
        await ensurePageRoom(40);
        const yMid = y;

        setFont("bold", F.h3);
        doc.text(text, PAGE.w / 2, yMid, { align: "center" });

        if (opts.rightBigText) {
          setFont("bold", 28);
          const padRight = 6;
          const yOffset = 14;
          doc.text(String(opts.rightBigText), PAGE.w - M - padRight, yMid - yOffset, { align: "right" });
        }

        doc.setDrawColor(...C.black);
        doc.setLineWidth(2);
        doc.line(PAGE.w / 2 - 70, yMid + 8, PAGE.w / 2 + 70, yMid + 8);

        y += 24;
        await pause(0);
      };

      const drawCard = async ({ label, value, x, w }) => {
        const padX = 18, padY = 16;
        const labelH = F.label * 1.6;
        const maxWidth = w - padX * 2;
        const txt = value && String(value).trim() ? String(value) : "—";
        const lines = doc.splitTextToSize(txt, maxWidth);
        const lineH = F.body * 1.45;
        const contentH = Math.max(lineH, lines.length * lineH);
        const h = padY + labelH + 6 + contentH + padY;

        await ensurePageRoom(h);

        doc.setDrawColor(...C.black);
        doc.setLineWidth(1);
        doc.setFillColor(...C.white);
        doc.rect(x, y, w, h, "FD");

        setFont("bold", F.label);
        doc.text(label.toUpperCase(), x + padX, y + padY);

        setFont("bold", F.body);
        const textY = y + padY + labelH + 6;
        lines.forEach((t, i) => doc.text(t, x + padX, textY + i * lineH));

        const bottom = y + h;
        y = bottom;
        await pause(0);
        return bottom;
      };

      const drawGridRow = async (items, { cols = items.length, rowGap = GRID_ROW_GAP } = {}) => {
        const totalW = contentW();
        const gapW = GRID_COL_GAP * (cols - 1);
        const cardW = (totalW - gapW) / cols;

        const heights = items.map(({ value }) => {
          const padX = 18, padY = 16, labelH = F.label * 1.6;
          const maxWidth = cardW - padX * 2;
          const lines = doc.splitTextToSize((value || "—").toString(), maxWidth);
          const lineH = F.body * 1.45;
          return padY + labelH + 6 + Math.max(lineH, lines.length * lineH) + padY;
        });
        const rowH = Math.max(...heights);
        await ensurePageRoom(rowH);

        const yTop = y;
        let maxBottom = yTop;

        for (let i = 0; i < items.length; i++) {
          const cardX = M + i * (cardW + GRID_COL_GAP);
          const oldY = y;
          y = yTop;
          const bottom = await drawCard({ ...items[i], x: cardX, w: cardW });
          maxBottom = Math.max(maxBottom, bottom);
          y = oldY;
        }

        y = maxBottom + rowGap;
      };

      const drawTable = async (headers, data, opts = {}) => {
        const x = M;
        const tableW = contentW();

        const headerH = opts.headerH ?? 30;
        const rowH = opts.rowH ?? 22;
        const fontScale = opts.fontScale ?? 0.9;

        const headerFont = Math.max(8.5, F.body * fontScale);
        const bodyFont = Math.max(8.0, F.body * (fontScale - 0.05));

        const totalRatio = headers.reduce((s, h) => s + (h.width || 1), 0);
        const colW = headers.map((h) => ((h.width || 1) / totalRatio) * tableW);

        const drawHeader = async () => {
          await ensurePageRoom(headerH);

          doc.setFillColor(...C.white);
          doc.rect(x, y, tableW, headerH, "F");

          let cx = x;
          headers.forEach((h, i) => {
            const wCol = colW[i];
            doc.setDrawColor(...C.black);
            doc.setLineWidth(1);
            doc.rect(cx, y, wCol, headerH);

            setFont("bold", headerFont);
            doc.text(h.label, cx + wCol / 2, y + headerH / 2 + 3, { align: "center" });
            cx += wCol;
          });

          doc.setDrawColor(...C.black);
          doc.setLineWidth(1.5);
          doc.line(x, y + headerH, x + tableW, y + headerH);

          y += headerH;
        };

        const tableStartY = y;
        await drawHeader();

        for (let idx = 0; idx < data.length; idx++) {
          await ensurePageRoom(rowH);

          doc.setFillColor(...C.white);
          doc.rect(x, y, tableW, rowH, "F");

          let cx = x;
          headers.forEach((h, i) => {
            const wCol = colW[i];
            doc.setDrawColor(...C.black);
            doc.rect(cx, y, wCol, rowH);

            setFont("bold", bodyFont);
            const cell = (data[idx][h.key] ?? "").toString();
            doc.text(cell, cx + wCol / 2, y + rowH / 2 + 3, { align: "center" });
            cx += wCol;
          });

          y += rowH;
          if (idx % 12 === 0) await pause(0);
        }

        const tableEndY = y;
        doc.setDrawColor(...C.black);
        doc.setLineWidth(1);
        doc.rect(x, tableStartY, tableW, tableEndY - tableStartY, "S");
      };

      const tryDrawImage = async ({ url, x, w, h }) => {
        const padX = 18, padY = 16, labelH = F.label * 1.6;
        const cardH = h;

        await ensurePageRoom(cardH);

        doc.setDrawColor(...C.black);
        doc.setLineWidth(1);
        doc.setFillColor(...C.white);
        doc.rect(x, y, w, cardH, "FD");

        setFont("bold", F.label);
        doc.text("IMAGE", x + padX, y + padY);

        let drew = false;
        try {
          const cleanUrl = asText(url) === "—" ? "" : url;
          if (cleanUrl) {
            const dataUrl = await withTimeout(
              loadImageAsBase64ForPdf(cleanUrl, { maxWidth: IMG_MAX, maxHeight: IMG_MAX }),
              IMG_TIMEOUT_MS
            );
            if (dataUrl) {
              const p = doc.getImageProperties(dataUrl);
              const fitW = w - 40, fitH = cardH - (padY + labelH + 6) - 20;
              const ratio = Math.min(fitW / p.width, fitH / p.height);
              const iw = Math.max(1, p.width * ratio);
              const ih = Math.max(1, p.height * ratio);
              const ix = x + (w - iw) / 2;
              const iy = y + padY + labelH + 10 + (fitH - ih) / 2;
              doc.addImage(dataUrl, "JPEG", ix, iy, iw, ih);
              drew = true;
            }
          }
        } catch (_) { }
        if (!drew) {
          setFont("normal", F.meta);
          doc.text("No image provided / failed to load", x + w / 2, y + cardH / 2, { align: "center" });
        }

        y = y + cardH + GRID_ROW_GAP;
        await pause(0);
      };

      // ---------- RENDER FIRST PAGE WITH CUSTOM HEADING ----------
      const renderFirstPageWithHeading = async (customHeading) => {
        PAGE = firstPageScaffold();

        const priorityText = val("Priority")?.toString() || "";
        const priorityLower = priorityText.toLowerCase();
        const isSuperUrgent =
          priorityLower.includes("super urgent") ||
          priorityLower.includes("super_urgent");
        const isLotRepeated =
          priorityLower.includes("lot_repeated") ||
          priorityLower.includes("repeated_lot") ||
          priorityLower.includes("repeated") ||
          priorityLower.includes("repeat");

        {
          const pw = PAGE.w;
          const ph = PAGE.h;
          const pm = 24;
          const cw = pw - pm * 2;
          const ink = [0, 0, 0];
          const muted = [0, 0, 0];
          const lightSlate = [241, 245, 249];
          const pillBg = [226, 232, 240];

          doc.setFillColor(255, 255, 255);
          doc.rect(0, 0, pw, ph, "F");

          // Outer rounded frame
          doc.setDrawColor(...ink);
          doc.setLineWidth(1.2);
          doc.roundedRect(14, 14, pw - 28, ph - 28, 12, 12, "S");

          // Top Left LOGO Circle
          const logoCx = pm + 26;
          const logoCy = 50;
          doc.setDrawColor(...ink);
          doc.setLineWidth(1.1);
          doc.circle(logoCx, logoCy, 22, "S");
          if (typeof doc.setLineDashPattern === "function") {
            doc.setLineDashPattern([2.5, 2], 0);
            doc.circle(logoCx, logoCy, 19, "S");
            doc.setLineDashPattern([], 0);
          }
          setFont("bold", 13);
          doc.setTextColor(...ink);
          doc.text("JO", logoCx, logoCy + 4.5, { align: "center" });

          // Top Center Title + Division + Job Order Pill
          const centerX = isSuperUrgent ? pw / 2 - 22 : pw / 2;
          setFont("bold", 14.5);
          doc.setTextColor(...ink);
          doc.text(customHeading || "JOB ORDER FOR PRODUCTION USE", centerX, 39, { align: "center" });

          doc.setDrawColor(0, 0, 0);
          doc.setLineWidth(0.9);
          doc.line(centerX - 115, 49, centerX - 68, 49);
          doc.line(centerX + 68, 49, centerX + 115, 49);
          setFont("bold", 9);
          doc.setTextColor(0, 0, 0);
          doc.text("Garment Manufacturing Division", centerX, 52, { align: "center" });

          const pillW = 132;
          const pillH = 18;
          doc.setFillColor(...pillBg);
          doc.roundedRect(centerX - pillW / 2, 58, pillW, pillH, 9, 9, "F");
          setFont("bold", 9.5);
          doc.setTextColor(...ink);
          doc.text(`Job Order # ${joNum}`, centerX, 70, { align: "center" });

          if (isSuperUrgent) {
            // Top Right Stopwatch + Speed Lines
            const swX = pw - pm - 122;
            const swY = 48;
            doc.setDrawColor(...ink);
            doc.setLineWidth(1.8);
            doc.circle(swX, swY, 15, "S");
            doc.line(swX, swY - 15, swX, swY - 21);
            doc.line(swX - 5, swY - 21, swX + 5, swY - 21);
            doc.setLineWidth(1.5);
            doc.line(swX, swY, swX, swY - 9);
            doc.line(swX, swY, swX + 8, swY);
            doc.line(swX - 28, swY - 6, swX - 19, swY - 6);
            doc.line(swX - 33, swY, swX - 20, swY);
            doc.line(swX - 26, swY + 6, swX - 19, swY + 6);

            // Top Right SUPER URGENT + ★ PRIORITY LOT ★ Badge
            const badgeX = pw - pm - 96;
            doc.setFillColor(255, 255, 255);
            doc.setDrawColor(...ink);
            doc.setLineWidth(1.6);
            doc.roundedRect(badgeX, 24, 96, 36, 7, 7, "FD");
            setFont("bold", 15);
            doc.setTextColor(...ink);
            doc.text("SUPER", badgeX + 48, 39, { align: "center" });
            doc.text("URGENT", badgeX + 48, 54, { align: "center" });

            doc.setFillColor(...ink);
            doc.roundedRect(badgeX + 2, 62, 92, 14, 4, 4, "F");
            setFont("bold", 7.2);
            doc.setTextColor(255, 255, 255);
            doc.text("* PRIORITY LOT *", badgeX + 48, 71.5, { align: "center" });
          } else {
            const genDate = new Date().toLocaleDateString("en-US", {
              year: "numeric", month: "short", day: "numeric",
            });
            setFont("bold", 8);
            doc.setTextColor(0, 0, 0);
            doc.text(`Generated: ${genDate}`, pw - pm, 40, { align: "right" });
            doc.text(`Submitted by: ${submittedBy}`, pw - pm, 53, { align: "right" });
            if (isLotRepeated) {
              doc.setFillColor(...pillBg);
              doc.roundedRect(pw - pm - 94, 60, 94, 15, 4, 4, "F");
              setFont("bold", 7.5);
              doc.setTextColor(...ink);
              doc.text("* LOT REPEATED *", pw - pm - 47, 70, { align: "center" });
            }
          }

          // Header bottom divider
          doc.setDrawColor(...ink);
          doc.setLineWidth(0.9);
          doc.line(pm, 84, pw - pm, 84);

          // Order Details Banner Row
          let sy = 92;
          const bannerH = 24;
          const lotStr = val("Lot Number");
          const fabSup = val("FABRIC_SUPERVISOR");
          const bannerTitle =
            fabSup && fabSup !== "—" ? `Order Details (${fabSup})` : "Order Details";

          doc.setFillColor(...lightSlate);
          doc.setDrawColor(0, 0, 0);
          doc.setLineWidth(1.0);
          doc.roundedRect(pm, sy, cw, bannerH, 6, 6, "FD");

          // Right shaded Lot tab
          const tabW = 92;
          doc.setFillColor(...pillBg);
          doc.roundedRect(pw - pm - tabW, sy, tabW, bannerH, 6, 6, "F");
          doc.rect(pw - pm - tabW, sy, 8, bannerH, "F");
          doc.setDrawColor(0, 0, 0);
          doc.roundedRect(pm, sy, cw, bannerH, 6, 6, "S");

          // Small document icon in banner
          doc.setDrawColor(...ink);
          doc.setFillColor(15, 23, 42);
          doc.roundedRect(pm + 8, sy + 5, 11, 14, 2, 2, "F");
          doc.setDrawColor(255, 255, 255);
          doc.setLineWidth(0.9);
          doc.line(pm + 10.5, sy + 9, pm + 16.5, sy + 9);
          doc.line(pm + 10.5, sy + 12, pm + 16.5, sy + 12);
          doc.line(pm + 10.5, sy + 15, pm + 16.5, sy + 15);

          setFont("bold", 11);
          doc.setTextColor(...ink);
          doc.text(bannerTitle, pm + 26, sy + 16);

          setFont("bold", 13.5);
          doc.text(lotStr, pw - pm - 12, sy + 16.5, { align: "right" });

          sy += bannerH + 8;

          const drawSuperBox = (x, yPos, w, h, label, value, opts = {}) => {
            doc.setFillColor(...(opts.fill || [255, 255, 255]));
            doc.setDrawColor(0, 0, 0);
            doc.setLineWidth(1.0);
            doc.roundedRect(x, yPos, w, h, 7, 7, "FD");

            setFont("bold", 7);
            doc.setTextColor(0, 0, 0);
            doc.text(String(label).toUpperCase(), x + w / 2, yPos + 10.5, { align: "center" });

            const rawVal = value && String(value).trim() ? String(value).trim() : "—";
            const fontSize = opts.fontSize || 9.2;
            setFont("bold", fontSize);
            doc.setTextColor(0, 0, 0);

            const maxW = w - 12;
            const lines = doc.splitTextToSize(rawVal, maxW);
            const lineH = fontSize * 1.18;
            const blockH = lines.length * lineH;
            const bodyTop = yPos + 15;
            const availH = h - 18;
            const startLineY = bodyTop + Math.max(lineH * 0.75, (availH - blockH) / 2 + fontSize * 0.72);
            lines.forEach((ln, idx) => {
              doc.text(ln, x + w / 2, startLineY + idx * lineH, { align: "center" });
            });
          };

          const drawSuperRow = (items, h, gap = 7) => {
            const wEach = (cw - gap * (items.length - 1)) / items.length;
            items.forEach((it, idx) => {
              const bx = pm + idx * (wEach + gap);
              drawSuperBox(bx, sy, wEach, h, it.label, it.value, it);
            });
            sy += h + 7;
          };

          const drawSectionDivider = (title, iconType = null) => {
            const midY = sy + 6;
            doc.setDrawColor(0, 0, 0);
            doc.setLineWidth(1.0);
            doc.line(pm, midY, pw - pm, midY);

            setFont("bold", 10);
            const iconGap = iconType ? 16 : 0;
            const tw = doc.getTextWidth(title) + iconGap + 22;
            doc.setFillColor(255, 255, 255);
            doc.rect(pw / 2 - tw / 2, midY - 7, tw, 14, "F");
            doc.setTextColor(...ink);
            doc.text(title, pw / 2 + iconGap / 2, midY + 3.5, { align: "center" });

            if (iconType) {
              const ix = pw / 2 - tw / 2 + 12;
              doc.setDrawColor(...ink);
              doc.setFillColor(...ink);
              doc.setLineWidth(1);
              if (iconType === "hanger") {
                doc.circle(ix, midY - 3, 2, "S");
                doc.line(ix, midY - 1, ix - 6, midY + 3);
                doc.line(ix, midY - 1, ix + 6, midY + 3);
                doc.line(ix - 6, midY + 3, ix + 6, midY + 3);
              } else if (iconType === "gear") {
                doc.circle(ix, midY, 4, "S");
                doc.circle(ix, midY, 1.5, "F");
                for (let a = 0; a < 8; a++) {
                  const rad = (a * Math.PI) / 4;
                  doc.line(
                    ix + Math.cos(rad) * 4,
                    midY + Math.sin(rad) * 4,
                    ix + Math.cos(rad) * 5.8,
                    midY + Math.sin(rad) * 5.8
                  );
                }
              } else if (iconType === "star") {
                drawStar(doc, ix, midY, 5.5);
              }
            }
            sy += 16;
          };

          // Row 1 (5 cols)
          drawSuperRow(
            [
              { label: "JOB ORDER NO", value: joNum },
              { label: "DATE", value: vDate("Date") },
              { label: "LOT NUMBER", value: lotStr },
              { label: "PARTY NAME", value: val("Party Name") },
              { label: "BRAND", value: val("Brand") },
            ],
            36
          );

          // Row 2 (2 cols)
          drawSuperRow(
            [
              { label: "FABRIC SUPERVISOR", value: fabSup },
              { label: "ORDER NO.", value: val("Order No.") },
            ],
            34
          );

          // Row 3 (5 cols)
          drawSuperRow(
            [
              { label: "FABRIC", value: val("Fabric") },
              { label: "GARMENT TYPE", value: val("Garment Type") },
              { label: "SECTION", value: val("Section") },
              { label: "QUANTITY", value: val("Quantity") },
              { label: "UNIT", value: val("Unit") },
            ],
            38
          );

          // Row 4 (5 cols)
          drawSuperRow(
            [
              { label: "SEASON", value: val("Season") },
              { label: "STYLE", value: val("Style") },
              { label: "PATTERN", value: val("Pattern") },
              { label: "SIZE", value: val("Size") },
              { label: "PRIORITY", value: priorityText || "—", fill: pillBg, fontSize: 8.2 },
            ],
            42
          );

          // SHADE Section
          drawSectionDivider("SHADE");
          const shadeVal = val("Shade");
          const shadeLines = doc.splitTextToSize(shadeVal, cw - 24);
          const shadeH = Math.max(32, 16 + shadeLines.length * 12);
          doc.setFillColor(255, 255, 255);
          doc.setDrawColor(0, 0, 0);
          doc.setLineWidth(1.0);
          doc.roundedRect(pm, sy, cw, shadeH, 7, 7, "FD");
          setFont("bold", 8.8);
          doc.setTextColor(...ink);
          const shadeStartY = sy + (shadeH - shadeLines.length * 11) / 2 + 8.5;
          shadeLines.forEach((ln, idx) => {
            doc.text(ln, pw / 2, shadeStartY + idx * 11, { align: "center" });
          });
          sy += shadeH + 8;

          // Accessories Section
          drawSectionDivider("Accessories", "hanger");
          drawSuperRow(
            [
              { label: "COLLAR", value: val("Collar") },
              { label: "BONE", value: val("Bone") },
              { label: "TAPE/LACE", value: val("Tape/Lace") },
              { label: "BOTTOM TYPE", value: val("Bottom Type") },
              { label: "ZIP", value: val("Zip") },
              { label: "FULL BAJU", value: val("FULL BAJU") },
            ],
            36
          );

          // Special Processes Section
          drawSectionDivider("Special Processes", "gear");
          const dsEnabled = asBool(row?.["Direct Stitching"]);
          const stickerValue = row?.["Sticker"] ? String(row["Sticker"]).trim() : "—";
          drawSuperRow(
            [
              { label: "EMBROIDERY", value: val("Emb") },
              { label: "PRINTING", value: val("Printing") },
              { label: "DIRECT STITCHING", value: dsEnabled ? "Yes" : asText(row?.["Direct Stitching"]) },
              { label: "COMPONENT", value: val("Component") },
              { label: "STICKER", value: stickerValue },
            ],
            36
          );

          drawSuperRow(
            [
              { label: "EMBROIDERY DETAILS", value: val("Emb Details") },
              { label: "PRINTING DETAILS", value: val("Printing Details") },
            ],
            34
          );

          // Remarks & Visual Reference Section
          drawSectionDivider("Remarks & Visual Reference", "star");
          const footerReserve = 66;
          const remH = Math.min(185, Math.max(104, ph - sy - footerReserve));
          const colW2 = (cw - 10) / 2;

          // Left Box: REMARKS
          doc.setFillColor(255, 255, 255);
          doc.setDrawColor(0, 0, 0);
          doc.setLineWidth(1.0);
          doc.roundedRect(pm, sy, colW2, remH, 8, 8, "FD");
          doc.setFillColor(...lightSlate);
          doc.roundedRect(pm, sy, colW2, 22, 8, 8, "F");
          doc.rect(pm, sy + 12, colW2, 10, "F");
          doc.setDrawColor(0, 0, 0);
          doc.line(pm, sy + 22, pm + colW2, sy + 22);
          doc.roundedRect(pm, sy, colW2, remH, 8, 8, "S");
          // Mini note icon
          doc.setDrawColor(0, 0, 0);
          doc.setLineWidth(1.0);
          doc.roundedRect(pm + 11, sy + 5.5, 11, 11, 1.5, 1.5, "S");
          doc.line(pm + 13.5, sy + 9, pm + 19.5, sy + 9);
          doc.line(pm + 13.5, sy + 12, pm + 18, sy + 12);
          setFont("bold", 9.5);
          doc.setTextColor(0, 0, 0);
          doc.text("REMARKS", pm + 28, sy + 14.5);

          const remarksTxt = (row?.["Remarks"] ?? "").toString().trim() || "No remarks provided";
          const remLines = doc.splitTextToSize(remarksTxt, colW2 - 24);
          setFont("bold", 9.5);
          const remLineH = 13;
          const remStartY = sy + 22 + Math.max(18, (remH - 22 - remLines.length * remLineH) / 2 + 9);
          remLines.forEach((ln, idx) => {
            doc.text(ln, pm + colW2 / 2, remStartY + idx * remLineH, { align: "center" });
          });

          // Right Box: IMAGE
          const imgBoxX = pm + colW2 + 10;
          doc.setFillColor(255, 255, 255);
          doc.setDrawColor(0, 0, 0);
          doc.roundedRect(imgBoxX, sy, colW2, remH, 8, 8, "FD");
          doc.setFillColor(...lightSlate);
          doc.roundedRect(imgBoxX, sy, colW2, 22, 8, 8, "F");
          doc.rect(imgBoxX, sy + 12, colW2, 10, "F");
          doc.setDrawColor(0, 0, 0);
          doc.line(imgBoxX, sy + 22, imgBoxX + colW2, sy + 22);
          doc.roundedRect(imgBoxX, sy, colW2, remH, 8, 8, "S");
          // Mini image icon
          doc.setDrawColor(0, 0, 0);
          doc.setLineWidth(1.0);
          doc.roundedRect(imgBoxX + 11, sy + 5.5, 12, 11, 1.5, 1.5, "S");
          doc.circle(imgBoxX + 14.5, sy + 9, 1.1, "F");
          doc.line(imgBoxX + 12, sy + 15, imgBoxX + 16.5, sy + 11.5);
          doc.line(imgBoxX + 16.5, sy + 11.5, imgBoxX + 21.5, sy + 15);
          setFont("bold", 9.5);
          doc.setTextColor(0, 0, 0);
          doc.text("IMAGE", imgBoxX + 29, sy + 14.5);

          let drewSuperImg = false;
          try {
            const cleanUrl = asText(row?.["Image URL"]) === "—" ? "" : row?.["Image URL"];
            if (cleanUrl) {
              const dataUrl = await withTimeout(
                loadImageAsBase64ForPdf(cleanUrl, { maxWidth: IMG_MAX, maxHeight: IMG_MAX }),
                IMG_TIMEOUT_MS
              );
              if (dataUrl) {
                const p = doc.getImageProperties(dataUrl);
                const fitW = colW2 - 24;
                const fitH = remH - 36;
                const ratio = Math.min(fitW / p.width, fitH / p.height);
                const iw = Math.max(1, p.width * ratio);
                const ih = Math.max(1, p.height * ratio);
                const ix = imgBoxX + (colW2 - iw) / 2;
                const iy = sy + 26 + (fitH - ih) / 2;
                doc.addImage(dataUrl, "JPEG", ix, iy, iw, ih);
                drewSuperImg = true;
              }
            }
          } catch (_) { }
          if (!drewSuperImg) {
            setFont("bold", 8.5);
            doc.setTextColor(0, 0, 0);
            doc.text("No image provided", imgBoxX + colW2 / 2, sy + 22 + (remH - 22) / 2, { align: "center" });
          }

          // Bottom Footer clearly above the page border/number
          setFont("bold", 9.5);
          doc.setTextColor(...ink);
          doc.text("PLAN   •   CUT   •   PRODUCE   •   DELIVER", pw / 2, sy + remH + 22, { align: "center" });
          return;
        }

        let y = isLotRepeated ? 130 : 115;

        setFont("bold", 26);
        doc.text(customHeading, PAGE.w / 2, 50, { align: "center" });

        if (isLotRepeated) {
          const starSize = 11;
          const starSpacing = 22;
          const totalWidth = 5 * starSpacing - starSpacing / 2;
          const startX = PAGE.w / 2 - totalWidth / 2;

          for (let i = 0; i < 5; i++) {
            drawStar(doc, startX + (i * starSpacing), 72, starSize);
          }

          setFont("bold", 14);
          doc.text("LOT REPEATED", PAGE.w / 2, 95, { align: "center" });

          setFont("bold", 12);
          doc.text(`Job Order #${joNum}`, PAGE.w / 2, 115, { align: "center" });

        } else {
          setFont("bold", 12);
          doc.text(`Job Order #${joNum}`, PAGE.w / 2, 82, { align: "center" });
        }

        doc.setFillColor(...C.white);
        doc.setDrawColor(...C.black);
        doc.setLineWidth(1);
        doc.circle(M + 25, 48, 20, "FD");
        setFont("bold", 14);
        doc.text("JO", M + 25, 55, { align: "center" });

        const genDate = new Date().toLocaleDateString("en-US", {
          year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
        });
        setFont("normal", F.meta - 1);
        doc.text(`Generated: ${genDate}`, PAGE.w - M, 43, { align: "right" });
        doc.text(`Submitted by: ${submittedBy}`, PAGE.w - M, 58, { align: "right" });

        const dsEnabled = asBool(row?.["Direct Stitching"]);
        if (dsEnabled) {
          const padX = 10, hChip = 24, r = 10;
          setFont("bold", 10);
          const label = "DIRECT STITCHING";
          const wChip = doc.getTextWidth(label) + padX * 2 + 10;
          const xChip = M;
          const yChip = isLotRepeated ? 125 : 110;
          doc.setFillColor(...C.white);
          doc.setDrawColor(...C.black);
          doc.setLineWidth(1);
          doc.roundedRect(xChip, yChip - hChip + 2, wChip, hChip, r, r, "FD");
          doc.text(label, xChip + padX + 8, yChip - 6);
        }

        const drawCardForPage = async ({ label, value, x, w, isLastInRow = false }) => {
          const padX = 15, padY = 10;
          const labelH = F.label * 1.2;
          const maxWidth = w - padX * 2;
          const txt = value && String(value).trim() ? String(value) : "—";

          const isPriorityCard = label.toLowerCase() === "priority";
          const bodyFontSize = isPriorityCard ? F.body - 2 : F.body;
          const lineH = (bodyFontSize - 1) * 1.3;

          const lines = doc.splitTextToSize(txt, maxWidth);
          const contentH = Math.max(lineH, lines.length * lineH);
          const h = padY + labelH + 6 + Math.max(lineH, contentH) + padY;

          await ensurePageRoom(h);

          doc.setDrawColor(...C.black);
          doc.setLineWidth(1);
          doc.setFillColor(...C.white);
          doc.roundedRect(x, y, w, h, 8, 8, "FD");

          const priorityValue = isPriorityCard ? txt.toLowerCase() : "";
          const isRepeatedPriority = isPriorityCard && (
            priorityValue.includes("lot_repeated") ||
            priorityValue.includes("repeated_lot") ||
            priorityValue.includes("repeated") ||
            priorityValue.includes("repeat")
          );

          setFont("bold", F.label - 1);
          doc.text(label.toUpperCase(), x + w / 2, y + padY + labelH / 2 - 2, { align: "center" });

          if (isRepeatedPriority) {
            const starSize = 7;
            const starSpacing = 12;
            const totalStarWidth = 5 * starSpacing - starSpacing / 2;
            const startX = x + w / 2 - totalStarWidth / 2;
            const starY = y + padY + labelH + 6;

            for (let i = 0; i < 5; i++) {
              drawStar(doc, startX + (i * starSpacing), starY, starSize);
            }

            setFont("bold", bodyFontSize);
            const textY = starY + starSize + 6;

            lines.forEach((line, i) => {
              doc.text(line, x + w / 2, textY + i * lineH, { align: "center" });
            });
          } else {
            setFont(isPriorityCard ? "bold" : "normal", bodyFontSize);
            const textY = y + padY + labelH + 6 + (h - (padY + labelH + 6 + lines.length * lineH)) / 2;

            lines.forEach((line, i) => {
              doc.text(line, x + w / 2, textY + i * lineH, { align: "center" });
            });
          }

          const bottom = y + h;
          y = bottom;
          await pause(0);
          return bottom;
        };

        const drawGridRowForPage = async (items, { cols = items.length, rowGap = 12 } = {}) => {
          const totalW = contentW();
          const gapW = GRID_COL_GAP * (cols - 1);
          const cardW = (totalW - gapW) / cols;

          const padX = 15, padY = 10, labelH = F.label * 1.2;
          const heights = items.map(({ value, label }) => {
            const maxWidth = cardW - padX * 2;
            const txt = (value || "—").toString();

            const isPriorityCard = label?.toLowerCase() === "priority";
            const bodyFontSize = isPriorityCard ? F.body - 2 : F.body;
            const lineH = (bodyFontSize - 1) * 1.3;

            const lines = doc.splitTextToSize(txt, maxWidth);

            const priorityValue = isPriorityCard ? txt.toLowerCase() : "";
            const isRepeatedPriority = isPriorityCard && (
              priorityValue.includes("lot_repeated") ||
              priorityValue.includes("repeated_lot") ||
              priorityValue.includes("repeated") ||
              priorityValue.includes("repeat")
            );

            const extraHeight = isRepeatedPriority ? 18 : 0;

            return padY + labelH + 6 + Math.max(lineH, lines.length * lineH) + padY + extraHeight;
          });

          const rowH = Math.max(...heights);
          await ensurePageRoom(rowH + rowGap);

          const yTop = y;
          let maxBottom = yTop;

          for (let i = 0; i < items.length; i++) {
            const cardX = M + i * (cardW + GRID_COL_GAP);
            const oldY = y;
            y = yTop;
            const bottom = await drawCardForPage({
              ...items[i],
              x: cardX,
              w: cardW,
              isLastInRow: i === items.length - 1
            });
            maxBottom = Math.max(maxBottom, bottom);
            y = oldY;
          }

          y = maxBottom + rowGap;
        };

        const sectionHeaderForPage = async (text, opts = {}) => {
          await ensurePageRoom(40);

          const yMid = y + 6;

          setFont("bold", F.h3 - 2);
          doc.text(text, PAGE.w / 2, yMid, { align: "center" });

          if (opts.rightBigText) {
            setFont("bold", 22);
            const padRight = 6;
            const yOffset = 12;
            doc.text(String(opts.rightBigText), PAGE.w - M - padRight, yMid - yOffset, { align: "right" });
          }

          doc.setDrawColor(...C.black);
          doc.setLineWidth(1.2);
          doc.line(PAGE.w / 2 - 70, yMid + 10, PAGE.w / 2 + 70, yMid + 10);

          y += 26;
          await pause(0);
        };

        y += 10;

        const fabricSupervisor = val("FABRIC_SUPERVISOR") || "";
        const orderDetailsTitle = fabricSupervisor && fabricSupervisor !== "—"
          ? `Order Details (${fabricSupervisor})`
          : "Order Details";
        await sectionHeaderForPage(orderDetailsTitle, { rightBigText: ` ${val("Lot Number")}` });

        await drawGridRowForPage([
          { label: "Job Order No", value: joNum },
          { label: "Date", value: vDate("Date") },
          { label: "Lot Number", value: val("Lot Number") },
          { label: "Party Name", value: val("Party Name") },
          { label: "Brand", value: val("Brand") },
        ], { cols: 5, rowGap: 12 });

        // ADDED: FABRIC SUPERVISOR and Order No.
        await drawGridRowForPage([
          { label: "FABRIC SUPERVISOR", value: val("FABRIC_SUPERVISOR") },
          { label: "Order No.", value: val("Order No.") },
        ], { cols: 2, rowGap: 12 });

        await drawGridRowForPage([
          { label: "Fabric", value: val("Fabric") },
          { label: "Garment Type", value: val("Garment Type") },
          { label: "Section", value: val("Section") },
          { label: "Quantity", value: val("Quantity") },
          { label: "Unit", value: val("Unit") },
        ], { cols: 5, rowGap: 12 });

        await drawGridRowForPage([
          { label: "Season", value: val("Season") },
          { label: "Style", value: val("Style") },
          { label: "Pattern", value: val("Pattern") },
          { label: "Size", value: val("Size") },
          { label: "Priority", value: val("Priority") },
        ], { cols: 5, rowGap: 12 });

        await drawGridRowForPage([
          { label: "Shade", value: val("Shade") }
        ], { cols: 1, rowGap: 12 });

        await sectionHeaderForPage("Accessories");

        const collar = val("Collar") !== "—" ? val("Collar") : "—";
        const bone = val("Bone") !== "—" ? val("Bone") : "—";
        const tapeLace = val("Tape/Lace") !== "—" ? val("Tape/Lace") : "—";
        const bottomType = val("Bottom Type") !== "—" ? val("Bottom Type") : "—";
        const zip = val("Zip") !== "—" ? val("Zip") : "—";
        const fullBaju = val("FULL BAJU") !== "—" ? val("FULL BAJU") : "—";

        await drawGridRowForPage([
          { label: "Collar", value: collar },
          { label: "Bone", value: bone },
          { label: "Tape/Lace", value: tapeLace },
          { label: "Bottom Type", value: bottomType },
          { label: "Zip", value: zip },
          { label: "FULL BAJU", value: fullBaju },
        ], { cols: 6, rowGap: 12 });

        await sectionHeaderForPage("Special Processes");

        const stickerValue = row?.["Sticker"] ? String(row["Sticker"]).trim() : "—";

        await drawGridRowForPage([
          { label: "Embroidery", value: val("Emb") },
          { label: "Printing", value: val("Printing") },
          { label: "Direct Stitching", value: dsEnabled ? "Yes" : asText(row?.["Direct Stitching"]) },
          { label: "Component", value: val("Component") },
          { label: "Sticker", value: stickerValue },
        ], { cols: 5, rowGap: 12 });

        await drawGridRowForPage([
          { label: "Embroidery Details", value: val("Emb Details") },
          { label: "Printing Details", value: val("Printing Details") },
        ], { cols: 2, rowGap: 12 });

        await sectionHeaderForPage("Remarks & Visual Reference");

        const twoColW = (contentW() - GRID_COL_GAP) / 2;
        const imageHeight = 220;

        const startY = y;

        const remarksText = (row?.["Remarks"] ?? "").toString().trim() || "No remarks provided";
        const padX = 15, padY = 10, labelH = F.label * 1.2;
        const maxWidth = twoColW - padX * 2;
        const txt = remarksText;
        const lines = doc.splitTextToSize(txt, maxWidth);
        const lineH = (F.body - 1) * 1.3;
        const contentH = Math.max(lineH, lines.length * lineH);
        const remarksCardHeight = padY + labelH + 6 + Math.max(lineH, contentH) + padY;

        const finalHeight = Math.max(remarksCardHeight, imageHeight);

        await ensurePageRoom(finalHeight);

        doc.setDrawColor(...C.black);
        doc.setLineWidth(1);
        doc.setFillColor(...C.white);
        doc.roundedRect(M, startY, twoColW, finalHeight, 8, 8, "FD");

        setFont("bold", F.label - 1);
        doc.text("REMARKS", M + twoColW / 2, startY + padY + labelH / 2 - 2, { align: "center" });

        const textTotalHeight = lines.length * lineH;
        const textStartY = startY + padY + labelH + 6 + (finalHeight - (padY + labelH + 6) - textTotalHeight) / 2;

        setFont("normal", F.body);
        lines.forEach((line, i) => {
          doc.text(line, M + twoColW / 2, textStartY + i * lineH, { align: "center" });
        });

        const imageX = M + twoColW + GRID_COL_GAP;
        doc.setDrawColor(...C.black);
        doc.setLineWidth(1);
        doc.setFillColor(...C.white);
        doc.roundedRect(imageX, startY, twoColW, finalHeight, 8, 8, "FD");

        setFont("bold", F.label - 1);
        doc.text("IMAGE", imageX + twoColW / 2, startY + padY + labelH / 2 - 2, { align: "center" });

        let drewImage = false;
        try {
          const cleanUrl = asText(row?.["Image URL"]) === "—" ? "" : row?.["Image URL"];
          if (cleanUrl) {
            const dataUrl = await withTimeout(
              loadImageAsBase64ForPdf(cleanUrl, { maxWidth: IMG_MAX, maxHeight: IMG_MAX }),
              IMG_TIMEOUT_MS
            );
            if (dataUrl) {
              const p = doc.getImageProperties(dataUrl);
              const fitW = twoColW - 40;
              const fitH = finalHeight - (padY + labelH + 6) - 20;
              const ratio = Math.min(fitW / p.width, fitH / p.height);
              const iw = Math.max(1, p.width * ratio);
              const ih = Math.max(1, p.height * ratio);
              const ix = imageX + (twoColW - iw) / 2;
              const iy = startY + padY + labelH + 8 + (fitH - ih) / 2;
              doc.addImage(dataUrl, "JPEG", ix, iy, iw, ih);
              drewImage = true;
            }
          }
        } catch (_) { }

        if (!drewImage) {
          setFont("normal", F.meta);
          doc.text("No image provided / failed to load", imageX + twoColW / 2, startY + finalHeight / 2, { align: "center" });
        }

        y = startY + finalHeight + 8;

        await pause(0);
      };

      const renderSecondPage = async () => {
        PAGE = innerPageScaffold();
        const pw = PAGE.w;
        const ph = PAGE.h;
        const pm = 24;
        const cw = pw - pm * 2;
        const ink = [0, 0, 0];
        const muted = [0, 0, 0];
        const lightSlate = [241, 245, 249];

        doc.setFillColor(255, 255, 255);
        doc.rect(0, 0, pw, ph, "F");
        doc.setDrawColor(...ink);
        doc.setLineWidth(1.2);
        doc.roundedRect(14, 14, pw - 28, ph - 28, 12, 12, "S");

        const priorityText = val("Priority")?.toString() || "";
        const shouldStars = priorityText.toLowerCase().includes("lot_repeated") ||
          priorityText.toLowerCase().includes("repeated_lot") ||
          priorityText.toLowerCase().includes("repeated") ||
          priorityText.toLowerCase().includes("repeat");

        let startY = 38;
        setFont("bold", 16.5);
        doc.setTextColor(...ink);
        const lotNum = asText(row?.["Lot Number"]);
        doc.text(
          `JOB ORDER SUMMARY ${lotNum !== "—" ? `(${lotNum})` : ""}`,
          pw / 2,
          startY,
          { align: "center" }
        );

        if (shouldStars) {
          const starSize = 8;
          const starSpacing = 18;
          const totalWidth = 5 * starSpacing - starSpacing / 2;
          const startX = pw / 2 - totalWidth / 2;
          const starY = startY + 13;

          for (let i = 0; i < 5; i++) {
            drawStar(doc, startX + (i * starSpacing), starY, starSize);
          }

          setFont("bold", 10);
          doc.text("LOT REPEATED", pw / 2, starY + 16, { align: "center" });
          y = starY + 26;
        } else {
          doc.setDrawColor(0, 0, 0);
          doc.setLineWidth(1.0);
          doc.line(pm, startY + 9, pw - pm, startY + 9);
          y = startY + 18;
        }

        {
          const short = (s, n) => {
            s = asText(s);
            return s === "—" || s.length <= n ? s : s.slice(0, n - 1) + "…";
          };

          const pairs = [
            { label: "Job Order No", value: joNum },
            { label: "Date", value: vDate("Date") },
            { label: "Lot Number", value: val("Lot Number") },
            { label: "Party Name", value: short(val("Party Name"), 28) },
            { label: "FABRIC SUPERVISOR", value: short(val("FABRIC_SUPERVISOR"), 28) }, // ADDED
            { label: "Order No.", value: short(val("Order No."), 28) }, // ADDED
            { label: "Fabric", value: short(val("Fabric"), 40) },
            { label: "Brand", value: short(val("Brand"), 40) },
            { label: "Garment Type", value: short(val("Garment Type"), 40) },
            { label: "Section", value: short(val("Section"), 40) },
            { label: "Season", value: short(val("Season"), 40) },
            { label: "Shade", value: short(val("Shade"), 40) },
            { label: "Quantity", value: val("Quantity") },
            { label: "Unit", value: val("Unit") },
            { label: "Style", value: short(val("Style"), 40) },
            { label: "Priority", value: val("Priority") },
            { label: "Pattern", value: short(val("Pattern"), 40) },
            { label: "Size", value: short(val("Size"), 40) },
            { label: "Embroidery", value: short(val("Emb"), 40) },
            { label: "Printing", value: short(val("Printing"), 40) },
            { label: "Direct Stitching", value: asBool(row?.["Direct Stitching"]) ? "Yes" : asText(row?.["Direct Stitching"]) },
            { label: "Embroidery Details", value: short(val("Emb Details"), 50) },
            { label: "Printing Details", value: short(val("Printing Details"), 50) },
            { label: "Component", value: short(val("Component"), 40) },
            { label: "Collar", value: short(val("Collar"), 40) },
            { label: "Bone", value: short(val("Bone"), 40) },
            { label: "Remarks", value: short(row?.["Remarks"] ?? "No remarks provided", 80) }
          ];

          const cols = 4;
          const rowHeight = 20;
          const rowGap = 5;
          const pad = 12;
          const titleH = 16;
          const titleGap = 6;

          const rows = Math.ceil(pairs.length / cols);
          const gridH = rows * (rowHeight + rowGap) - rowGap;
          const boxW = cw;
          const boxH = pad + titleH + titleGap + gridH + pad;

          const boxX = pm;
          const boxY = y;

          doc.setDrawColor(0, 0, 0);
          doc.setFillColor(...C.white);
          doc.setLineWidth(1.0);
          doc.roundedRect(boxX, boxY, boxW, boxH, 8, 8, "FD");

          // Shaded header bar inside Order Summary
          doc.setFillColor(...lightSlate);
          doc.roundedRect(boxX, boxY, boxW, 22, 8, 8, "F");
          doc.rect(boxX, boxY + 12, boxW, 10, "F");
          doc.setDrawColor(0, 0, 0);
          doc.line(boxX, boxY + 22, boxX + boxW, boxY + 22);
          doc.roundedRect(boxX, boxY, boxW, boxH, 8, 8, "S");

          setFont("bold", 10);
          doc.setTextColor(...ink);
          doc.text("Order Summary", boxX + pad, boxY + 14.5);

          const innerX = boxX + pad;
          const innerYStart = boxY + pad + titleH + titleGap + 4;
          const colW = (boxW - pad * 2 - 12 * (cols - 1)) / cols;

          let drawY = innerYStart;
          for (let i = 0; i < pairs.length; i += cols) {
            const rowSlice = pairs.slice(i, i + cols);

            rowSlice.forEach((p, idx) => {
              const x = innerX + idx * (colW + 12);

              setFont("bold", 6.8);
              doc.setTextColor(...muted);
              doc.text((p.label || "").toUpperCase(), x, drawY);

              setFont("bold", 8.2);
              doc.setTextColor(...ink);
              const line = doc.splitTextToSize(asText(p.value), colW)[0] || "—";
              doc.text(line, x, drawY + 10);
            });

            drawY += rowHeight + rowGap;
          }

          y = boxY + boxH + 10;
        }

        // Compact Full Remarks & Visual (fits on same single page)
        const secMidY = y + 5;
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(1.0);
        doc.line(pm, secMidY, pw - pm, secMidY);
        setFont("bold", 10);
        const secTw = doc.getTextWidth("Full Remarks & Visual") + 20;
        doc.setFillColor(255, 255, 255);
        doc.rect(pw / 2 - secTw / 2, secMidY - 7, secTw, 14, "F");
        doc.setTextColor(0, 0, 0);
        doc.text("Full Remarks & Visual", pw / 2, secMidY + 3.5, { align: "center" });
        y = secMidY + 12;

        const colGap2 = 10;
        const colW2 = (cw - colGap2) / 2;
        const leftX = pm;
        const rightX = pm + colW2 + colGap2;
        const remBoxH = 118;

        // Left: COMPLETE REMARKS
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(1.0);
        doc.roundedRect(leftX, y, colW2, remBoxH, 8, 8, "FD");
        doc.setFillColor(...lightSlate);
        doc.roundedRect(leftX, y, colW2, 20, 8, 8, "F");
        doc.rect(leftX, y + 10, colW2, 10, "F");
        doc.setDrawColor(0, 0, 0);
        doc.line(leftX, y + 20, leftX + colW2, y + 20);
        doc.roundedRect(leftX, y, colW2, remBoxH, 8, 8, "S");
        setFont("bold", 8.5);
        doc.setTextColor(0, 0, 0);
        doc.text("COMPLETE REMARKS", leftX + 10, y + 13.5);

        const remarksTextFull = (row?.["Remarks"] ?? "").toString().trim() || "No remarks provided";
        const remLines2 = doc.splitTextToSize(remarksTextFull, colW2 - 20);
        setFont("bold", 8.8);
        const remStartY2 = y + 20 + Math.max(14, (remBoxH - 20 - remLines2.length * 11) / 2 + 8);
        remLines2.slice(0, 7).forEach((ln, idx) => {
          doc.text(ln, leftX + colW2 / 2, remStartY2 + idx * 11, { align: "center" });
        });

        // Right: IMAGE
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(0, 0, 0);
        doc.roundedRect(rightX, y, colW2, remBoxH, 8, 8, "FD");
        doc.setFillColor(...lightSlate);
        doc.roundedRect(rightX, y, colW2, 20, 8, 8, "F");
        doc.rect(rightX, y + 10, colW2, 10, "F");
        doc.setDrawColor(0, 0, 0);
        doc.line(rightX, y + 20, rightX + colW2, y + 20);
        doc.roundedRect(rightX, y, colW2, remBoxH, 8, 8, "S");
        setFont("bold", 8.5);
        doc.setTextColor(0, 0, 0);
        doc.text("IMAGE", rightX + 10, y + 13.5);

        let drewSumImg = false;
        try {
          const cleanUrl = asText(row?.["Image URL"]) === "—" ? "" : row?.["Image URL"];
          if (cleanUrl) {
            const dataUrl = await withTimeout(
              loadImageAsBase64ForPdf(cleanUrl, { maxWidth: IMG_MAX, maxHeight: IMG_MAX }),
              IMG_TIMEOUT_MS
            );
            if (dataUrl) {
              const p = doc.getImageProperties(dataUrl);
              const fitW = colW2 - 20;
              const fitH = remBoxH - 28;
              const ratio = Math.min(fitW / p.width, fitH / p.height);
              const iw = Math.max(1, p.width * ratio);
              const ih = Math.max(1, p.height * ratio);
              const ix = rightX + (colW2 - iw) / 2;
              const iy = y + 24 + (fitH - ih) / 2;
              doc.addImage(dataUrl, "JPEG", ix, iy, iw, ih);
              drewSumImg = true;
            }
          }
        } catch (_) { }
        if (!drewSumImg) {
          setFont("bold", 8.5);
          doc.setTextColor(0, 0, 0);
          doc.text("No image provided", rightX + colW2 / 2, y + 20 + (remBoxH - 20) / 2, { align: "center" });
        }

        y += remBoxH + 12;

        // Cutting Schedule (auto-sized to fit on this same single page)
        const csMidY = y + 5;
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(1.0);
        doc.line(pm, csMidY, pw - pm, csMidY);
        setFont("bold", 10);
        const csTw = doc.getTextWidth("Cutting Schedule") + 20;
        doc.setFillColor(255, 255, 255);
        doc.rect(pw / 2 - csTw / 2, csMidY - 7, csTw, 14, "F");
        doc.setTextColor(...ink);
        doc.text("Cutting Schedule", pw / 2, csMidY + 3.5, { align: "center" });
        y = csMidY + 12;

        const shades = parseShades(val("Shade"));
        const minRows = Math.max(6, shades.length);
        const rowCount = Math.min(10, Math.max(minRows, shades.length));

        const tableHeaders = [
          { label: "Table", key: "table", width: 1 },
          { label: "Shade", key: "shade", width: 2 },
          { label: "Quantity", key: "qty", width: 1 },
          { label: "Kharcha", key: "kharcha", width: 1 },
          { label: "Date of Cutting", key: "cut", width: 1.5 },
        ];

        const tableData = Array.from({ length: rowCount }, (_, i) => ({
          table: "",
          shade: i < shades.length ? String(shades[i]) : "",
          qty: "",
          kharcha: "Yes / No",
          cut: "",
        }));

        const availTableH = Math.max(90, ph - y - 34);
        const csHeaderH = 22;
        const csRowH = Math.min(20, Math.max(13, Math.floor((availTableH - csHeaderH) / Math.max(1, tableData.length))));
        await drawTable(tableHeaders, tableData, { rowH: csRowH, headerH: csHeaderH, fontScale: 0.85 });
      };

      const renderThirdPage = async () => {
        PAGE = innerPageScaffold();
        y = 75;

        const shortenText = (text, maxLength) => {
          if (!text || text === "—") return "—";
          if (text.length <= maxLength) return text;
          return text.substring(0, maxLength - 3) + "...";
        };

        setFont("bold", 28);
        doc.text("MATERIAL REQUISITION PLANNING", PAGE.w / 2, 55, { align: "center" });

        doc.setDrawColor(...C.black);
        doc.setLineWidth(3);
        doc.line(PAGE.w / 2 - 120, 65, PAGE.w / 2 + 120, 65);

        y += 25;

        doc.setFillColor(...C.white);
        doc.setDrawColor(...C.black);
        doc.setLineWidth(1);
        doc.rect(M, y - 5, contentW(), 40, "FD");

        setFont("bold", 14);
        doc.text(`JOB ORDER: ${joNum}`, M + 25, y + 10);

        setFont("bold", 14);
        doc.text(`LOT NUMBER: ${val("Lot Number")}`, M + 180, y + 10);

        setFont("bold", 14);
        doc.text(`PARTY: ${shortenText(val("Party Name"), 22)}`, M + 350, y + 10);

        setFont("bold", 14);
        doc.text(`DATE: ${vDate("Date")}`, PAGE.w - M - 25, y + 10, { align: "right" });

        y += 50;

        const colGap = 25;
        const leftColW = (contentW() - colGap) * 0.55;
        const rightColW = (contentW() - colGap) * 0.45;

        const leftX = M;
        const leftStartY = y;

        doc.setFillColor(...C.white);
        doc.setDrawColor(...C.black);
        doc.setLineWidth(1);
        doc.rect(leftX, y, leftColW, 38, "FD");

        setFont("bold", 18);
        doc.text("MATERIAL SPECIFICATIONS", leftX + leftColW / 2, y + 24, { align: "center" });

        y += 48;

        const materialData = [
          { label: "FABRIC", value: val("Fabric") },
          { label: "BRAND", value: val("Brand") },
          { label: "GARMENT TYPE", value: val("Garment Type") },
          { label: "FABRIC SUPERVISOR", value: val("FABRIC_SUPERVISOR") }, // ADDED
          { label: "ORDER NO.", value: val("Order No.") }, // ADDED
          { label: "QUANTITY", value: `${val("Quantity")} ${val("Unit")}` },
          { label: "SIZE", value: val("Size") },
          { label: "STYLE", value: val("Style") },
          { label: "PATTERN", value: val("Pattern") },
          { label: "TAPE/LACE", value: val("Tape/Lace") },
          { label: "BOTTOM TYPE", value: val("Bottom Type") },
          { label: "ZIP", value: val("Zip") },
          { label: "COLLAR", value: val("Collar") },
          { label: "BONE", value: val("Bone") },
          { label: "OTHER COMPONENTS", value: val("Component") },
          { label: "SECTION", value: val("Section") },
          { label: "SEASON", value: val("Season") },
          { label: "PRIORITY", value: val("Priority") },
          { label: "SUBMITTED BY", value: val("Submitted By") },
          { label: "REMARKS", value: shortenText(row?.["Remarks"] ?? "", 50) },
        ];

        const rowHeight = 23;
        const labelWidth = 130;

        for (let i = 0; i < materialData.length; i++) {
          const item = materialData[i];

          if (item.separator) {
            doc.setDrawColor(...C.black);
            doc.setLineWidth(0.5);
            doc.line(leftX + 10, y + 8, leftX + leftColW - 10, y + 8);
            y += 15;
            continue;
          }

          await ensurePageRoom(rowHeight);

          setFont("bold", 11);
          doc.text(item.label, leftX + 15, y + 15);

          setFont("bold", 12);

          const valueText = item.value || "—";
          const maxWidth = leftColW - labelWidth - 25;

          const lines = doc.splitTextToSize(valueText, maxWidth);
          if (lines.length > 1) {
            for (let idx = 0; idx < lines.length; idx++) {
              doc.text(lines[idx], leftX + labelWidth + 15, y + 15 + (idx * 11));
            }
            y += (lines.length * 11) + 10;
          } else {
            doc.text(valueText, leftX + labelWidth + 15, y + 15);
            y += rowHeight;
          }
        }

        const leftColumnBottom = y;

        const rightX = M + leftColW + colGap;
        const rightStartY = leftStartY;
        let rightY = rightStartY;

        doc.setFillColor(...C.white);
        doc.setDrawColor(...C.black);
        doc.setLineWidth(1);
        doc.rect(rightX, rightY, rightColW, 38, "FD");

        setFont("bold", 18);
        doc.text("VISUAL REFERENCE", rightX + rightColW / 2, rightY + 24, { align: "center" });

        rightY += 48;

        await ensurePageRoom(200);
        doc.setFillColor(...C.white);
        doc.setDrawColor(...C.black);
        doc.setLineWidth(1.5);
        doc.rect(rightX, rightY, rightColW, 190, "FD");

        const hasImage = row?.["Image URL"] && String(row?.["Image URL"]).trim() !== "";
        if (hasImage) {
          try {
            const dataUrl = await withTimeout(
              loadImageAsBase64ForPdf(row["Image URL"], { maxWidth: 350, maxHeight: 150 }),
              IMG_TIMEOUT_MS
            );
            if (dataUrl) {
              const p = doc.getImageProperties(dataUrl);
              const fitW = rightColW - 50;
              const fitH = 150;
              const ratio = Math.min(fitW / p.width, fitH / p.height);
              const iw = Math.max(1, p.width * ratio);
              const ih = Math.max(1, p.height * ratio);
              const ix = rightX + (rightColW - iw) / 2;
              const iy = rightY + 20;
              doc.addImage(dataUrl, "JPEG", ix, iy, iw, ih);
            } else {
              setFont("normal", 13);
              doc.text("No image available", rightX + rightColW / 2, rightY + 100, { align: "center" });
            }
          } catch {
            setFont("normal", 13);
            doc.text("Image load failed", rightX + rightColW / 2, rightY + 100, { align: "center" });
          }
        } else {
          setFont("normal", 13);
          doc.text("No image provided", rightX + rightColW / 2, rightY + 100, { align: "center" });
        }

        rightY += 205;

        doc.setFillColor(...C.white);
        doc.setDrawColor(...C.black);
        doc.setLineWidth(1);
        doc.rect(rightX, rightY, rightColW, 38, "FD");

        setFont("bold", 18);
        doc.text("PLANNING STATUS", rightX + rightColW / 2, rightY + 24, { align: "center" });

        rightY += 48;

        const planningItems = [
          { label: "Material Ordered" },
          { label: "Zip Received" },
          { label: "Dori Received" },
          { label: "Label Received" },
          { label: "Tag Received" },
          { label: "Washcare Received" },
        ];

        for (let idx = 0; idx < planningItems.length; idx++) {
          const item = planningItems[idx];

          doc.setDrawColor(...C.black);
          doc.setLineWidth(1.2);
          doc.rect(rightX + 20, rightY - 5, 14, 14);

          setFont("normal", 13);
          doc.text(item.label, rightX + 45, rightY + 3);

          setFont("normal", 12);
          doc.text("__ / __ / ____", rightX + rightColW - 25, rightY + 3, { align: "right" });

          rightY += 22;
        }

        const rightColumnBottom = rightY;
        y = Math.max(leftColumnBottom, rightColumnBottom);
        y += 30;

        await ensurePageRoom(50);

        // doc.setFillColor(...C.white);
        // doc.setDrawColor(...C.black);
        // doc.setLineWidth(1);
        // doc.rect(M, y, contentW(), 42, "FD");

        // setFont("bold", 18);
        // doc.text("MATERIAL REQUIREMENTS", M + contentW() / 2, y + 26, { align: "center" });

        y += 20;

        const requirementsHeaders = [
          { label: "MATERIAL ITEM", key: "item", width: 2 },
          { label: "DESCRIPTION", key: "description", width: 2 },
          { label: "ORDERED QTY", key: "ordered", width: 1 },
          { label: "RECEIVED QTY", key: "received", width: 1 },
          { label: "STATUS", key: "status", width: 1.5 },
        ];

        const requirementsData = [
          { item: "MAIN FABRIC", description: val("Fabric"), ordered: "", received: "", status: "" },
          { item: "COLLAR", description: val("Collar") || "As per design", ordered: "", received: "", status: "" },
          { item: "BONE", description: val("Bone") || "As per design", ordered: "", received: "", status: "" },
          { item: "ZIPPERS", description: val("Zip") || "As per design", ordered: "", received: "", status: "" },
          { item: "TAPE/LACE", description: val("Tape/Lace") || "As required", ordered: "", received: "", status: "" },
          { item: "BOTTOM MATERIAL", description: val("Bottom Type") || "As per style", ordered: "", received: "", status: "" },
          { item: "THREAD", description: "Matching thread", ordered: "", received: "", status: "" },
          { item: "LABELS", description: "Brand Labels", ordered: "", received: "", status: "" },
          { item: "Tag", description: "Tag", ordered: "", received: "", status: "" },
          { item: "PACKAGING", description: "Polybags", ordered: "", received: "", status: "" },
          { item: "OTHER COMPONENTS", description: val("Component") || "Various trims", ordered: "", received: "", status: "" },
          { item: "", description: "", ordered: "", received: "", status: "" },
        ];

        await drawTable(requirementsHeaders, requirementsData, {
          rowH: 28,
          headerH: 34,
          fontScale: 0.9
        });

        y += 15;
      };

      const renderLandscapeTablePage = async () => {
        doc.addPage("a4", "landscape");

        // Fetch QR Code data
        const lotNumber = (row?.["Lot Number"] ?? "").toString().trim();
        const qrData = lotNumber
          ? `${QR_SCAN_WEB_APP_URL}?lot=${encodeURIComponent(lotNumber)}`
          : (row?.["Job Order No"] ?? "").toString().trim() || "SampleQR";
        const qrBase64 = await withTimeout(getQrCodeBase64(qrData), 3000);

        // Check if fabric includes RFD
        const fabricValue = (row?.["Fabric"] ?? row?.Fabric ?? "").toString().trim();
        const isRfdFabric = fabricValue.toLowerCase().includes("rfd");
        const rfdBoxImg = isRfdFabric ? await withTimeout(getRfdInstructionBoxImage(310, 80), 3000) : null;
        const patternCheckImg = await withTimeout(getPatternCheckInstructionImage(116, 24), 3000);

        const LANDSCAPE_W = doc.internal.pageSize.getWidth();
        const LANDSCAPE_H = doc.internal.pageSize.getHeight();

        const priorityText = val("Priority")?.toString() || "";
        const shouldStars = priorityText.toLowerCase().includes("lot_repeated") ||
          priorityText.toLowerCase().includes("repeated_lot") ||
          priorityText.toLowerCase().includes("repeated") ||
          priorityText.toLowerCase().includes("repeat");

        const dsEnabled = asBool(row?.["Direct Stitching"]);

        const shades = parseShades(val("Shade"));
        const sizes = parseSizes(val("Size"));

        // Get component information for cutting table
        const component = val("Component") !== "—" ? val("Component") : "";
        const collar = val("Collar") !== "—" ? val("Collar") : "";
        const bone = val("Bone") !== "—" ? val("Bone") : "";
        const zip = val("Zip") !== "—" ? val("Zip") : "";

        const M = 20; // Clean margin inside outer rounded frame
        const tableX = M;
        const tableWidth = LANDSCAPE_W - 2 * M;

        const ROW_HEIGHT = 31;
        const HEADER_HEIGHT = ROW_HEIGHT * 1.0;

        const maxRowsPerPage = Math.floor((LANDSCAPE_H - 145) / ROW_HEIGHT) - 1;
        const colorsPerPage = Math.min(8, maxRowsPerPage - 1);

        const shadeBatches = [];
        for (let i = 0; i < shades.length; i += colorsPerPage) {
          shadeBatches.push(shades.slice(i, i + colorsPerPage));
        }

        if (shadeBatches.length === 0) {
          shadeBatches.push([]);
        }

        const shortenText = (text, maxLength) => {
          if (!text || text === "—") return "—";
          if (text.length <= maxLength) return text;
          return text.substring(0, maxLength - 3) + "...";
        };

        const isSuperUrgent =
          priorityText.toLowerCase().includes("super urgent") ||
          priorityText.toLowerCase().includes("super_urgent");

        const drawPageHeader = () => {
          const lightSlate = [241, 245, 249];
          const pillBg = [226, 232, 240];

          doc.setFillColor(255, 255, 255);
          doc.rect(0, 0, LANDSCAPE_W, LANDSCAPE_H, "F");

          // Outer rounded frame matching JobCard theme
          doc.setDrawColor(0, 0, 0);
          doc.setLineWidth(1.1);
          doc.roundedRect(10, 10, LANDSCAPE_W - 20, LANDSCAPE_H - 20, 10, 10, "S");

          // Top Left JO Circle
          const logoCx = M + 20;
          const logoCy = 38;
          doc.setDrawColor(0, 0, 0);
          doc.setLineWidth(1.0);
          doc.circle(logoCx, logoCy, 17, "S");
          if (typeof doc.setLineDashPattern === "function") {
            doc.setLineDashPattern([2, 1.5], 0);
            doc.circle(logoCx, logoCy, 14.5, "S");
            doc.setLineDashPattern([], 0);
          }
          setFont("bold", 11);
          doc.setTextColor(0, 0, 0);
          doc.text("JO", logoCx, logoCy + 4, { align: "center" });

          // Center Title + Division + Pill
          const centerX = isSuperUrgent ? LANDSCAPE_W / 2 - 20 : LANDSCAPE_W / 2;
          setFont("bold", 14.5);
          doc.setTextColor(0, 0, 0);
          doc.text("CUTTING TABLE ______", centerX, 29, { align: "center" });

          doc.setDrawColor(0, 0, 0);
          doc.setLineWidth(0.7);
          doc.line(centerX - 110, 36, centerX - 66, 36);
          doc.line(centerX + 66, 36, centerX + 110, 36);
          setFont("bold", 8);
          doc.text("Garment Manufacturing Division", centerX, 38.5, { align: "center" });

          const lotNumberStr = val("Lot Number") || "—";
          const pillW = 190;
          doc.setFillColor(...pillBg);
          doc.roundedRect(centerX - pillW / 2, 43, pillW, 15, 7.5, 7.5, "F");
          setFont("bold", 8.5);
          doc.text(`Job Order # ${joNum}   |   LOT: ${lotNumberStr}`, centerX, 53, { align: "center" });

          // Top Right
          if (isSuperUrgent) {
            const swX = LANDSCAPE_W - M - 112;
            const swY = 38;
            doc.setDrawColor(0, 0, 0);
            doc.setLineWidth(1.5);
            doc.circle(swX, swY, 12, "S");
            doc.line(swX, swY - 12, swX, swY - 17);
            doc.line(swX - 4, swY - 17, swX + 4, swY - 17);
            doc.line(swX, swY, swX, swY - 7);
            doc.line(swX, swY, swX + 6, swY);
            doc.line(swX - 22, swY - 4, swX - 15, swY - 4);
            doc.line(swX - 26, swY, swX - 16, swY);
            doc.line(swX - 20, swY + 4, swX - 15, swY + 4);

            const badgeX = LANDSCAPE_W - M - 90;
            doc.setFillColor(255, 255, 255);
            doc.setDrawColor(0, 0, 0);
            doc.setLineWidth(1.4);
            doc.roundedRect(badgeX, 18, 90, 28, 6, 6, "FD");
            setFont("bold", 12);
            doc.text("SUPER", badgeX + 45, 30, { align: "center" });
            doc.text("URGENT", badgeX + 45, 42, { align: "center" });

            doc.setFillColor(0, 0, 0);
            doc.roundedRect(badgeX + 2, 48, 86, 12, 3, 3, "F");
            setFont("bold", 6.5);
            doc.setTextColor(255, 255, 255);
            doc.text("* PRIORITY LOT *", badgeX + 45, 56, { align: "center" });
            doc.setTextColor(0, 0, 0);
          } else {
            const brand = val("Brand") || "—";
            setFont("bold", 8.5);
            doc.text(`DATE: ${vDate("Date")}`, LANDSCAPE_W - M, 28, { align: "right" });
            doc.text(`BRAND: ${shortenText(brand, 24)}`, LANDSCAPE_W - M, 40, { align: "right" });
            if (shouldStars) {
              doc.setFillColor(...pillBg);
              doc.roundedRect(LANDSCAPE_W - M - 92, 45, 92, 13, 4, 4, "F");
              setFont("bold", 7.2);
              doc.text("* LOT REPEATED *", LANDSCAPE_W - M - 46, 54, { align: "center" });
            }
          }

          // Header divider
          doc.setDrawColor(0, 0, 0);
          doc.setLineWidth(0.9);
          doc.line(M, 63, LANDSCAPE_W - M, 63);

          // 2-Row Compact Bento Info Strip
          const drawLandBox = (x, yPos, w, h, label, value, fill = [255, 255, 255]) => {
            doc.setFillColor(...fill);
            doc.setDrawColor(0, 0, 0);
            doc.setLineWidth(0.8);
            doc.roundedRect(x, yPos, w, h, 5, 5, "FD");

            setFont("bold", 6.2);
            doc.setTextColor(0, 0, 0);
            doc.text(String(label).toUpperCase(), x + w / 2, yPos + 8, { align: "center" });

            setFont("bold", 7.8);
            const raw = value && String(value).trim() ? String(value).trim() : "—";
            const clipped = shortenText(raw, Math.max(12, Math.floor(w / 5.2)));
            doc.text(clipped, x + w / 2, yPos + 18, { align: "center" });
          };

          const drawLandRow = (yPos, items, h = 23, gap = 6) => {
            const totalRatio = items.reduce((s, it) => s + (it.w || 1), 0);
            const usableW = tableWidth - gap * (items.length - 1);
            let cx = M;
            items.forEach((it) => {
              const bw = ((it.w || 1) / totalRatio) * usableW;
              drawLandBox(cx, yPos, bw, h, it.label, it.value, it.fill);
              cx += bw + gap;
            });
          };

          const quantity = val("Quantity") || "";
          const unit = val("Unit") || "sets";
          const qtyStr = quantity ? `${quantity} ${unit}` : "—";
          const style = val("Style") || "—";
          const fabric = val("Fabric") || "—";
          const garmentType = val("Garment Type") || "—";
          const section = val("Section") || "—";
          const season = val("Season") || "—";
          const pattern = val("Pattern") || "—";
          const fabricSupervisor = val("FABRIC_SUPERVISOR") || "—";
          const orderNo = val("Order No.") || "—";
          const dsValue = dsEnabled ? "YES" : (asText(row?.["Direct Stitching"]) || "NO");
          const trimsStr = [
            collar ? `Collar:${collar}` : "",
            bone ? `Bone:${bone}` : "",
            zip ? `Zip:${zip}` : "",
          ].filter(Boolean).join(" | ") || "—";
          const remarksText = row?.["Remarks"] ? String(row["Remarks"]).trim() : "—";

          drawLandRow(67, [
            { label: "LOT NUMBER", value: lotNumberStr, w: 0.9, fill: lightSlate },
            { label: "STYLE", value: style, w: 1.3 },
            { label: "FABRIC", value: fabric, w: 1.5 },
            { label: "QTY & UNIT", value: qtyStr, w: 0.9 },
            { label: "GARMENT / SECTION", value: `${garmentType} (${section})`, w: 1.3 },
            { label: "FABRIC SUPV / ORDER NO", value: `${fabricSupervisor} / ${orderNo}`, w: 1.3 },
          ]);

          drawLandRow(94, [
            { label: "SEASON / PATTERN", value: `${season} | ${pattern}`, w: 1.2 },
            { label: "COLLAR / BONE / ZIP", value: trimsStr, w: 1.4 },
            { label: "DIRECT STITCHING / COMP", value: `${dsValue}${component ? ` | ${component}` : ""}`, w: 1.3 },
            { label: "REMARKS", value: remarksText, w: 2.1, fill: lightSlate },
          ]);

          return 122;
        };

        const drawStickerBox = (startY, pageNumber) => {
          const boxWidth = 130;
          const boxHeight = 70;
          const boxSpacing = 20;
          const boxX1 = LANDSCAPE_W - (boxWidth * 2 + boxSpacing) - M;
          const boxX2 = boxX1 + boxWidth + boxSpacing;

          // Draw RFD Warning & Signature box if fabric contains RFD
          if (isRfdFabric) {
            const rfdX = M;
            const rfdWidth = 310;
            const rfdHeight = 80;

            if (rfdBoxImg) {
              try {
                doc.addImage(rfdBoxImg, "PNG", rfdX, startY, rfdWidth, rfdHeight);
              } catch (err) {
                console.warn("Failed to add RFD warning image to PDF, using fallback", err);
                drawFallbackRfdBox(doc, rfdX, startY, rfdWidth, rfdHeight);
              }
            } else {
              drawFallbackRfdBox(doc, rfdX, startY, rfdWidth, rfdHeight);
            }
          }

          // Draw cutting completion scanning QR code next to stickers
          const qrSize = 75;
          const qrX = boxX1 - qrSize - 20;

          if (qrBase64) {
            try {
              doc.addImage(qrBase64, "JPEG", qrX, startY, qrSize, qrSize);
            } catch (err) {
              console.warn("Failed to add QR image to PDF, using fallback", err);
              drawVectorQrCode(doc, qrX, startY, qrSize);
            }
          } else {
            doc.drawVectorQrCode = drawVectorQrCode; // Keep fallback structure consistent
            drawVectorQrCode(doc, qrX, startY, qrSize);
          }

          const labelX = qrX - 8;
          setFont("bold", 9);
          doc.text("CUTTING COMPLETION", labelX, startY + 20, { align: "right" });
          doc.text("SCANNING", labelX, startY + 34, { align: "right" });

          const lotLabel = (row?.["Lot Number"] ?? "").toString().trim() || (row?.["Job Order No"] ?? "").toString().trim() || "—";
          setFont("normal", 8);
          doc.text(`Lot: ${lotLabel}`, labelX, startY + 50, { align: "right" });

          // Draw signature line below QR code
          setFont("bold", 7.5);
          doc.text("Cutting Master Sign", qrX + qrSize / 2, startY + 88, { align: "center" });
          doc.setDrawColor(...C.black);
          doc.setLineWidth(0.8);
          doc.line(qrX - 10, startY + 95, qrX + qrSize + 10, startY + 95);

          // Draw PARTA CHECKED sticker
          doc.setDrawColor(...C.black);
          doc.setLineWidth(1.5);
          doc.rect(boxX1, startY, boxWidth, boxHeight);

          doc.setFillColor(255, 255, 255);
          doc.rect(boxX1, startY, boxWidth, boxHeight, "F");

          let contentY = startY + 10;

          setFont("bold", 11);
          doc.text("PARTA CHECKED", boxX1 + boxWidth / 2, contentY, { align: "center" });
          contentY += 15;

          doc.setDrawColor(...C.black);
          doc.setLineWidth(0.8);
          doc.line(boxX1 + 10, contentY, boxX1 + boxWidth - 10, contentY);
          contentY += 10;

          setFont("bold", 9);
          doc.text("DATE :", boxX1 + 12, contentY);

          const dateLineStartX1 = boxX1 + 45;
          const dateLineEndX1 = boxX1 + boxWidth - 12;

          doc.setDrawColor(...C.black);
          doc.setLineWidth(0.8);
          const dateLineY1 = contentY + 3;
          doc.line(dateLineStartX1, dateLineY1, dateLineEndX1, dateLineY1);
          contentY += 14;

          setFont("bold", 10);
          doc.text("Parta Incharge Sign", boxX1 + boxWidth / 2, contentY, { align: "center" });
          contentY += 7;

          doc.setDrawColor(...C.black);
          doc.setLineWidth(0.8);
          const signLineY1 = contentY + 1;
          const signLineStartX1 = boxX1 + 15;
          const signLineEndX1 = boxX1 + boxWidth - 15;
          doc.line(signLineStartX1, signLineY1, signLineEndX1, signLineY1);

          // Draw QUALITY CHECKED sticker
          const qcBoxHeight = boxHeight + 16;
          doc.setFillColor(255, 255, 255);
          doc.setDrawColor(...C.black);
          doc.setLineWidth(1.5);
          doc.rect(boxX2, startY, boxWidth, qcBoxHeight, "FD");

          contentY = startY + 10;

          setFont("bold", 11);
          doc.text("QUALITY CHECKED", boxX2 + boxWidth / 2, contentY, { align: "center" });
          contentY += 8;

          doc.setDrawColor(...C.black);
          doc.setLineWidth(0.8);
          doc.line(boxX2 + 10, contentY, boxX2 + boxWidth - 10, contentY);
          contentY += 10;

          setFont("bold", 9);
          doc.text("DATE :", boxX2 + 12, contentY);

          const dateLineStartX2 = boxX2 + 45;
          const dateLineEndX2 = boxX2 + boxWidth - 12;

          doc.setDrawColor(...C.black);
          doc.setLineWidth(0.8);
          const dateLineY2 = contentY + 3;
          doc.line(dateLineStartX2, dateLineY2, dateLineEndX2, dateLineY2);
          contentY += 7;

          // Post-cutting pattern check line inside QUALITY CHECKED box
          if (patternCheckImg) {
            try {
              doc.addImage(patternCheckImg, "PNG", boxX2 + 7, contentY, boxWidth - 14, 22);
            } catch {
              setFont("bold", 6.5);
              doc.text("Cutting ke baad Pattern lagakar check karna hai.", boxX2 + boxWidth / 2, contentY + 12, { align: "center", maxWidth: boxWidth - 12 });
            }
          } else {
            setFont("bold", 6.5);
            doc.text("Cutting ke baad Pattern lagakar check karna hai.", boxX2 + boxWidth / 2, contentY + 12, { align: "center", maxWidth: boxWidth - 12 });
          }
          contentY += 31;

          setFont("bold", 10);
          doc.text("Quality Checked Sign", boxX2 + boxWidth / 2, contentY, { align: "center" });
          contentY += 7;

          doc.setDrawColor(...C.black);
          doc.setLineWidth(0.8);
          const signLineY2 = contentY + 1;
          const signLineStartX2 = boxX2 + 15;
          const signLineEndX2 = boxX2 + boxWidth - 15;
          doc.line(signLineStartX2, signLineY2, signLineEndX2, signLineY2);

          return startY + 95 + 8;
        };

        const drawTablePage = (shadeBatch, pageIndex, totalPages, startSrNo) => {
          const tableStartY = drawPageHeader(pageIndex + 1, totalPages);
          let y = tableStartY;

          const fabricLotNo = val("Fabric Lot No") || val("Fabric Lot") || "—";
          const ribLotNo = val("Rib Lot No") || val("Rib Lot") || "—";

          const tableData = [];
          const rowsNeeded = Math.max(colorsPerPage, shadeBatch.length);

          for (let i = 0; i < rowsNeeded; i++) {
            const srNo = startSrNo + i;
            const row = {
              sr_no: srNo.toString(),
              shade: i < shadeBatch.length ? shadeBatch[i] : "",
              fabric_lot_no: i === 0 ? fabricLotNo : "",
              rib_lot_no: i === 0 ? ribLotNo : "",
              rolls: "",
              kgs: ""
            };

            if (sizes.length > 0) {
              sizes.forEach(size => {
                row[`size_${size}`] = "";
              });
            }

            row.total_pcs = "";
            row.kapda_layer_weight = "";
            row.layer_piece = "";
            row.layer_inch = "";
            row.daya = "";
            row.cutting_weight = "";
            row.kapda_vapsi = "";

            tableData.push(row);
          }

          if (pageIndex === totalPages - 1) {
            tableData.push({
              sr_no: "TOTAL",
              shade: "",
              fabric_lot_no: "",
              rib_lot_no: "",
              rolls: "",
              kgs: "",
              ...(sizes.reduce((acc, size) => {
                acc[`size_${size}`] = "";
                return acc;
              }, {})),
              total_pcs: "",
              kapda_layer_weight: "",
              layer_piece: "",
              layer_inch: "",
              daya: "",
              cutting_weight: "",
              kapda_vapsi: "",
              isTotalRow: true
            });
          }

          const generateTableHeaders = () => {
            const headers = [
              { label: "SR", key: "sr_no", width: 0.4 }, // Reduced from 0.5
              { label: "SHADE", key: "shade", width: 1.3 }, // Reduced from 1.5
              { label: "FABRIC\nLOT", key: "fabric_lot_no", width: 0.8 }, // Reduced from 0.9
              { label: "RIB\nLOT", key: "rib_lot_no", width: 0.8 }, // Reduced from 0.9
              { label: "ROLLS", key: "rolls", width: 0.6 }, // Reduced from 0.7
              { label: "KGS", key: "kgs", width: 0.6 }, // Reduced from 0.7
            ];

            if (sizes.length > 0) {
              sizes.forEach(size => {
                headers.push({
                  label: size,
                  key: `size_${size}`,
                  width: 0.55 // Reduced from 0.6
                });
              });
            }

            headers.push(
              { label: "TOTAL\nPCS", key: "total_pcs", width: 0.65 }, // Reduced from 0.7
              { label: "KAPDA\nLAYER", key: "kapda_layer_weight", width: 0.8 }, // Reduced from 0.9
              { label: "LAYER\nPCS", key: "layer_piece", width: 0.65 }, // Reduced from 0.7
              { label: "LAYER\nINCH", key: "layer_inch", width: 0.65 }, // Reduced from 0.7
              { label: "DIA", key: "daya", width: 0.55 }, // Reduced from 0.6
              { label: "CUTTING\nWT", key: "cutting_weight", width: 0.75 }, // Reduced from 0.8
              { label: "KAPDA\nVAPSI", key: "kapda_vapsi", width: 0.65 } // Reduced from 0.7
            );

            return headers;
          };

          const tableHeaders = generateTableHeaders();

          const drawTableHeader = () => {
            doc.setFillColor(...C.white);
            doc.rect(tableX, y, tableWidth, HEADER_HEIGHT, "F");

            let currentX = tableX;
            const totalRatio = tableHeaders.reduce((sum, h) => sum + (h.width || 1), 0);

            tableHeaders.forEach((h, i) => {
              const colWidth = (h.width / totalRatio) * tableWidth;

              doc.setDrawColor(...C.black);
              doc.setLineWidth(0.5);
              doc.rect(currentX, y, colWidth, HEADER_HEIGHT);

              setFont("bold", 6.5); // Reduced from 7 to 6.5

              if (h.label.length <= 3 && /^[A-Z0-9]+$/.test(h.label) && !h.label.includes('\n')) {
                doc.text(h.label, currentX + colWidth / 2, y + HEADER_HEIGHT / 2 - 2, { align: "center" });

                doc.setDrawColor(...C.black);
                doc.setLineWidth(0.3);
                doc.line(currentX + 2, y + HEADER_HEIGHT / 2,
                  currentX + colWidth - 2, y + HEADER_HEIGHT / 2);
              } else {
                const lines = h.label.split('\n');
                const lineHeight = 6; // Reduced from 7 to 6
                const startY = y + (HEADER_HEIGHT - (lines.length * lineHeight)) / 2 + 3; // Reduced from 5 to 3

                lines.forEach((line, lineIdx) => {
                  doc.text(line, currentX + colWidth / 2, startY + (lineIdx * lineHeight), { align: "center" });
                });
              }

              currentX += colWidth;
            });

            doc.setDrawColor(...C.black);
            doc.setLineWidth(1);
            doc.line(tableX, y + HEADER_HEIGHT, tableX + tableWidth, y + HEADER_HEIGHT);

            return HEADER_HEIGHT;
          };

          const drawTableRows = (headerHeight) => {
            const totalRatio = tableHeaders.reduce((sum, h) => sum + (h.width || 1), 0);
            const tableStartRowY = y + headerHeight;

            for (let rowIndex = 0; rowIndex < tableData.length; rowIndex++) {
              const row = tableData[rowIndex];
              const rowY = tableStartRowY + (rowIndex * ROW_HEIGHT);

              if (rowIndex % 2 === 0) {
                doc.setFillColor(...C.white);
              } else {
                doc.setFillColor(245, 245, 245);
              }
              doc.rect(tableX, rowY, tableWidth, ROW_HEIGHT, "F");

              if (row.isTotalRow) {
                doc.setDrawColor(...C.black);
                doc.setLineWidth(1);
                doc.line(tableX, rowY, tableX + tableWidth, rowY);
              }

              let currentX = tableX;

              tableHeaders.forEach((h, i) => {
                const colWidth = (h.width / totalRatio) * tableWidth;

                doc.setDrawColor(...C.black);
                doc.setLineWidth(0.3);
                doc.rect(currentX, rowY, colWidth, ROW_HEIGHT);

                const cellValue = row[h.key] || "";

                if (row.isTotalRow) {
                  setFont("bold", 7); // Reduced from 8 to 7
                } else if (h.key === "shade") {
                  setFont("bold", 7.5);
                } else {
                  setFont("normal", 7); // Reduced from 8 to 7
                }

                if (h.key === "shade" || h.key === "fabric_lot_no" || h.key === "rib_lot_no") {
                  const textValue = String(cellValue);
                  const maxWidth = colWidth - 4; // Reduced from 6 to 4
                  const lines = doc.splitTextToSize(textValue, maxWidth);
                  const lineHeight = 6; // Reduced from 7 to 6
                  const totalTextHeight = lines.length * lineHeight;
                  const startY = rowY + (ROW_HEIGHT - totalTextHeight) / 2 + 3; // Reduced from 4 to 3

                  lines.forEach((line, lineIdx) => {
                    doc.text(line, currentX + colWidth / 2, startY + (lineIdx * lineHeight), { align: "center" });
                  });
                } else {
                  doc.text(String(cellValue), currentX + colWidth / 2, rowY + ROW_HEIGHT / 2 + 1, { align: "center" });
                }

                currentX += colWidth;
              });
            }

            return tableStartRowY + (tableData.length * ROW_HEIGHT);
          };

          const headerHeight = drawTableHeader();
          const tableBottom = drawTableRows(headerHeight);

          const totalTableHeight = headerHeight + (tableData.length * ROW_HEIGHT);
          doc.setDrawColor(...C.black);
          doc.setLineWidth(0.8); // Reduced from 1 to 0.8
          doc.rect(tableX, y, tableWidth, totalTableHeight, "S");

          y = tableBottom + 12; // Reduced from 20 to 12

          const stickerBottom = drawStickerBox(y, pageIndex + 1);
          y = stickerBottom + 12; // Reduced from 20 to 12

          setFont("normal", 7); // Reduced from 8 to 7
          const now = new Date().toLocaleDateString("en-IN", {
            day: "2-digit", month: "short", year: "numeric"
          });
          doc.text(`Printed: ${now}`, LANDSCAPE_W / 2, LANDSCAPE_H - 8, { align: "center" }); // Reduced from -10 to -8

          doc.text(`JOB: ${joNum}`, LANDSCAPE_W - M, LANDSCAPE_H - 8, { align: "right" });

          return startSrNo + rowsNeeded;
        };

        let currentSrNo = 1;
        shadeBatches.forEach((batch, index) => {
          if (index > 0) {
            doc.addPage("a4", "landscape");
          }
          currentSrNo = drawTablePage(batch, index, shadeBatches.length, currentSrNo);
        });
      };
      // ---------- BUILD ALL PAGES ----------

      // Page 1: Job Order for EA
      await renderFirstPageWithHeading("JOB ORDER FOR EA");
      doc.addPage();
      await pause(0);

      // Page 2: Job Order for HOD
      await renderFirstPageWithHeading("JOB ORDER FOR HOD");
      doc.addPage();
      await pause(0);

      // Page 3: Job Order for Cutting Head
      await renderFirstPageWithHeading("JOB ORDER FOR CUTTING HEAD");
      doc.addPage();
      await pause(0);

      await renderFirstPageWithHeading("JOB ORDER FOR FABRIC HEAD");
      doc.addPage();
      await pause(0);

      // Page 5: Second Page (Summary)
      await renderSecondPage();
      await pause(0);

      // Page 6+: Landscape Table Pages
      await renderLandscapeTablePage();

      // ====== FOOTERS FOR ALL PAGES ======
      const totalPages = doc.internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        const w = doc.internal.pageSize.getWidth();
        const h = doc.internal.pageSize.getHeight();

        doc.setDrawColor(...C.black);
        doc.setLineWidth(1.5);
        doc.line(M, h - FOOTER_H - 10, M + 100, h - FOOTER_H - 10);

        setFont("normal", F.meta);
        doc.text(`Page ${i} of ${totalPages} • ${joNum}`, w - M, h - FOOTER_H, { align: "right" });

        if (w > h) {
          // Landscape Cutting Table Pages
          setFont("normal", F.meta);
          doc.text(`Signature __________`, M, h - FOOTER_H);
        } else if (i === 5) {
          // Summary Page
          setFont("normal", F.meta);
          doc.text(`Checked by: Production Manager`, M, h - FOOTER_H);
        }
      }

      // Log successful generation
      await logPdfGeneration(row, "single", "Generated", "PDF generated successfully");

      // Refresh the generated lots list after successful generation
      await fetchGeneratedLots();

      const safe = (s) => String(s || "").replace(/[\\/:*?"<>|]+/g, "_").slice(0, 80);
      try {
        await doc.save(`JobOrder_${safe(joNum)}.pdf`, { returnPromise: true });
      } catch {
        doc.save(`JobOrder_${safe(joNum)}.pdf`);
      }
    } catch (e) {
      // Log error
      await logPdfGeneration(row, "single", "Failed", `Error: ${e.message}`);
      alert(`Could not create PDF: ${e.message}`);
    } finally {
      setPdfBusyId(null);
    }
  };
  const exportBatchPages = async (which /* "first" | "second" | "material" */) => {
    if (pdfBatchBusy) return;
    setPdfBatchBusy(which);

    try {
      await pause(0);
      const jsPDF = await loadJsPDF();
      const doc = new jsPDF({
        orientation: "portrait",
        unit: "pt",
        format: "a3",
        compress: true,
        putOnlyUsedFonts: true,
      });

      // ====== TOKENS / SCAFFOLDS / HELPERS ======
      const M = 42;
      const FOOTER_H = 44;
      const GRID_ROW_GAP = 18;
      const GRID_COL_GAP = 20;
      const IMG_MAX = 900;
      const IMG_TIMEOUT_MS = 4000;

      const C = {
        primary: [0, 0, 0],
        accent: [0, 0, 0],
        dark: [0, 0, 0],
        grayDark: [0, 0, 0],
        gray: [0, 0, 0],
        white: [255, 255, 255],
        border: [0, 0, 0],
        tableHeader: [255, 255, 255],
        zebra: [250, 250, 250],
        success: [0, 0, 0],
        highlight: [0, 0, 0],
      };
      const F = { h1: 30, h2: 22, h3: 18, body: 13, label: 11.5, meta: 10.5, small: 9.5 };

      const setFont = (weight, size, color = C.dark) => {
        doc.setFont("Arial Black", weight);
        doc.setFontSize(size);
        doc.setTextColor(...color);
      };
      const asText = (v) => (v == null || String(v).trim() === "" ? "—" : String(v).trim());
      const asBool = (v) => /^(true|yes|y|1)$/i.test(String(v || "").trim());
      const vDate = (k, row) => (row?.[k] ? formatDateForPdf(row[k]) : "—");
      const val = (k, row) => asText(row?.[k]);

      const drawPageBorder = (PAGE) => {
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.8);
        doc.rect(12, 12, PAGE.w - 24, PAGE.h - 24);
      };

      const firstPageScaffold = () => {
        const PAGE = { w: doc.internal.pageSize.getWidth(), h: doc.internal.pageSize.getHeight() };
        doc.setFillColor(...C.white);
        doc.rect(0, 0, PAGE.w, 180, "F");
        doc.setFillColor(...C.white);
        doc.roundedRect(M, 100, PAGE.w - M * 2, PAGE.h - 200, 12, 12, "F");
        drawPageBorder(PAGE);
        return PAGE;
      };

      const innerPageScaffold = () => {
        const PAGE = { w: doc.internal.pageSize.getWidth(), h: doc.internal.pageSize.getHeight() };
        doc.setFillColor(...C.white);
        doc.rect(0, 0, PAGE.w, 90, "F");
        doc.setFillColor(...C.white);
        doc.roundedRect(M, 70, PAGE.w - M * 2, PAGE.h - 160, 12, 12, "F");
        drawPageBorder(PAGE);
        return PAGE;
      };

      let PAGE = null;
      let y = 0;
      const contentW = () => PAGE.w - M * 2;

      const ensurePageRoom = async (needed, topPad = 0) => {
        const bottom = PAGE.h - FOOTER_H;
        if (y + needed > bottom) {
          doc.addPage();
          PAGE = innerPageScaffold();
          y = 100 + topPad;
          await pause(0);
        }
      };

      const sectionHeader = async (text, opts = {}) => {
        await ensurePageRoom(40);
        const yMid = y;
        setFont("bold", F.h3, C.primary);
        doc.text(text, PAGE.w / 2, yMid, { align: "center" });

        if (opts.rightBigText) {
          setFont("bold", 28, C.highlight);
          doc.text(String(opts.rightBigText), PAGE.w - M - 6, yMid - 14, { align: "right" });
        }
        doc.setDrawColor(...C.accent);
        doc.setLineWidth(2.5);
        doc.line(PAGE.w / 2 - 70, yMid + 8, PAGE.w / 2 + 70, yMid + 8);

        y += 32;
        await pause(0);
      };

      const drawCard = async ({ label, value, x, w }) => {
        const padX = 18, padY = 16, labelH = F.label * 1.6;
        const maxWidth = w - padX * 2;
        const txt = value && String(value).trim() ? String(value) : "—";
        const lines = doc.splitTextToSize(txt, maxWidth);
        const lineH = F.body * 1.45;
        const contentH = Math.max(lineH, lines.length * lineH);
        const h = padY + labelH + 6 + Math.max(lineH, contentH) + padY;

        await ensurePageRoom(h);
        doc.setDrawColor(...C.border);
        doc.setLineWidth(1.1);
        doc.setFillColor(...C.white);
        doc.roundedRect(x, y, w, h, 8, 8, "FD");

        // Label: bold navy
        setFont("bold", F.label, C.primary);
        doc.text(label.toUpperCase(), x + padX, y + padY);

        // Value: bold black (or bold red if highlighted)
        const isHL = new Set(["Lot Number", "Party Name", "Garment Type"]).has(String(label).trim());
        setFont("bold", F.body, isHL ? C.highlight : C.dark);
        const textY = y + padY + labelH + 6;
        lines.forEach((t, i) => doc.text(t, x + padX, textY + i * lineH));

        const bottom = y + h;
        y = bottom;
        await pause(0);
        return bottom;
      };

      const drawGridRow = async (items, { cols = items.length, rowGap = GRID_ROW_GAP } = {}) => {
        const totalW = contentW();
        const gapW = GRID_COL_GAP * (cols - 1);
        const cardW = (totalW - gapW) / cols;

        // estimate tallest height
        const padX = 18, padY = 16, labelH = F.label * 1.6, lineH = F.body * 1.45;
        const heights = items.map(({ value }) => {
          const maxWidth = cardW - padX * 2;
          const txt = (value || "—").toString();
          const lines = doc.splitTextToSize(txt, maxWidth);
          return padY + labelH + 6 + Math.max(lineH, lines.length * lineH) + padY;
        });
        const rowH = Math.max(...heights);
        await ensurePageRoom(rowH);

        const yTop = y;
        let maxBottom = yTop;
        for (let i = 0; i < items.length; i++) {
          const cardX = M + i * (cardW + GRID_COL_GAP);
          const oldY = y;
          y = yTop;
          const bottom = await drawCard({ ...items[i], x: cardX, w: cardW });
          maxBottom = Math.max(maxBottom, bottom);
          y = oldY;
        }
        y = maxBottom + rowGap;
      };

      const drawKVGrid = async (pairs, { cols = 4, rowGap = 8 }) => {
        const colW = (contentW() - GRID_COL_GAP * (cols - 1)) / cols;
        const rowHeight = 24;
        for (let i = 0; i < pairs.length; i += cols) {
          await ensurePageRoom(rowHeight);
          const row = pairs.slice(i, i + cols);
          row.forEach((p, idx) => {
            const x = M + idx * (colW + GRID_COL_GAP);
            // Label: bold navy
            setFont("bold", F.small, C.primary);
            doc.text((p.label || "").toUpperCase(), x, y);
            // Value: bold black unless highlighted
            const isHL = new Set(["Lot Number", "Party Name", "Garment Type"]).has(String(p.label || "").trim());
            setFont("bold", F.small, isHL ? C.highlight : C.dark);
            const line = doc.splitTextToSize(asText(p.value), colW)[0] || "—";
            doc.text(line, x, y + 12);
          });
          y += rowHeight + rowGap;
          if ((i / cols) % 2 === 1) await pause(0);
        }
      };

      const drawTable = async (headers, data, opts = {}) => {
        const x = M;
        const tableW = contentW();

        const headerH = opts.headerH ?? 30;
        const rowH = opts.rowH ?? 22;
        const fontScale = opts.fontScale ?? 0.9;

        const headerFont = Math.max(8.5, F.body * fontScale);
        const bodyFont = Math.max(8.0, F.body * (fontScale - 0.05));

        const totalRatio = headers.reduce((s, h) => s + (h.width || 1), 0);
        const colW = headers.map((h) => ((h.width || 1) / totalRatio) * tableW);

        const drawHeader = async () => {
          await ensurePageRoom(headerH);
          doc.setFillColor(...C.tableHeader);
          doc.roundedRect(x, y, tableW, headerH, 6, 6, "F");

          let cx = x;
          headers.forEach((h, i) => {
            const wCol = colW[i];
            doc.setDrawColor(...C.border);
            doc.setLineWidth(1);
            doc.rect(cx, y, wCol, headerH);

            setFont("bold", headerFont, C.primary);
            doc.text(h.label, cx + wCol / 2, y + headerH / 2 + 3, { align: "center" });
            cx += wCol;
          });

          doc.setDrawColor(...C.accent);
          doc.setLineWidth(1.5);
          doc.line(x, y + headerH, x + tableW, y + headerH);

          y += headerH;
        };

        const tableStartY = y;
        await drawHeader();

        for (let idx = 0; idx < data.length; idx++) {
          await ensurePageRoom(rowH);
          if (idx % 2 === 0) {
            doc.setFillColor(...C.zebra);
            doc.rect(x, y, tableW, rowH, "F");
          }

          let cx = x;
          headers.forEach((h, i) => {
            const wCol = colW[i];
            doc.setDrawColor(...C.border);
            doc.rect(cx, y, wCol, rowH);

            setFont("bold", bodyFont, C.dark);
            doc.text((data[idx][h.key] ?? "").toString(), cx + wCol / 2, y + rowH / 2 + 3, { align: "center" });
            cx += wCol;
          });

          y += rowH;
          if (idx % 12 === 0) await pause(0);
        }

        const tableEndY = y;
        doc.setDrawColor(...C.border);
        doc.setLineWidth(1);
        doc.roundedRect(x, tableStartY, tableW, tableEndY - tableStartY, 6, 6, "S");
      };

      const tryDrawImage = async ({ url, x, w, h }) => {
        const padX = 18, padY = 16, labelH = F.label * 1.6;
        const cardH = h;
        await ensurePageRoom(cardH);

        doc.setDrawColor(...C.border);
        doc.setLineWidth(1.1);
        doc.setFillColor(...C.white);
        doc.roundedRect(x, y, w, cardH, 8, 8, "FD");
        setFont("bold", F.label, C.primary);
        doc.text("IMAGE", x + padX, y + padY);

        let drew = false;
        try {
          const cleanUrl = asText(url) === "—" ? "" : url;
          if (cleanUrl) {
            const dataUrl = await withTimeout(
              loadImageAsBase64ForPdf(cleanUrl, { maxWidth: IMG_MAX, maxHeight: IMG_MAX }),
              IMG_TIMEOUT_MS
            );
            if (dataUrl) {
              const p = doc.getImageProperties(dataUrl);
              const fitW = w - 40, fitH = cardH - (padY + labelH + 6) - 20;
              const ratio = Math.min(fitW / p.width, fitH / p.height);
              const iw = Math.max(1, p.width * ratio), ih = Math.max(1, p.height * ratio);
              const ix = x + (w - iw) / 2;
              const iy = y + padY + labelH + 10 + (fitH - ih) / 2;
              doc.addImage(dataUrl, "JPEG", ix, iy, iw, ih);
              drew = true;
            }
          }
        } catch (_) { }
        if (!drew) {
          setFont("normal", F.meta, C.grayDark);
          doc.text("No image provided / failed to load", x + w / 2, y + cardH / 2, { align: "center" });
        }
        y = y + cardH + GRID_ROW_GAP;
        await pause(0);
      };

      const renderFirstPage = async (row) => {
        const joNum = (row?.["Job Order No"] ?? "").toString().trim() || "Unknown";

        // Check if we should show stars
        const priorityText = val("Priority", row)?.toString() || "";
        const shouldStars = priorityText.toLowerCase().includes("lot_repeated") ||
          priorityText.toLowerCase().includes("repeated_lot") ||
          priorityText.toLowerCase().includes("repeated") ||
          priorityText.toLowerCase().includes("repeat");

        PAGE = firstPageScaffold();

        // Adjust Y position based on stars
        let y = shouldStars ? 190 : 170;

        // Main heading
        setFont("bold", 26, C.primary);
        doc.text("JOB ORDER FOR PRODUCTION USE", PAGE.w / 2, 50, { align: "center" });

        // Add stars if lot is repeated
        if (shouldStars) {
          const starSize = 11;
          const starSpacing = 22;
          const totalWidth = 5 * starSpacing - starSpacing / 2;
          const startX = PAGE.w / 2 - totalWidth / 2;
          const starY = 72;

          for (let i = 0; i < 5; i++) {
            drawStar(doc, startX + (i * starSpacing), starY, starSize);
          }

          setFont("bold", 14, C.highlight);
          doc.text("LOT REPEATED", PAGE.w / 2, 95, { align: "center" });

          setFont("bold", 12, C.primary);
          doc.text(`Job Order #${joNum}`, PAGE.w / 2, 115, { align: "center" });

          y = 130; // Reset y for cards after stars
        } else {
          setFont("bold", 12, C.primary);
          doc.text(`Job Order #${joNum}`, PAGE.w / 2, 82, { align: "center" });
          y = 115;
        }

        // JO Badge
        doc.setFillColor(...C.white);
        doc.setDrawColor(...C.dark);
        doc.setLineWidth(1);
        doc.circle(M + 25, 48, 20, "FD");
        setFont("bold", 14, C.dark);
        doc.text("JO", M + 25, 55, { align: "center" });

        // Generated info
        const submittedBy = asText(row?.["Submitted By"] || "—");
        const genDate = new Date().toLocaleDateString("en-US", {
          year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
        });
        setFont("normal", F.meta - 1, C.grayDark);
        doc.text(`Generated: ${genDate}`, PAGE.w - M, 43, { align: "right" });
        doc.text(`Submitted by: ${submittedBy}`, PAGE.w - M, 58, { align: "right" });

        // Direct Stitching badge
        const dsEnabled = asBool(row?.["Direct Stitching"]);
        if (dsEnabled) {
          const padX = 10, hChip = 24, r = 10;
          setFont("bold", 10, C.white);
          const label = "DIRECT STITCHING";
          const wChip = doc.getTextWidth(label) + padX * 2 + 10;
          const xChip = M;
          const yChip = shouldStars ? 125 : 110;
          doc.setFillColor(...C.success);
          doc.roundedRect(xChip, yChip - hChip + 2, wChip, hChip, r, r, "F");
          doc.text(label, xChip + padX + 8, yChip - 6);
        }

        // Custom drawCard for first page with centered text
        const drawCardForPage = async ({ label, value, x, w }) => {
          const padX = 15, padY = 10;
          const labelH = F.label * 1.2;
          const maxWidth = w - padX * 2;
          const txt = value && String(value).trim() ? String(value) : "—";

          const isPriorityCard = label.toLowerCase() === "priority";
          const bodyFontSize = isPriorityCard ? F.body - 2 : F.body;
          const lineH = (bodyFontSize - 1) * 1.3;

          const lines = doc.splitTextToSize(txt, maxWidth);
          const contentH = Math.max(lineH, lines.length * lineH);
          const h = padY + labelH + 6 + Math.max(lineH, contentH) + padY;

          await ensurePageRoom(h);

          doc.setDrawColor(...C.border);
          doc.setLineWidth(1);
          doc.setFillColor(...C.white);
          doc.roundedRect(x, y, w, h, 8, 8, "FD");

          const priorityValue = isPriorityCard ? txt.toLowerCase() : "";
          const isRepeatedPriority = isPriorityCard && (
            priorityValue.includes("lot_repeated") ||
            priorityValue.includes("repeated_lot") ||
            priorityValue.includes("repeated") ||
            priorityValue.includes("repeat")
          );

          setFont("bold", F.label - 1, C.primary);
          doc.text(label.toUpperCase(), x + w / 2, y + padY + labelH / 2 - 2, { align: "center" });

          if (isRepeatedPriority) {
            const starSize = 7;
            const starSpacing = 12;
            const totalStarWidth = 5 * starSpacing - starSpacing / 2;
            const startX = x + w / 2 - totalStarWidth / 2;
            const starY = y + padY + labelH + 6;

            for (let i = 0; i < 5; i++) {
              drawStar(doc, startX + (i * starSpacing), starY, starSize);
            }

            setFont("bold", bodyFontSize, C.highlight);
            const textY = starY + starSize + 6;

            lines.forEach((line, i) => {
              doc.text(line, x + w / 2, textY + i * lineH, { align: "center" });
            });
          } else {
            setFont(isPriorityCard ? "bold" : "normal", bodyFontSize, C.dark);
            const textY = y + padY + labelH + 6 + (h - (padY + labelH + 6 + lines.length * lineH)) / 2;

            lines.forEach((line, i) => {
              doc.text(line, x + w / 2, textY + i * lineH, { align: "center" });
            });
          }

          const bottom = y + h;
          y = bottom;
          await pause(0);
          return bottom;
        };

        const drawGridRowForPage = async (items, { cols = items.length, rowGap = 12 } = {}) => {
          const totalW = contentW();
          const gapW = GRID_COL_GAP * (cols - 1);
          const cardW = (totalW - gapW) / cols;

          const padX = 15, padY = 10, labelH = F.label * 1.2;
          const heights = items.map(({ value, label }) => {
            const maxWidth = cardW - padX * 2;
            const txt = (value || "—").toString();

            const isPriorityCard = label?.toLowerCase() === "priority";
            const bodyFontSize = isPriorityCard ? F.body - 2 : F.body;
            const lineH = (bodyFontSize - 1) * 1.3;

            const lines = doc.splitTextToSize(txt, maxWidth);

            const priorityValue = isPriorityCard ? txt.toLowerCase() : "";
            const isRepeatedPriority = isPriorityCard && (
              priorityValue.includes("lot_repeated") ||
              priorityValue.includes("repeated_lot") ||
              priorityValue.includes("repeated") ||
              priorityValue.includes("repeat")
            );

            const extraHeight = isRepeatedPriority ? 18 : 0;

            return padY + labelH + 6 + Math.max(lineH, lines.length * lineH) + padY + extraHeight;
          });

          const rowH = Math.max(...heights);
          await ensurePageRoom(rowH + rowGap);

          const yTop = y;
          let maxBottom = yTop;

          for (let i = 0; i < items.length; i++) {
            const cardX = M + i * (cardW + GRID_COL_GAP);
            const oldY = y;
            y = yTop;
            const bottom = await drawCardForPage({
              ...items[i],
              x: cardX,
              w: cardW
            });
            maxBottom = Math.max(maxBottom, bottom);
            y = oldY;
          }

          y = maxBottom + rowGap;
        };

        const sectionHeaderForPage = async (text, opts = {}) => {
          await ensurePageRoom(40);

          const yMid = y + 6;

          setFont("bold", F.h3 - 2, C.primary);
          doc.text(text, PAGE.w / 2, yMid, { align: "center" });

          if (opts.rightBigText) {
            setFont("bold", 22, C.highlight);
            const padRight = 6;
            const yOffset = 12;
            doc.text(String(opts.rightBigText), PAGE.w - M - padRight, yMid - yOffset, { align: "right" });
          }

          doc.setDrawColor(...C.accent);
          doc.setLineWidth(1.2);
          doc.line(PAGE.w / 2 - 70, yMid + 10, PAGE.w / 2 + 70, yMid + 10);

          y += 26;
          await pause(0);
        };

        const fabricSupervisor = val("FABRIC_SUPERVISOR", row) || "";
        const orderDetailsTitle = fabricSupervisor && fabricSupervisor !== "—"
          ? `Order Details (${fabricSupervisor})`
          : "Order Details";
        await sectionHeaderForPage(orderDetailsTitle, { rightBigText: ` ${val("Lot Number", row)}` });

        await drawGridRowForPage([
          { label: "Job Order No", value: joNum },
          { label: "Date", value: vDate("Date", row) },
          { label: "Lot Number", value: val("Lot Number", row) },
          { label: "Party Name", value: val("Party Name", row) },
          { label: "Brand", value: val("Brand", row) },
        ], { cols: 5, rowGap: 12 });

        // ADDED: FABRIC SUPERVISOR and Order No.
        await drawGridRowForPage([
          { label: "FABRIC SUPERVISOR", value: val("FABRIC_SUPERVISOR", row) },
          { label: "Order No.", value: val("Order No.", row) },
        ], { cols: 2, rowGap: 12 });

        await drawGridRowForPage([
          { label: "Fabric", value: val("Fabric", row) },
          { label: "Garment Type", value: val("Garment Type", row) },
          { label: "Section", value: val("Section", row) },
          { label: "Quantity", value: val("Quantity", row) },
          { label: "Unit", value: val("Unit", row) },
        ], { cols: 5, rowGap: 12 });

        await drawGridRowForPage([
          { label: "Season", value: val("Season", row) },
          { label: "Style", value: val("Style", row) },
          { label: "Pattern", value: val("Pattern", row) },
          { label: "Size", value: val("Size", row) },
          { label: "Priority", value: val("Priority", row) },
        ], { cols: 5, rowGap: 12 });

        await drawGridRowForPage([
          { label: "Shade", value: val("Shade", row) }
        ], { cols: 1, rowGap: 12 });

        // Accessories Section
        await sectionHeaderForPage("Accessories");

        const collar = val("Collar", row) !== "—" ? val("Collar", row) : "—";
        const bone = val("Bone", row) !== "—" ? val("Bone", row) : "—";
        const tapeLace = val("Tape/Lace", row) !== "—" ? val("Tape/Lace", row) : "—";
        const bottomType = val("Bottom Type", row) !== "—" ? val("Bottom Type", row) : "—";
        const zip = val("Zip", row) !== "—" ? val("Zip", row) : "—";
        const fullBaju = val("FULL BAJU", row) !== "—" ? val("FULL BAJU", row) : "—";

        await drawGridRowForPage([
          { label: "Collar", value: collar },
          { label: "Bone", value: bone },
          { label: "Tape/Lace", value: tapeLace },
          { label: "Bottom Type", value: bottomType },
          { label: "Zip", value: zip },
          { label: "FULL BAJU", value: fullBaju },
        ], { cols: 6, rowGap: 12 });

        // Special Processes Section
        await sectionHeaderForPage("Special Processes");

        const stickerValue = row?.["Sticker"] ? String(row["Sticker"]).trim() : "—";

        await drawGridRowForPage([
          { label: "Embroidery", value: val("Emb", row) },
          { label: "Printing", value: val("Printing", row) },
          { label: "Direct Stitching", value: dsEnabled ? "Yes" : asText(row?.["Direct Stitching"]) },
          { label: "Component", value: val("Component", row) },
          { label: "Sticker", value: stickerValue },
        ], { cols: 5, rowGap: 12 });

        await drawGridRowForPage([
          { label: "Embroidery Details", value: val("Emb Details", row) },
          { label: "Printing Details", value: val("Printing Details", row) },
        ], { cols: 2, rowGap: 12 });

        // Remarks & Visual Reference Section
        await sectionHeaderForPage("Remarks & Visual Reference");

        const twoColW = (contentW() - GRID_COL_GAP) / 2;
        const imageHeight = 220;

        const startY = y;

        const remarksText = (row?.["Remarks"] ?? "").toString().trim() || "No remarks provided";
        const padX = 15, padY = 10, labelH = F.label * 1.2;
        const maxWidth = twoColW - padX * 2;
        const txt = remarksText;
        const lines = doc.splitTextToSize(txt, maxWidth);
        const lineH = (F.body - 1) * 1.3;
        const contentH = Math.max(lineH, lines.length * lineH);
        const remarksCardHeight = padY + labelH + 6 + Math.max(lineH, contentH) + padY;

        const finalHeight = Math.max(remarksCardHeight, imageHeight);

        await ensurePageRoom(finalHeight);

        // Left: Remarks
        doc.setDrawColor(...C.border);
        doc.setLineWidth(1);
        doc.setFillColor(...C.white);
        doc.roundedRect(M, startY, twoColW, finalHeight, 8, 8, "FD");

        setFont("bold", F.label - 1, C.primary);
        doc.text("REMARKS", M + twoColW / 2, startY + padY + labelH / 2 - 2, { align: "center" });

        const textTotalHeight = lines.length * lineH;
        const textStartY = startY + padY + labelH + 6 + (finalHeight - (padY + labelH + 6) - textTotalHeight) / 2;

        setFont("normal", F.body, C.dark);
        lines.forEach((line, i) => {
          doc.text(line, M + twoColW / 2, textStartY + i * lineH, { align: "center" });
        });

        // Right: Image
        const imageX = M + twoColW + GRID_COL_GAP;
        doc.setDrawColor(...C.border);
        doc.setLineWidth(1);
        doc.setFillColor(...C.white);
        doc.roundedRect(imageX, startY, twoColW, finalHeight, 8, 8, "FD");

        setFont("bold", F.label - 1, C.primary);
        doc.text("IMAGE", imageX + twoColW / 2, startY + padY + labelH / 2 - 2, { align: "center" });

        let drewImage = false;
        try {
          const cleanUrl = asText(row?.["Image URL"]) === "—" ? "" : row?.["Image URL"];
          if (cleanUrl) {
            const dataUrl = await withTimeout(
              loadImageAsBase64ForPdf(cleanUrl, { maxWidth: IMG_MAX, maxHeight: IMG_MAX }),
              IMG_TIMEOUT_MS
            );
            if (dataUrl) {
              const p = doc.getImageProperties(dataUrl);
              const fitW = twoColW - 40;
              const fitH = finalHeight - (padY + labelH + 6) - 20;
              const ratio = Math.min(fitW / p.width, fitH / p.height);
              const iw = Math.max(1, p.width * ratio);
              const ih = Math.max(1, p.height * ratio);
              const ix = imageX + (twoColW - iw) / 2;
              const iy = startY + padY + labelH + 8 + (fitH - ih) / 2;
              doc.addImage(dataUrl, "JPEG", ix, iy, iw, ih);
              drewImage = true;
            }
          }
        } catch (_) { }

        if (!drewImage) {
          setFont("normal", F.meta, C.grayDark);
          doc.text("No image provided / failed to load", imageX + twoColW / 2, startY + finalHeight / 2, { align: "center" });
        }

        y = startY + finalHeight + 8;

        await pause(0);
      };

      // ====== RENDER SECOND PAGE ======
      const renderSecondPage = async (row) => {
        const joNum = (row?.["Job Order No"] ?? "").toString().trim() || "Unknown";

        // Check if we should show stars
        const priorityText = val("Priority", row)?.toString() || "";
        const shouldStars = priorityText.toLowerCase().includes("lot_repeated") ||
          priorityText.toLowerCase().includes("repeated_lot") ||
          priorityText.toLowerCase().includes("repeated") ||
          priorityText.toLowerCase().includes("repeat");

        PAGE = innerPageScaffold();

        // Adjust Y position based on stars
        let startY = shouldStars ? 80 : 50;
        y = 100;

        setFont("bold", 24, C.primary);
        const lotNum = asText(row?.["Lot Number"]);
        doc.text(
          `JOB ORDER SUMMARY ${lotNum !== "—" ? `(${lotNum})` : ""}`,
          doc.internal.pageSize.getWidth() / 2,
          startY,
          { align: "center" }
        );

        // Add stars if lot is repeated
        if (shouldStars) {
          // Draw 5 gold stars below the title
          const starSize = 12;
          const starSpacing = 24;
          const totalWidth = 5 * starSpacing - starSpacing / 2;
          const startX = PAGE.w / 2 - totalWidth / 2;
          const starY = startY + 25;

          // Draw 5 stars
          for (let i = 0; i < 5; i++) {
            drawStar(doc, startX + (i * starSpacing), starY, starSize);
          }

          // Add "LOT REPEATED" text below stars
          setFont("bold", 16, C.highlight);
          doc.text("LOT REPEATED", PAGE.w / 2, starY + 30, { align: "center" });

          // Update y position for the rest of the content
          y = starY + 60;
        } else {
          y = startY + 35;
        }

        // ===== Boxed "Order Summary" (ONLY OUTER BORDER) =====
        {
          const short = (s, n) => { s = asText(s); return s === "—" || s.length <= n ? s : s.slice(0, n - 1) + "…"; };

          const pairs = [
            { label: "Job Order No", value: joNum },
            { label: "Date", value: vDate("Date", row) },
            { label: "Lot Number", value: val("Lot Number", row) },
            { label: "Party Name", value: short(val("Party Name", row), 28) },
            { label: "Fabric", value: short(val("Fabric", row), 40) },
            { label: "Brand", value: short(val("Brand", row), 40) },
            { label: "Garment Type", value: short(val("Garment Type", row), 40) },
            { label: "Section", value: short(val("Section", row), 40) },
            { label: "Season", value: short(val("Season", row), 40) },
            { label: "Shade", value: short(val("Shade", row), 40) },
            { label: "Quantity", value: val("Quantity", row) },
            { label: "Unit", value: val("Unit", row) },
            { label: "Style", value: short(val("Style", row), 40) },
            { label: "Priority", value: val("Priority", row) },
            { label: "Pattern", value: short(val("Pattern", row), 40) },
            { label: "Size", value: short(val("Size", row), 40) },
            { label: "Embroidery", value: short(val("Emb", row), 40) },
            { label: "Printing", value: short(val("Printing", row), 40) },
            { label: "Direct Stitching", value: asBool(row?.["Direct Stitching"]) ? "Yes" : asText(row?.["Direct Stitching"]) },
            { label: "Embroidery Details", value: short(val("Emb Details", row), 50) },
            { label: "Printing Details", value: short(val("Printing Details", row), 50) },
            { label: "Component", value: short(val("Component", row), 40) },
            { label: "Remarks", value: short(row?.["Remarks"] ?? "No remarks provided", 80) }
          ];

          const cols = 4;
          const rowHeight = 24;
          const rowGap = 10;
          const pad = 18;
          const titleH = 26;
          const titleGap = 10;

          const rows = Math.ceil(pairs.length / cols);
          const gridH = rows * (rowHeight + rowGap) - rowGap;
          const boxW = contentW();
          const boxH = pad + titleH + titleGap + gridH + pad;

          await ensurePageRoom(boxH);

          const boxX = M;
          const boxY = y;

          // Outer box only
          doc.setDrawColor(0, 0, 0);
          doc.setFillColor(...C.white);
          doc.setLineWidth(1);
          doc.roundedRect(boxX, boxY, boxW, boxH, 8, 8, "FD");

          // Title
          setFont("bold", F.h3, C.primary);
          doc.text("Order Summary", boxX + pad, boxY + pad + titleH - 6);

          // Content (NO inner borders)
          const innerX = boxX + pad;
          const innerYStart = boxY + pad + titleH + titleGap;
          const colW = (boxW - pad * 2 - GRID_COL_GAP * (cols - 1)) / cols;

          let drawY = innerYStart;
          for (let i = 0; i < pairs.length; i += cols) {
            const rowSlice = pairs.slice(i, i + cols);

            rowSlice.forEach((p, idx) => {
              const x = innerX + idx * (colW + GRID_COL_GAP);

              // Label: bold navy
              setFont("bold", F.small, C.primary);
              doc.text((p.label || "").toUpperCase(), x, drawY);

              // Value: bold black unless highlighted
              const isHL = new Set(["Lot Number", "Party Name", "Garment Type"]).has(String(p.label || "").trim());
              setFont("bold", F.small, isHL ? C.highlight : C.dark);

              const line = doc.splitTextToSize(asText(p.value), colW)[0] || "—";
              doc.text(line, x, drawY + 12);
            });

            drawY += rowHeight + rowGap;
          }

          // Advance after box
          y = boxY + boxH + GRID_ROW_GAP;
        }

        await sectionHeader("Full Remarks & Visual");
        const colGap = GRID_COL_GAP;
        const colW = (contentW() - colGap) / 2;
        const leftX = M;
        const rightX = M + colW + colGap;
        const yTop = y;

        const remarksTextFull = (row?.["Remarks"] ?? "").toString().trim() || "No remarks provided";
        await drawCard({ label: "Complete Remarks", value: remarksTextFull, x: leftX, w: colW });
        const bottomLeft = y;

        y = yTop;
        const estRightH = Math.max(220, bottomLeft - yTop);
        await tryDrawImage({ url: row?.["Image URL"], x: rightX, w: colW, h: estRightH });
        const bottomRight = yTop + estRightH;

        doc.setDrawColor(...C.border);
        doc.setLineWidth(1);
        doc.line(M + colW + colGap / 2, yTop + 6, M + colW + colGap / 2, Math.max(bottomLeft, bottomRight) - 6);

        y = Math.max(bottomLeft, bottomRight) + GRID_ROW_GAP;

        await sectionHeader("Cutting Schedule");
        const tableHeaders = [
          { label: "Table", key: "table", width: 1 },
          { label: "Shade", key: "shade", width: 2 },
          { label: "Quantity", key: "qty", width: 1 },
          { label: "Kharcha", key: "kharcha", width: 1 },
          { label: "Date of Cutting", key: "cut", width: 1.5 },
        ];

        // Parse shades (if any)
        const shadesArr = parseShades(val("Shade", row)).filter(s => String(s || "").trim() !== "");
        const minRows = 10;
        const rowCount = Math.max(minRows, shadesArr.length);

        const tableData = Array.from({ length: rowCount }, (_, i) => ({
          table: "",
          shade: shadesArr[i] != null ? String(shadesArr[i]) : "",
          qty: "",
          kharcha: "Yes / No",
          cut: "",
        }));

        await drawTable(tableHeaders, tableData, { rowH: 26, headerH: 32, fontScale: 0.95 });

        // footer page 2
        const w = doc.internal.pageSize.getWidth();
        const h = doc.internal.pageSize.getHeight();
        doc.setDrawColor(...C.accent);
        doc.setLineWidth(2);
        doc.line(M, h - FOOTER_H - 24, M + 120, h - FOOTER_H - 24);
        setFont("normal", F.meta, C.grayDark);
        doc.text(`Page 2 • ${joNum}`, w - M, h - FOOTER_H - 5, { align: "right" });
        setFont("normal", F.meta, C.grayDark);
        doc.text(`Checked by: Monu Master`, M, h - FOOTER_H - 5);
        doc.setDrawColor(...C.border);
        doc.setLineWidth(1);
        doc.line(M, h - FOOTER_H - 12, M + 160, h - FOOTER_H - 12);
      };

      // ====== RENDER MATERIAL PLANNING PAGE ======
      const renderMaterialPage = async (row) => {
        const joNum = (row?.["Job Order No"] ?? "").toString().trim() || "Unknown";

        // Check if we should show stars
        const priorityText = val("Priority", row)?.toString() || "";
        const shouldStars = priorityText.toLowerCase().includes("lot_repeated") ||
          priorityText.toLowerCase().includes("repeated_lot") ||
          priorityText.toLowerCase().includes("repeated") ||
          priorityText.toLowerCase().includes("repeat");

        PAGE = innerPageScaffold();

        // Adjust Y position based on stars
        let startY = shouldStars ? 95 : 75;
        y = startY;

        // Helper function for shortening text
        const shortenText = (text, maxLength) => {
          if (!text || text === "—") return "—";
          if (text.length <= maxLength) return text;
          return text.substring(0, maxLength - 3) + "...";
        };

        // ===== HEADER SECTION =====
        setFont("bold", 28, C.primary);
        doc.text("MATERIAL REQUISITION PLANNING", PAGE.w / 2, 55, { align: "center" });

        // Add stars if lot is repeated
        if (shouldStars) {
          // Draw 5 gold stars below the main title
          const starSize = 12;
          const starSpacing = 24;
          const totalWidth = 5 * starSpacing - starSpacing / 2;
          const startX = PAGE.w / 2 - totalWidth / 2;
          const starY = 75;

          // Draw 5 stars
          for (let i = 0; i < 5; i++) {
            drawStar(doc, startX + (i * starSpacing), starY, starSize);
          }

          // Add "LOT REPEATED" text below stars
          setFont("bold", 16, C.highlight);
          doc.text("LOT REPEATED", PAGE.w / 2, starY + 25, { align: "center" });

          // Update y position
          y = starY + 50;
        }

        // Thicker decorative line
        doc.setDrawColor(...C.accent);
        doc.setLineWidth(3);
        doc.line(PAGE.w / 2 - 120, 65, PAGE.w / 2 + 120, 65);

        // Job info - larger and better spaced
        y += 25;

        // Job info container
        doc.setFillColor(245, 245, 245);
        doc.roundedRect(M, y - 5, contentW(), 40, 8, 8, "F");
        doc.setDrawColor(...C.border);
        doc.setLineWidth(1);
        doc.roundedRect(M, y - 5, contentW(), 40, 8, 8, "S");

        setFont("bold", 14, C.primary);
        doc.text(`JOB ORDER: ${joNum}`, M + 25, y + 10);

        setFont("bold", 14, C.highlight);
        doc.text(`LOT NUMBER: ${val("Lot Number", row)}`, M + 180, y + 10);

        setFont("bold", 14, C.grayDark);
        doc.text(`PARTY: ${shortenText(val("Party Name", row), 22)}`, M + 350, y + 10);

        setFont("bold", 14, C.primary);
        doc.text(`DATE: ${vDate("Date", row)}`, PAGE.w - M - 25, y + 10, { align: "right" });

        y += 50;

        // ===== TWO COLUMN LAYOUT WITH BETTER SPACING =====
        const colGap = 25;
        const leftColW = (contentW() - colGap) * 0.55;
        const rightColW = (contentW() - colGap) * 0.45;

        // LEFT COLUMN: Material Specifications
        const leftX = M;
        const leftStartY = y;

        // Material Details Header - LARGER
        doc.setFillColor(240, 240, 240);
        doc.roundedRect(leftX, y, leftColW, 38, 8, 8, "F");
        doc.setDrawColor(...C.accent);
        doc.setLineWidth(2);
        doc.roundedRect(leftX, y, leftColW, 38, 8, 8, "S");

        setFont("bold", 18, C.primary);
        doc.text("MATERIAL SPECIFICATIONS", leftX + leftColW / 2, y + 24, { align: "center" });

        y += 48;

        // Material Details - BETTER SPACING AND LARGER FONTS
        const materialData = [
          // Basic Details
          { label: "FABRIC", value: val("Fabric", row) },
          { label: "BRAND", value: val("Brand", row) },
          { label: "GARMENT TYPE", value: val("Garment Type", row) },
          { label: "QUANTITY", value: `${val("Quantity", row)} ${val("Unit", row)}` },
          { label: "SIZE", value: val("Size", row) },
          { label: "STYLE", value: val("Style", row) },
          { label: "PATTERN", value: val("Pattern", row) },

          // Separator line
          { separator: true },

          // Components & Trims
          { label: "TAPE/LACE", value: val("Tape/Lace", row), highlight: true },
          { label: "BOTTOM TYPE", value: val("Bottom Type", row), highlight: true },
          { label: "ZIP", value: val("Zip", row), highlight: true },
          { label: "OTHER COMPONENTS", value: val("Component", row) },

          // Separator line
          { separator: true },

          // Planning Info
          { label: "SECTION", value: val("Section", row) },
          { label: "SEASON", value: val("Season", row) },
          { label: "PRIORITY", value: val("Priority", row), highlight: true },
          { label: "SUBMITTED BY", value: val("Submitted By", row) },
          { label: "REMARKS", value: shortenText(row?.["Remarks"] ?? "", 50) },
        ];

        const rowHeight = 23;
        const labelWidth = 130;

        for (let i = 0; i < materialData.length; i++) {
          const item = materialData[i];

          if (item.separator) {
            doc.setDrawColor(200, 200, 200);
            doc.setLineWidth(1);
            doc.line(leftX + 10, y + 8, leftX + leftColW - 10, y + 8);
            y += 15;
            continue;
          }

          await ensurePageRoom(rowHeight);

          // Label - LARGER FONT
          setFont("bold", 11, C.grayDark);
          doc.text(item.label, leftX + 15, y + 15);

          // Value - LARGER FONT
          const isHighlight = item.highlight;
          setFont("bold", 12, isHighlight ? C.highlight : C.dark);

          const valueText = item.value || "—";
          const maxWidth = leftColW - labelWidth - 25;

          // Check if text needs to be split
          const lines = doc.splitTextToSize(valueText, maxWidth);
          if (lines.length > 1) {
            for (let idx = 0; idx < lines.length; idx++) {
              doc.text(lines[idx], leftX + labelWidth + 15, y + 15 + (idx * 11));
            }
            y += (lines.length * 11) + 10;
          } else {
            doc.text(valueText, leftX + labelWidth + 15, y + 15);
            y += rowHeight;
          }
        }

        const leftColumnBottom = y;

        // RIGHT COLUMN: Image & Planning Status
        const rightX = M + leftColW + colGap;
        const rightStartY = leftStartY;
        let rightY = rightStartY;

        // Image Section Header - LARGER
        doc.setFillColor(240, 240, 240);
        doc.roundedRect(rightX, rightY, rightColW, 38, 8, 8, "F");
        doc.setDrawColor(...C.accent);
        doc.setLineWidth(2);
        doc.roundedRect(rightX, rightY, rightColW, 38, 8, 8, "S");

        setFont("bold", 18, C.primary);
        doc.text("VISUAL REFERENCE", rightX + rightColW / 2, rightY + 24, { align: "center" });

        rightY += 48;

        // Larger image container
        await ensurePageRoom(200);
        doc.setFillColor(250, 250, 250);
        doc.roundedRect(rightX, rightY, rightColW, 190, 10, 10, "F");
        doc.setDrawColor(...C.border);
        doc.setLineWidth(1.5);
        doc.roundedRect(rightX, rightY, rightColW, 190, 10, 10, "S");

        // Try to draw image
        const hasImage = row?.["Image URL"] && String(row?.["Image URL"]).trim() !== "";
        if (hasImage) {
          try {
            const dataUrl = await withTimeout(
              loadImageAsBase64ForPdf(row["Image URL"], { maxWidth: 350, maxHeight: 150 }),
              IMG_TIMEOUT_MS
            );
            if (dataUrl) {
              const p = doc.getImageProperties(dataUrl);
              const fitW = rightColW - 50;
              const fitH = 150;
              const ratio = Math.min(fitW / p.width, fitH / p.height);
              const iw = Math.max(1, p.width * ratio);
              const ih = Math.max(1, p.height * ratio);
              const ix = rightX + (rightColW - iw) / 2;
              const iy = rightY + 20;
              doc.addImage(dataUrl, "JPEG", ix, iy, iw, ih);
            } else {
              setFont("normal", 13, C.grayDark);
              doc.text("No image available", rightX + rightColW / 2, rightY + 100, { align: "center" });
            }
          } catch {
            setFont("normal", 13, C.grayDark);
            doc.text("Image load failed", rightX + rightColW / 2, rightY + 100, { align: "center" });
          }
        } else {
          setFont("normal", 13, C.grayDark);
          doc.text("No image provided", rightX + rightColW / 2, rightY + 100, { align: "center" });
        }

        rightY += 205;

        // Planning Status Section - MUCH LARGER
        doc.setFillColor(240, 240, 240);
        doc.roundedRect(rightX, rightY, rightColW, 38, 8, 8, "F");
        doc.setDrawColor(...C.accent);
        doc.setLineWidth(2);
        doc.roundedRect(rightX, rightY, rightColW, 38, 8, 8, "S");

        setFont("bold", 18, C.primary);
        doc.text("PLANNING STATUS", rightX + rightColW / 2, rightY + 24, { align: "center" });

        rightY += 48;

        // Planning checklist - MUCH LARGER FONT AND SPACING
        const planningItems = [
          { label: "Material Ordered" },
          { label: "Fabric Received" },
          { label: "Zip Received" },
          { label: "Dori Received" },
          { label: "Label Received" },
          { label: "Tag Received" },
          { label: "Washcare Received" },
        ];

        for (let idx = 0; idx < planningItems.length; idx++) {
          const item = planningItems[idx];

          // Larger checkbox
          doc.setDrawColor(...C.border);
          doc.setLineWidth(1.2);
          doc.rect(rightX + 20, rightY - 5, 14, 14);

          // Label - MUCH LARGER FONT
          setFont("normal", 13, C.grayDark);
          doc.text(item.label, rightX + 45, rightY + 3);

          // Date field - LARGER FONT
          setFont("normal", 12, C.dark);
          doc.text("__ / __ / ____", rightX + rightColW - 25, rightY + 3, { align: "right" });

          rightY += 22;
        }

        const rightColumnBottom = rightY;

        // Set y to the maximum of both columns
        y = Math.max(leftColumnBottom, rightColumnBottom);

        // Add spacing after columns
        y += 30;

        // ===== MATERIAL REQUIREMENTS TABLE - LARGER =====
        await ensurePageRoom(50);

        // Table header - LARGER
        doc.setFillColor(240, 240, 240);
        doc.roundedRect(M, y, contentW(), 42, 8, 8, "F");
        doc.setDrawColor(...C.accent);
        doc.setLineWidth(2);
        doc.roundedRect(M, y, contentW(), 42, 8, 8, "S");

        setFont("bold", 18, C.primary);
        doc.text("MATERIAL REQUIREMENTS", M + contentW() / 2, y + 26, { align: "center" });

        y += 52;

        // Material Requirements Table with LARGER FONTS
        const requirementsHeaders = [
          { label: "MATERIAL ITEM", key: "item", width: 2 },
          { label: "DESCRIPTION", key: "description", width: 2 },
          { label: "ORDERED QTY", key: "ordered", width: 1 },
          { label: "RECEIVED QTY", key: "received", width: 1 },
          { label: "STATUS", key: "status", width: 1.5 },
        ];

        const requirementsData = [
          {
            item: "MAIN FABRIC",
            description: val("Fabric", row),
            ordered: "",
            received: "",
            status: ""
          },
          {
            item: "ZIPPERS",
            description: val("Zip", row) || "As per design",
            ordered: "",
            received: "",
            status: ""
          },
          {
            item: "TAPE/LACE",
            description: val("Tape/Lace", row) || "As required",
            ordered: "",
            received: "",
            status: ""
          },
          {
            item: "BOTTOM MATERIAL",
            description: val("Bottom Type", row) || "As per style",
            ordered: "",
            received: "",
            status: ""
          },
          {
            item: "THREAD",
            description: "Matching thread",
            ordered: "",
            received: "",
            status: ""
          },
          {
            item: "LABELS",
            description: "Brand Labels",
            ordered: "",
            received: "",
            status: ""
          },
          {
            item: "TAGS",
            description: "Price/Style Tags",
            ordered: "",
            received: "",
            status: ""
          },
          {
            item: "PACKAGING",
            description: "Polybags/Cartons",
            ordered: "",
            received: "",
            status: ""
          },
          {
            item: "OTHER COMPONENTS",
            description: val("Component", row) || "Various trims",
            ordered: "",
            received: "",
            status: ""
          },
        ];

        await drawTable(requirementsHeaders, requirementsData, {
          rowH: 28,
          headerH: 34,
          fontScale: 0.9
        });

        // ===== SIGNATURE SECTION - LARGER =====
        await ensurePageRoom(70);
        y += 25;

        // Signature container
        doc.setFillColor(245, 245, 245);
        doc.roundedRect(M, y, contentW(), 70, 10, 10, "F");
        doc.setDrawColor(...C.border);
        doc.setLineWidth(1.5);
        doc.roundedRect(M, y, contentW(), 70, 10, 10, "S");

        // Preparation signature - LARGER
        setFont("bold", 13, C.primary);
        doc.text("PREPARED BY MATERIAL PLANNING:", M + 25, y + 22);

        setFont("normal", 12, C.grayDark);
        doc.text("Signature: _______________________", M + 280, y + 22);
        doc.text("Date: ______ / ______ / ______", M + 500, y + 22);

        // Approval signature - LARGER
        setFont("bold", 13, C.primary);
        doc.text("APPROVED BY:", M + 25, y + 48);

        setFont("normal", 12, C.grayDark);
        doc.text("Signature: _______________________", M + 280, y + 48);
        doc.text("Date: ______ / ______ / ______", M + 500, y + 48);

        // ===== FOOTER =====
        const w = doc.internal.pageSize.getWidth();
        const h = doc.internal.pageSize.getHeight();
        doc.setDrawColor(...C.accent);
        doc.setLineWidth(2);
        doc.line(M, h - FOOTER_H - 24, M + 120, h - FOOTER_H - 24);
        setFont("normal", F.meta, C.grayDark);
        doc.text(`Material Planning • ${joNum}`, w - M, h - FOOTER_H - 5, { align: "right" });
        setFont("normal", F.meta, C.grayDark);
        doc.text(`For Planning Department`, M, h - FOOTER_H - 5);
      };

      // ====== LOOP VISIBLE ROWS ======
      const toExport = sorted.filter(r =>
        inRange(r["Job Order No"], joStart, joEnd) &&
        inRange(r["Lot Number"], lotStart, lotEnd)
      );

      let wroteAny = false;
      let skipped = 0;

      for (let i = 0; i < toExport.length; i++) {
        const row = toExport[i];
        const hasLot = Boolean((row["Lot Number"] ?? "").toString().trim());
        if (!hasLot) { skipped++; continue; }

        if (wroteAny) doc.addPage(); // new page per order

        if (which === "material") {
          await renderMaterialPage(row);
        } else if (which === "first") {
          await renderFirstPage(row);
        } else {
          await renderSecondPage(row);
        }

        wroteAny = true;

        if (i % 3 === 0) await pause(0);
      }

      if (!wroteAny) {
        alert("No eligible rows to export (all filtered rows are missing Lot Number).");
        return;
      }

      const safe = (s) => String(s || "").replace(/[\\/:*?"<>|]+/g, "_").slice(0, 80);
      const ts = new Date().toISOString().slice(0, 10);
      const fname = `JobOrders_${which === "first" ? "FirstPages" : which === "second" ? "SecondPages" : "MaterialPlanning"}_${ts}.pdf`;

      try {
        await doc.save(safe(fname), { returnPromise: true });
      } catch {
        doc.save(safe(fname));
      }

      if (skipped > 0) console.info(`Skipped ${skipped} row(s) without Lot Number`);
    } catch (e) {
      console.error(e);
      alert(`Could not create batch PDF: ${e.message}`);
    } finally {
      setPdfBatchBusy(null);
    }
  };

  /* =================== UI (unchanged) =================== */
  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700;800&display=swap');
        .jox-theme {
          --jox-bg:#f8fafc;
          --jox-bg-soft:#f8fafc;
          --jox-card:#ffffff;
          --jox-border:#cbd5e1;
          --jox-text:#0f172a;
          --jox-text-sub:#64748b;
          --jox-brand:#2563eb;
          --jox-brand-700:#1d4ed8;
          --jox-ghost:#ffffff;
          --jox-shadow:0 10px 20px -3px rgba(37, 99, 235, 0.07), 0 4px 6px -4px rgba(15, 23, 42, 0.04);
          --jox-radius:20px;
          --jox-focus:0 0 0 4px rgba(37, 99, 235, 0.15);
          --jox-table-stripe:#f8fafc;
          --jox-table-hover:#eff6ff;
          --jox-danger-bg:#fef2f2;
          --jox-danger-border:#fecaca;
          --jox-danger-text:#dc2626;
          --jox-muted:#94a3b8;
          --jox-badge-bg:#eff6ff;
          --jox-badge-text:#1e40af;
        }
        @keyframes jox-fade { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:translateY(0)} }
        @keyframes jox-shimmer { 0%{background-position:-468px 0} 100%{background-position:468px 0} }
        .jox{max-width:2400px;margin:0 auto;padding:0.4rem 0.75rem;color:var(--jox-text);
             background: radial-gradient(circle at 15% 15%, rgba(219, 234, 254, 0.8) 0%, transparent 40%), radial-gradient(circle at 85% 85%, rgba(224, 242, 254, 0.7) 0%, transparent 45%), #f8fafc;
             min-height:100vh; font-family:'Plus Jakarta Sans',Inter,system-ui,-apple-system,sans-serif;}
        @media (min-width:768px){.jox{padding:1rem}}

        /* HERO HEADER - ROYAL BLUE GRADIENT */
        .jox-header{display:grid;gap:0.75rem;grid-template-columns:1fr;
          background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 50%, #2563eb 100%) !important;
          border:1px solid rgba(255, 255, 255, 0.15) !important;
          border-radius:14px !important;padding:0.85rem 1.2rem !important;
          box-shadow:0 15px 20px -5px rgba(37, 99, 235, 0.15) !important;
          animation:jox-fade .25s ease-out; color:#ffffff !important; position:relative; overflow:hidden;}
        @media (min-width:960px){.jox-header{grid-template-columns:1fr auto;align-items:center}}
        .jox-header__left{display:flex;align-items:center;gap:1rem}
        .jox-header__right{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap}
        .jox-brand{display:flex;align-items:center;gap:.75rem}
        .jox-brand__logo{width:44px;height:44px;border-radius:12px;display:grid;place-items:center;
          background:rgba(255, 255, 255, 0.15) !important; border:1px solid rgba(255, 255, 255, 0.25) !important;
          color:#fff;font-size:22px;box-shadow:0 4px 12px rgba(0,0,0,0.1); backdrop-filter:blur(4px);}
        @media (min-width:768px){.jox-brand__logo{width:48px;height:48px;font-size:24px}}
        .jox-brand__meta{display:grid}
        .jox-brand__title{display:flex;align-items:center;gap:.5rem;margin:0;font-size:1.3rem;font-weight:800;
          background: linear-gradient(135deg, #ffffff 0%, #bfdbfe 100%);
          -webkit-background-clip: text; -webkit-text-fill-color: transparent;}
        .jox-brand__sub{display:flex;align-items:center;gap:.3rem;color:#bfdbfe;font-size:.85rem;margin-top:.1rem;font-weight:600}
        .jox-badge{display:inline-flex;align-items:center;gap:.25rem;background:rgba(255, 255, 255, 0.18) !important;color:#ffffff !important;
          border:1px solid rgba(255, 255, 255, 0.3) !important; border-radius:999px;padding:.15rem .5rem;font-size:.74rem;font-weight:800}
        .jox-btn{display:inline-flex;align-items:center;gap:.4rem;background:linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%) !important;
          color:#fff !important;border:0;border-radius:10px;
          padding:.55rem 0.95rem;font-weight:700;font-size:.84rem;cursor:pointer;box-shadow:0 4px 12px rgba(37, 99, 235, 0.2);
          transition:transform .15s ease,background .15s ease,box-shadow .15s ease}
        .jox-btn:hover{background:linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%) !important;transform:translateY(-1px);box-shadow:0 6px 16px rgba(37, 99, 235, 0.3);}
        .jox-btn:active{transform:translateY(0)}
        .jox-btn:disabled{background:#e2e8f0 !important;color:#94a3b8 !important;cursor:not-allowed;transform:none;box-shadow:none !important;}
        .jox-btn--light{background:#ffffff !important;color:#2563eb !important;border:1px solid #cbd5e1 !important;box-shadow:0 1px 3px rgba(0,0,0,0.05)!important;}
        .jox-btn--light:hover{background:#eff6ff !important;color:#1d4ed8 !important;border-color:#3b82f6 !important;}
        .jox-btn--ghost{background:#ffffff !important;color:#334155 !important;border:1px solid #cbd5e1 !important;box-shadow:0 1px 3px rgba(0,0,0,0.05) !important;}
        .jox-btn--ghost:hover{background:#f1f5f9 !important;color:#0f172a !important;border-color:#94a3b8 !important;}
        .jox-header .jox-btn--ghost{background:rgba(255, 255, 255, 0.15) !important;color:#ffffff !important;border:1px solid rgba(255, 255, 255, 0.25) !important;box-shadow:none !important;}
        .jox-header .jox-btn--ghost:hover{background:rgba(255, 255, 255, 0.3) !important;color:#ffffff !important;}
        .jox-ico{width:1.1em;display:inline-block;text-align:center}
        .jox-panel{background:#ffffff !important;border:1px solid #cbd5e1 !important;border-radius:14px !important;padding:0.75rem 1rem !important;margin-top:0.75rem !important;
          box-shadow:0 6px 18px -4px rgba(37, 99, 235, 0.06) !important;animation:jox-fade .25s ease-out}
        .jox-panel__head{display:flex;align-items:center;justify-content:space-between;margin-bottom:0.6rem}
        .jox-panel__title{margin:0;display:flex;align-items:center;gap:.4rem;font-size:1.05rem;font-weight:800;color:#0f172a}
        .jox-input,.jox-select{width:100%;padding:.45rem .75rem;border:1px solid #cbd5e1 !important;border-radius:8px !important;background:#fff !important;font-size:.85rem;font-weight:600;color:#0f172a;
          transition:box-shadow .15s ease,border-color .15s ease,background .15s ease}
        .jox-input:focus,.jox-select:focus{outline:none;border-color:#2563eb !important;box-shadow:0 0 0 3px rgba(37, 99, 235, 0.15) !important}
        .jox-input--search{box-shadow:inset 0 1px 2px rgba(0,0,0,0.04)}
        .jox-filters{display:grid;gap:0.6rem;grid-template-columns:1fr}
        @media (min-width:768px){.jox-filters{grid-template-columns:repeat(2,1fr)}}
        @media (min-width:1024px){.jox-filters{grid-template-columns:1.5fr repeat(3,1fr)}}
        @media (min-width:1280px){.jox-filters{grid-template-columns:1.5fr repeat(6,1fr)}}
        .jox-alert{display:flex;align-items:center;gap:.5rem;padding:0.6rem 0.9rem;border-radius:10px;border:1px solid;animation:jox-fade .2s ease-out;font-weight:600;font-size:0.85rem}
        .jox-alert--error{background:#fef2f2 !important;color:#dc2626 !important;border-color:#fecaca !important}
        .jox-skel{padding:2rem;text-align:center;border-radius:10px;color:#64748b;font-weight:700;
          background:linear-gradient(to right,#f1f5f9 8%,#e2e8f0 18%,#f1f5f9 33%);background-size:800px 104px;animation:jox-shimmer 1.5s infinite linear}
        @keyframes jox-spin { to { transform: rotate(360deg); } }
        .jox-btn-spinner {
          display: inline-block;
          width: 14px;
          height: 14px;
          border: 2px solid rgba(37, 99, 235, 0.25);
          border-top-color: #2563eb;
          border-radius: 50%;
          animation: jox-spin 0.75s linear infinite;
          vertical-align: middle;
        }
        .jox-loader-wrap {
          display: flex;
          flex-direction: column;
          gap: 14px;
          margin-top: 4px;
        }
        .jox-loader-card {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 16px;
          padding: 28px 24px;
          border-radius: 14px;
          background: linear-gradient(135deg, #ffffff 0%, #f8fafc 100%) !important;
          border: 1px solid #dbe4f0 !important;
          box-shadow: 0 8px 24px -6px rgba(15, 23, 42, 0.08);
        }
        .jox-spinner {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          border: 3.5px solid #e2e8f0;
          border-top-color: #2563eb;
          border-right-color: #4f46e5;
          animation: jox-spin 0.8s linear infinite;
          flex-shrink: 0;
        }
        .jox-loader-title {
          font-size: 1rem;
          font-weight: 800;
          color: #0f172a !important;
        }
        .jox-loader-sub {
          font-size: 0.82rem;
          font-weight: 500;
          color: #64748b !important;
          margin-top: 2px;
        }
        .jox-skel-table {
          background: #ffffff !important;
          border: 1px solid #e2e8f0 !important;
          border-radius: 12px;
          overflow: hidden;
          box-shadow: 0 4px 14px rgba(15, 23, 42, 0.04);
        }
        .jox-skel-row {
          display: grid;
          grid-template-columns: 0.7fr 0.8fr 0.8fr 1.3fr 1fr 1fr 1.4fr 0.9fr;
          gap: 12px;
          padding: 14px 16px;
          border-bottom: 1px solid #f1f5f9;
          align-items: center;
        }
        .jox-skel-row:last-child { border-bottom: none; }
        .jox-skel-bar {
          height: 12px;
          border-radius: 6px;
          background: linear-gradient(90deg, #f1f5f9 20%, #e2e8f0 50%, #f1f5f9 80%);
          background-size: 400px 100%;
          animation: jox-shimmer 1.35s infinite linear;
        }
        .jox-sync-banner {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 9px 14px;
          border-radius: 10px;
          background: linear-gradient(135deg, #eff6ff 0%, #eef2ff 100%) !important;
          border: 1px solid #bfdbfe !important;
          color: #1e40af !important;
          font-size: 0.84rem;
          font-weight: 700;
          margin-bottom: 10px;
        }
        .jox-tablewrap.is-syncing {
          opacity: 0.65;
          transition: opacity 0.2s ease;
          pointer-events: none;
        }
        .jox-th--expander{width:36px;text-align:center}
        .jox-td--expander{text-align:center}
        .jox-expander{background:#eff6ff !important;border:1px solid #bfdbfe !important;color:#2563eb !important;border-radius:8px;padding:.2rem .45rem;cursor:pointer;font-weight:800;font-size:0.75rem;transition:all .15s ease}
        .jox-expander:hover{background:#dbeafe !important}
        .jox-tr--details td{background:#f8fafc !important}
        .jox-td--details{padding:0.75rem !important}
        .jox-prio{
          display:inline-flex; align-items:center; gap:.25rem;
          padding:.2rem .55rem; border-radius:999px; font-size:.72rem; font-weight:800;
          border:1px solid transparent; letter-spacing:.02em; text-transform:uppercase;
        }
        .jox-prio--urgent{ background:#fef2f2 !important; color:#991b1b !important; border-color:#ef4444 !important; box-shadow: 0 0 0 2px rgba(239,68,68,0.15); }
        .jox-prio--high{ background:#fef2f2 !important; color:#dc2626 !important; border-color:#fecaca !important; }
        .jox-prio--med { background:#eff6ff !important; color:#2563eb !important; border-color:#bfdbfe !important; }
        .jox-prio--low { background:#ecfdf5 !important; color:#059669 !important; border-color:#a7f3d0 !important; }

        .jox-detail{display:grid;grid-template-columns:repeat(2,minmax(200px,1fr));gap:8px 14px}
        @media (min-width:1280px){.jox-detail{grid-template-columns:repeat(3,minmax(200px,1fr))}}
        @media (min-width:1680px){.jox-detail{grid-template-columns:repeat(4,minmax(200px,1fr))}}
        .jox-detail__item{background:#fff !important;border:1px solid #cbd5e1 !important;border-radius:10px !important;padding:.5rem .75rem !important;box-shadow:0 1px 2px rgba(0,0,0,0.03)}
        .jox-detail__label{font-size:.72rem;color:#64748b;text-transform:uppercase;letter-spacing:.05em;margin-bottom:.2rem;font-weight:800}
        .jox-detail__value{color:#0f172a;font-weight:600;word-break:break-word;font-size:.85rem}
        .jox-btn--sm{padding:.35rem .65rem;font-size:.8rem;border-radius:8px}
        .jox-tablewrap{overflow-x:auto;border:1px solid #94a3b8 !important;border-radius:14px !important;background:#ffffff !important;
          box-shadow:0 8px 20px -4px rgba(37, 99, 235, 0.06) !important;margin-top:0.75rem;animation:jox-fade .25s ease-out}
        .jox-table{width:100%;min-width:1500px;border-collapse:collapse;font-size:.85rem;border:1px solid #cbd5e1 !important}
        .jox-thead{position:sticky;top:0;z-index:5}
        .jox-th{text-align:left;padding:0.55rem 0.75rem;background:linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%) !important;color:#ffffff !important;border:1px solid #334155 !important;white-space:nowrap;user-select:none;cursor:pointer;position:relative;font-size:11px;font-weight:800;letter-spacing:0.05em;text-transform:uppercase}
        .jox-th:hover{background:linear-gradient(135deg, #1e293b 0%, #1e40af 100%) !important}
        .jox-th--active{background:linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%) !important;color:#ffffff !important;}
        .jox-th__label{margin-right:.3rem;font-weight:800}
        .jox-th__sort{opacity:.9;font-size:.8rem}
        .jox-th--actions{width:150px;text-align:center}
        .jox-tr:nth-child(even){background:#f8fafc}
        .jox-tr:hover{background:#eff6ff !important;transition:background .15s ease}
        table.jox-table tbody tr.jox-tr--white td{background:#ffffff !important}
        table.jox-table tbody tr.jox-tr--white:hover td{background:#f8fafc !important}
        table.jox-table tbody tr.jox-tr--super-urgent td{background:#fee2e2 !important;color:#7f1d1d !important;font-weight:700 !important;border-top:1.5px solid #ef4444 !important;border-bottom:1.5px solid #ef4444 !important}
        table.jox-table tbody tr.jox-tr--super-urgent:hover td{background:#fecaca !important}
        table.jox-table tbody tr.jox-tr--super-urgent td:first-child{border-left:6px solid #dc2626 !important}
        table.jox-table tbody tr.jox-tr--high td{background:#fef3c7 !important;color:#78350f !important;font-weight:600 !important;border-top:1.5px solid #f59e0b !important;border-bottom:1.5px solid #f59e0b !important}
        table.jox-table tbody tr.jox-tr--high:hover td{background:#fde68a !important}
        table.jox-table tbody tr.jox-tr--high td:first-child{border-left:5px solid #d97706 !important}
        table.jox-table tbody tr.jox-tr--repeated td{background:#f3e8ff !important;color:#581c87 !important;font-weight:600 !important;border-top:1.5px solid #a855f7 !important;border-bottom:1.5px solid #a855f7 !important}
        table.jox-table tbody tr.jox-tr--repeated:hover td{background:#e9d5ff !important}
        table.jox-table tbody tr.jox-tr--repeated td:first-child{border-left:5px solid #7c3aed !important}
        .jox-prio-pill{display:inline-flex;align-items:center;gap:4px;margin-left:6px;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;vertical-align:middle;white-space:nowrap}
        .jox-prio-pill--super{background:#dc2626 !important;color:#fff !important;box-shadow:0 1px 4px rgba(220,38,38,.35)}
        .jox-prio-pill--high{background:#d97706 !important;color:#fff !important}
        .jox-prio-pill--repeated{background:#7c3aed !important;color:#fff !important}
        .jox-td{padding:0.45rem 0.75rem;border:1px solid #cbd5e1 !important;color:#0f172a;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500;font-size:.85rem}
        .jox-td:hover{background:rgba(37, 99, 235, 0.04)}
        .jox-td.is-num{text-align:right;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-weight:700}
        .jox-td--actions{text-align:center}
        .jox-kpis {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 0.6rem;
          margin-top: 0.75rem;
        }
        @media (min-width: 768px) {
          .jox-kpis {
            grid-template-columns: repeat(4, 1fr);
          }
        }
        .jox-kpi-card {
          background: #ffffff !important;
          border: 1px solid #cbd5e1 !important;
          border-radius: 12px !important;
          padding: 0.6rem 0.85rem !important;
          display: flex;
          align-items: center;
          gap: 0.75rem;
          box-shadow: 0 4px 12px rgba(15, 23, 42, 0.03) !important;
          transition: transform 0.15s ease, box-shadow 0.15s ease;
        }
        .jox-kpi-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 16px rgba(37, 99, 235, 0.08) !important;
        }
        .jox-kpi-icon {
          width: 38px;
          height: 38px;
          border-radius: 10px;
          display: grid;
          place-items: center;
          font-size: 17px;
          flex-shrink: 0;
        }
        .jox-kpi-val {
          font-size: 1.15rem;
          font-weight: 800;
          color: #0f172a;
          line-height: 1.2;
        }
        .jox-kpi-lbl {
          font-size: 0.72rem;
          font-weight: 700;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }

        .jox-job-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.2rem;
          background: #0f172a !important;
          color: #60a5fa !important;
          padding: 0.15rem 0.5rem;
          border-radius: 6px;
          font-weight: 800;
          font-size: 0.78rem;
          letter-spacing: 0.03em;
        }
        .jox-lot-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.2rem;
          background: #eff6ff !important;
          color: #1d4ed8 !important;
          border: 1px solid #bfdbfe !important;
          padding: 0.15rem 0.5rem;
          border-radius: 6px;
          font-weight: 800;
          font-size: 0.78rem;
        }

        .jox-status-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          padding: 0.3rem 0.7rem;
          border-radius: 8px;
          font-size: 0.78rem;
          font-weight: 700;
        }
        .jox-status-badge--success {
          background: #dcfce7 !important;
          color: #15803d !important;
          border: 1px solid #bbf7d0 !important;
        }

        .jox-adv-panel {
          margin-top: 0.6rem;
          padding-top: 0.6rem;
          border-top: 1px dashed #cbd5e1;
          display: grid;
          gap: 0.6rem;
          grid-template-columns: 1fr;
          animation: jox-fade 0.2s ease-out;
        }
        @media (min-width: 768px) { .jox-adv-panel { grid-template-columns: repeat(2, 1fr); } }
        @media (min-width: 1024px) { .jox-adv-panel { grid-template-columns: repeat(4, 1fr); } }
        @media (min-width: 1280px) { .jox-adv-panel { grid-template-columns: repeat(6, 1fr); } }

        .jox-pager {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 0.75rem;
          flex-wrap: wrap;
          margin-top: 0.75rem;
          padding: 0.6rem 1rem !important;
          background: #ffffff !important;
          border: 1px solid #cbd5e1 !important;
          border-radius: 14px !important;
          box-shadow: 0 4px 14px rgba(15, 23, 42, 0.04) !important;
          color: #475569;
          font-size: 0.85rem;
          font-weight: 600;
        }
        .jox-pager__info {
          display: flex;
          align-items: center;
          gap: 0.4rem;
          font-weight: 700;
          color: #0f172a;
        }
        .jox-pager__page {
          padding: 0.35rem 0.75rem;
          border-radius: 8px;
          background: #eff6ff !important;
          border: 1px solid #bfdbfe !important;
          font-weight: 800;
          color: #1d4ed8 !important;
          font-size: 0.82rem;
        }
      `}</style>

      <div className="jox jox-theme">
        {/* ===== Header ===== */}
        <header className="jox-header">
          <div className="jox-header__left">
            <button className="jox-btn jox-btn--ghost" onClick={() => navigate(-1)} title="Go back">
              <span className="jox-ico">←</span><span>Back</span>
            </button>

            <div className="jox-brand">
              <div className="jox-brand__logo" aria-hidden>{ambulanceOnly ? "🚑" : "📋"}</div>
              <div className="jox-brand__meta">
                <h1 className="jox-brand__title">
                  {ambulanceOnly ? "Ambulance Lot" : "Job Orders"}{" "}
                  <span className="jox-badge">
                    {ambulanceOnly ? `${filtered.length} super urgent` : `${rows.length} records`}
                  </span>
                </h1>
                <div className="jox-brand__sub">
                  <span className="jox-ico">{ambulanceOnly ? "⚡" : "🔗"}</span>{" "}
                  {ambulanceOnly ? "Super Urgent Priority Lots Only" : "All JobOrder Data"}
                </div>
              </div>
            </div>
          </div>

          <div className="jox-header__right">
            {ambulanceOnly && (
              <button
                className="jox-btn"
                style={{ background: "#f59e0b", color: "#0f172a", border: "none", fontWeight: 800 }}
                onClick={() => navigate("/mid-process-urgent")}
                title="Upgrade a running lot mid-process (Type 2)"
              >
                <span className="jox-ico">⚡</span><span>Mid-Process Urgent</span>
              </button>
            )}


            <select
              className="jox-select"
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
              title="Rows per page"
            >
              {[10, 20, 50, 100].map(n => <option key={n} value={n}>{n}/page</option>)}
            </select>

            <button className="jox-btn" onClick={exportCsv} title="Export current view to CSV">
              <span className="jox-ico">📤</span><span>Export CSV</span>
            </button>

            <button
              className="jox-btn jox-btn--light"
              onClick={() => fetchGeneratedLots()}
              disabled={loadingGeneratedLots}
              title="Refresh generated lots status"
            >
              <span className="jox-ico">
                {loadingGeneratedLots ? <span className="jox-btn-spinner" /> : "🔄"}
              </span>
              <span>{loadingGeneratedLots ? "Checking…" : "Check Generated"}</span>
            </button>

            <button
              className="jox-btn"
              onClick={() => exportBatchPages("first")}
              disabled={loading || refreshing || pdfBatchBusy || rows.length === 0}
              title="Download a single PDF containing page 1 of every matching order"
            >
              <span className="jox-ico">
                {pdfBatchBusy === "first" ? <span className="jox-btn-spinner" /> : "⬇️"}
              </span>
              <span>{pdfBatchBusy === "first" ? "Building…" : "Download FP"}</span>
            </button>
            <button
              className="jox-btn jox-btn--light"
              onClick={() => fetchData({ isRefresh: true })}
              disabled={loading || refreshing}
              title="Refresh data from Google Sheets"
            >
              <span className="jox-ico">
                {refreshing ? <span className="jox-btn-spinner" /> : "🔄"}
              </span>
              <span>{refreshing ? "Refreshing…" : "Refresh"}</span>
            </button>

            {/* <button
  className="jox-btn"
  onClick={() => exportBatchPages("second")}
  disabled={loading || refreshing || pdfBatchBusy || rows.length === 0}
  title="Download a single PDF containing page 2 of every matching order"
>
  <span className="jox-ico">{pdfBatchBusy === "second" ? "⏳" : "⬇️"}</span>
  <span>{pdfBatchBusy === "second" ? "Building…" : "Download SP"}</span>
</button> */}
            {/* <button
  className="jox-btn"
  onClick={() => exportBatchPages("material")}
  disabled={loading || refreshing || pdfBatchBusy || rows.length === 0}
  title="Download a single PDF containing Material Requisition Planning pages for every matching order"
>
  <span className="jox-ico">{pdfBatchBusy === "material" ? "⏳" : "📋"}</span>
  <span>{pdfBatchBusy === "material" ? "Building…" : "Download MRP"}</span>
</button> */}
            {/* <button
  className="jox-btn"
  onClick={exportLandscapePages}
  disabled={loading || refreshing || pdfLandscapeBusy || rows.length === 0}
  title="Download Cutting Table pages (landscape) for all matching orders"
>
  <span className="jox-ico">{pdfLandscapeBusy ? "⏳" : "📊"}</span>
  <span>{pdfLandscapeBusy ? "Building…" : "Download CT"}</span>
</button> */}

          </div>
        </header>

        {/* ===== KPI Metrics Bar ===== */}
        <div className="jox-kpis">
          <div className="jox-kpi-card">
            <div className="jox-kpi-icon" style={{ background: "#eff6ff", color: "#2563eb" }}>📊</div>
            <div>
              <div className="jox-kpi-val">{filtered.length}</div>
              <div className="jox-kpi-lbl">Matching Orders</div>
            </div>
          </div>
          <div className="jox-kpi-card">
            <div className="jox-kpi-icon" style={{ background: "#f0fdf4", color: "#15803d" }}>✅</div>
            <div>
              <div className="jox-kpi-val">{kpiStats.generated}</div>
              <div className="jox-kpi-lbl">PDF Generated</div>
            </div>
          </div>
          <div className="jox-kpi-card">
            <div className="jox-kpi-icon" style={{ background: "#fef2f2", color: "#dc2626" }}>⚠️</div>
            <div>
              <div className="jox-kpi-val">{kpiStats.pending}</div>
              <div className="jox-kpi-lbl">PDF Pending</div>
            </div>
          </div>
          <div className="jox-kpi-card">
            <div className="jox-kpi-icon" style={{ background: "#faf5ff", color: "#7e22ce" }}>🔢</div>
            <div>
              <div className="jox-kpi-val">{lotOpts.length}</div>
              <div className="jox-kpi-lbl">Total Unique Lots</div>
            </div>
          </div>
        </div>

        {/* ===== Filters ===== */}
        <section className="jox-panel">
          <div className="jox-panel__head">
            <h2 className="jox-panel__title">
              <span className="jox-ico">🔍</span>
              <span>Filters & Search</span>
              {activeFilterCount > 0 && (
                <span className="jox-badge" style={{ background: "#2563eb", color: "#fff" }}>
                  {activeFilterCount} active
                </span>
              )}
            </h2>
            <div style={{ display: "flex", gap: ".5rem" }}>
              <button
                className="jox-btn jox-btn--ghost"
                onClick={() => setShowAdvFilters((prev) => !prev)}
                title="Toggle more specific filters"
              >
                <span className="jox-ico">{showAdvFilters ? "▲" : "⚙️"}</span>
                <span>{showAdvFilters ? "Hide Advanced" : "More Filters"}</span>
                {activeFilterCount > 0 && <span>({activeFilterCount})</span>}
              </button>
              <button className="jox-btn jox-btn--ghost" onClick={clearFilters} title="Reset all filters">
                <span className="jox-ico">🔄</span><span>Reset</span>
              </button>
            </div>
          </div>

          {/* Primary Quick Filters */}
          <div className="jox-filters" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
            <input
              className="jox-input jox-input--search"
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="Search party, JO, fabric, shade…"
              style={{ gridColumn: "span 2" }}
            />

            <select
              className="jox-select"
              value={fPdfStatus}
              onChange={(e) => { setFPdfStatus(e.target.value); setPage(1); }}
              title="Filter by PDF Generation Status"
              style={fPdfStatus === "not_created" ? { background: "#fef2f2", borderColor: "#fecaca", color: "#dc2626", fontWeight: "700" } : fPdfStatus === "created" ? { background: "#f0fdf4", borderColor: "#bbf7d0", color: "#166534", fontWeight: "700" } : {}}
            >
              <option value="">📄 All PDF Status</option>
              <option value="not_created">⚠️ JobOrder PDF Not Created</option>
              <option value="created">✅ JobOrder PDF Created</option>
            </select>

            <select className="jox-select" value={fFabric} onChange={(e) => { setFFabric(e.target.value); setPage(1); }} title="Filter by Fabric">
              <option value="">👗 All Fabrics</option>
              {fabricOpts.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>

            <select className="jox-select" value={fBrand} onChange={(e) => { setFBrand(e.target.value); setPage(1); }} title="Filter by Brand">
              <option value="">🏷️ All Brands</option>
              {brandOpts.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>

            <select className="jox-select" value={fParty} onChange={(e) => { setFParty(e.target.value); setPage(1); }} title="Filter by Party">
              <option value="">👥 All Parties</option>
              {partyOpts.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>

          {/* Collapsible Advanced Filters */}
          {showAdvFilters && (
            <div className="jox-adv-panel">
              <select className="jox-select" value={fShade} onChange={(e) => { setFShade(e.target.value); setPage(1); }} title="Filter by Shade">
                <option value="">🎨 All Shades</option>
                {shadeOpts.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>

              <select className="jox-select" value={fSeason} onChange={(e) => { setFSeason(e.target.value); setPage(1); }} title="Filter by Season">
                <option value="">🌦️ All Seasons</option>
                {seasonOpts.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>

              <select className="jox-select" value={fUnit} onChange={(e) => { setFUnit(e.target.value); setPage(1); }} title="Filter by Unit">
                <option value="">📦 All Units</option>
                {unitOpts.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>

              <select className="jox-select" value={fTapeLace} onChange={(e) => { setFTapeLace(e.target.value); setPage(1); }} title="Filter by Tape/Lace">
                <option value="">🎗️ All Tape/Lace</option>
                {tapeLaceOpts.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>

              <select className="jox-select" value={fBottomType} onChange={(e) => { setFBottomType(e.target.value); setPage(1); }} title="Filter by Bottom Type">
                <option value="">👖 All Bottom Types</option>
                {bottomTypeOpts.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>

              <select className="jox-select" value={fZip} onChange={(e) => { setFZip(e.target.value); setPage(1); }} title="Filter by Zip">
                <option value="">🤐 All Zips</option>
                {zipOpts.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>

              <select className="jox-select" value={fSticker} onChange={(e) => { setFSticker(e.target.value); setPage(1); }} title="Filter by Sticker">
                <option value="">🏷️ All Stickers</option>
                {stickerOpts.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>

              <select className="jox-select" value={fCollar} onChange={(e) => { setFCollar(e.target.value); setPage(1); }} title="Filter by Collar">
                <option value="">👕 All Collars</option>
                {collarOpts.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>

              <select className="jox-select" value={fBone} onChange={(e) => { setFBone(e.target.value); setPage(1); }} title="Filter by Bone">
                <option value="">🦴 All Bones</option>
                {boneOpts.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>

              <select className="jox-select" value={fFullBaju} onChange={(e) => { setFFullBaju(e.target.value); setPage(1); }} title="Filter by Full Baju">
                <option value="">👗 All Full Baju</option>
                {fullBajuOpts.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>

              <select className="jox-select" value={fDS} onChange={(e) => { setFDS(e.target.value); setPage(1); }} title="Filter by Direct Stitching">
                <option value="">🧵 DS: Any</option>
                {dsOpts.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>

              <select className="jox-select" value={fLot} onChange={(e) => { setFLot(e.target.value); setPage(1); }} title="Filter by Lot Number">
                <option value="">🔢 All Lot Numbers</option>
                {lotOpts.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>

              <select className="jox-select" value={fSection} onChange={(e) => { setFSection(e.target.value); setPage(1); }} title="Filter by Section">
                <option value="">🏢 All Sections</option>
                {sectionOpts.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>

              <select className="jox-select" value={fPattern} onChange={(e) => { setFPattern(e.target.value); setPage(1); }} title="Filter by Pattern">
                <option value="">🧵 All Patterns</option>
                {patternOpts.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>

              <select
                className="jox-select"
                value={fPriority}
                onChange={(e) => { setFPriority(e.target.value); setPage(1); }}
                title="Filter by Priority"
              >
                <option value="">⚡ All Priorities</option>
                {priorityOpts.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>

              <select className="jox-select" value={fSubmittedBy} onChange={(e) => { setFSubmittedBy(e.target.value); setPage(1); }} title="Filter by Submitted By">
                <option value="">👤 All Submitters</option>
                {submittedByOpts.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>

              {/* Range Filters */}
              <div>
                <div style={{ fontSize: '.78rem', fontWeight: 700, color: 'var(--jox-text-sub)', margin: '0 0 .25rem .25rem' }}>
                  Job Order No Range
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.4rem' }}>
                  <input
                    className="jox-input"
                    placeholder="From (e.g., JO-100)"
                    value={joStart}
                    onChange={(e) => { setJoStart(e.target.value); setPage(1); }}
                  />
                  <input
                    className="jox-input"
                    placeholder="To (e.g., JO-150)"
                    value={joEnd}
                    onChange={(e) => { setJoEnd(e.target.value); setPage(1); }}
                  />
                </div>
              </div>

              <div>
                <div style={{ fontSize: '.78rem', fontWeight: 700, color: 'var(--jox-text-sub)', margin: '0 0 .25rem .25rem' }}>
                  Lot Number Range
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.4rem' }}>
                  <input
                    className="jox-input"
                    placeholder="From (e.g., 1001)"
                    value={lotStart}
                    onChange={(e) => { setLotStart(e.target.value); setPage(1); }}
                  />
                  <input
                    className="jox-input"
                    placeholder="To (e.g., 1020)"
                    value={lotEnd}
                    onChange={(e) => { setLotEnd(e.target.value); setPage(1); }}
                  />
                </div>
              </div>
            </div>
          )}
        </section>

        {/* ===== Status / Errors ===== */}
        {error && (
          <div className="jox-alert jox-alert--error">
            <span className="jox-ico">❌</span><span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="jox-loader-wrap" role="status" aria-live="polite">
            <div className="jox-loader-card">
              <div className="jox-spinner" aria-hidden="true" />
              <div>
                <div className="jox-loader-title">Loading Job Orders…</div>
                <div className="jox-loader-sub">Fetching live job orders and PDF status from Google Sheets</div>
              </div>
            </div>
            <div className="jox-skel-table" aria-hidden="true">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="jox-skel-row">
                  <div className="jox-skel-bar" />
                  <div className="jox-skel-bar" />
                  <div className="jox-skel-bar" />
                  <div className="jox-skel-bar" />
                  <div className="jox-skel-bar" />
                  <div className="jox-skel-bar" />
                  <div className="jox-skel-bar" />
                  <div className="jox-skel-bar" />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            {(refreshing || loadingGeneratedLots) && (
              <div className="jox-sync-banner" role="status" aria-live="polite">
                <span className="jox-btn-spinner" aria-hidden="true" />
                <span>
                  {refreshing
                    ? "Refreshing job orders from Google Sheets…"
                    : "Checking generated PDF lot status…"}
                </span>
              </div>
            )}
            {/* ===== Table ===== */}
            <div className={`jox-tablewrap ${refreshing ? "is-syncing" : ""}`}>
              <table className="jox-table">
                <thead className="jox-thead">
                  <tr>
                    <th className="jox-th jox-th--expander" aria-label="Expand/Collapse" />
                    {VISIBLE_HEADERS.map((H) => (
                      <th
                        key={H}
                        onClick={() => clickHeader(H)}
                        className={
                          "jox-th " +
                          (sort.key === H ? "jox-th--active " + (sort.dir === "asc" ? "is-asc" : "is-desc") : "")
                        }
                      >
                        <span className="jox-th__label">{H}</span>
                        <span className="jox-th__sort">{sort.key === H ? (sort.dir === "asc" ? "▲" : "▼") : ""}</span>
                      </th>
                    ))}
                    <th className="jox-th jox-th--actions">Actions</th>
                    {ambulanceOnly && (
                      <>
                        <th className="jox-th jox-th--actions">Timeline Report</th>
                        <th className="jox-th">Start Date</th>
                        <th className="jox-th">Lot Completion Date</th>
                      </>
                    )}
                  </tr>
                </thead>

                <tbody>
                  {paged.length === 0 ? (
                    <tr>
                      <td className="jox-empty" colSpan={VISIBLE_HEADERS.length + 2 + (ambulanceOnly ? 3 : 0) /* expander + actions + optional timeline/dates */}>
                        No matching job orders found
                      </td>
                    </tr>
                  ) : (
                    paged.map((r, idx) => {
                      const open = expanded.has(r.__sheetRow);
                      const colSpanAll = VISIBLE_HEADERS.length + 2 + (ambulanceOnly ? 3 : 0);
                      const lotKey = String(r["Lot Number"] ?? "").trim();
                      const isMidProcessUrgent = Boolean(lotKey && midProcessUrgentByLot[lotKey]);
                      const prioLevel = isMidProcessUrgent
                        ? "SUPER URGENT LOT"
                        : normalizePriority(r["Priority"]);
                      const isRepeatedRow = String(r["Priority"] || "").toUpperCase().includes("REPEATED");
                      const savedTimeline = ambulanceOnly && lotKey ? savedTimelinesByLot[lotKey] : null;
                      let startDateText = "—";
                      let completionDateText = "—";
                      let isOverdueLot = false;

                      if (ambulanceOnly && savedTimeline?.stages_json) {
                        try {
                          const stList = JSON.parse(savedTimeline.stages_json || "[]");
                          if (Array.isArray(stList)) {
                            const starts = stList
                              .map((s) => String(s?.startDate || "").trim())
                              .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
                              .sort();
                            const targets = stList
                              .map((s) => String(s?.targetDate || "").trim())
                              .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
                              .sort();
                            const fmt = (iso) => {
                              const [yy, mm, dd] = iso.split("-");
                              return `${dd}/${mm}/${yy}`;
                            };
                            if (starts.length > 0) startDateText = fmt(starts[0]);
                            if (targets.length > 0) {
                              const maxTargetIso = targets[targets.length - 1];
                              completionDateText = fmt(maxTargetIso);
                              const now = new Date();
                              const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
                              if (maxTargetIso < todayIso) {
                                isOverdueLot = true;
                              }
                            }
                          }
                        } catch {
                          // ignore malformed JSON
                        }
                      }

                      const rowPriorityClass = ambulanceOnly
                        ? "jox-tr--white"
                        : prioLevel === "SUPER URGENT LOT"
                          ? "jox-tr--super-urgent"
                          : prioLevel === "HIGH"
                            ? "jox-tr--high"
                            : isRepeatedRow
                              ? "jox-tr--repeated"
                              : "";


                      return (
                        <React.Fragment key={r.__sheetRow ?? idx}>
                          <tr className={`jox-tr ${rowPriorityClass}`}>
                            {/* Expander */}
                            <td className="jox-td jox-td--expander">
                              <button
                                className="jox-expander"
                                aria-expanded={open}
                                aria-label={open ? "Collapse details" : "Expand details"}
                                onClick={() =>
                                  setExpanded((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(r.__sheetRow)) next.delete(r.__sheetRow);
                                    else next.add(r.__sheetRow);
                                    return next;
                                  })
                                }
                              >
                                <span className="jox-ico">{open ? "▾" : "▸"}</span>
                              </button>
                            </td>

                            {/* Visible cells only */}

                            {VISIBLE_HEADERS.map((H) => (
                              <td key={H} className={"jox-td " + (H === "Quantity" ? "is-num" : "")}>
                                {H === "Job Order No" ? (
                                  <strong style={{ color: "#0f172a", fontWeight: 800 }}>{r[H] || "—"}</strong>
                                ) : H === "Lot Number" ? (
                                  <span style={{ display: "inline-flex", alignItems: "center", flexWrap: "wrap", gap: "4px" }}>
                                    <strong style={{ color: prioLevel === "SUPER URGENT LOT" ? "#991b1b" : prioLevel === "HIGH" ? "#92400e" : isRepeatedRow ? "#6b21a8" : "#1d4ed8", fontWeight: 800 }}>
                                      {r[H] || "—"}
                                    </strong>
                                    {prioLevel === "SUPER URGENT LOT" && (
                                      <span className="jox-prio-pill jox-prio-pill--super">⚡ SUPER URGENT</span>
                                    )}
                                    {isMidProcessUrgent && (
                                      <span
                                        style={{
                                          fontSize: "0.68rem",
                                          fontWeight: 800,
                                          padding: "2px 7px",
                                          borderRadius: "999px",
                                          backgroundColor: "#fef3c7",
                                          color: "#92400e",
                                          border: "1px solid #fcd34d",
                                        }}
                                      >
                                        TYPE 2 • {midProcessUrgentByLot[lotKey]?.current_stage || "MID-PROCESS"}
                                      </span>
                                    )}
                                    {(() => {
                                      const lotUpper = lotKey.toUpperCase();
                                      const doneList = [];
                                      if (lotUpper && cuttingDoneLots.has(lotUpper)) doneList.push("CUTTING");
                                      try {
                                        const hist = JSON.parse(r["Challan History JSON"] || "[]");
                                        if (Array.isArray(hist)) {
                                          if (hist.some((h) => h?.embCompleted === true)) doneList.push("EMB");
                                          if (hist.some((h) => h?.printCompleted === true)) doneList.push("PRINTING");
                                        }
                                      } catch {
                                        // ignore malformed JSON
                                      }
                                      if (lotUpper && stitchingDoneLots.has(lotUpper)) {
                                        doneList.push("STITCHING/OVL/KAJ");
                                      }
                                      if (doneList.length === 0) return null;
                                      return (
                                        <span
                                          style={{
                                            fontSize: "0.66rem",
                                            fontWeight: 800,
                                            padding: "2px 7px",
                                            borderRadius: "999px",
                                            backgroundColor: "#dcfce7",
                                            color: "#166534",
                                            border: "1px solid #86efac",
                                          }}
                                          title={`Completed stages: ${doneList.join(", ")}`}
                                        >
                                          ✓ DONE: {doneList.join(", ")}
                                        </span>
                                      );
                                    })()}
                                    {prioLevel === "HIGH" && (
                                      <span className="jox-prio-pill jox-prio-pill--high">HIGH</span>
                                    )}
                                    {isRepeatedRow && (
                                      <span className="jox-prio-pill jox-prio-pill--repeated">REPEAT</span>
                                    )}
                                  </span>
                                ) : H === "Priority" ? (
                                  (() => {
                                    const lvl = normalizePriority(r["Priority"]);
                                    if (lvl) {
                                      return <span className={priorityClass(lvl)}>{lvl}</span>;
                                    }
                                    return <span className="jox-prio" style={{ background: "transparent", border: "none" }}>—</span>;
                                  })()
                                ) : H === "FULL BAJU" ? (
                                  (() => {
                                    const value = r["FULL BAJU"] || "—";
                                    if (value === "YES" || value === "Yes" || value === "yes") {
                                      return <span style={{ color: "green", fontWeight: "bold" }}>✓ YES</span>;
                                    } else if (value === "NO" || value === "No" || value === "no") {
                                      return <span style={{ color: "red", fontWeight: "bold" }}>✗ NO</span>;
                                    }
                                    return value;
                                  })()
                                ) : (
                                  formatCell(H, r[H])
                                )}
                              </td>
                            ))}

                            {/* Actions */}
                            <td className="jox-td jox-td--actions">
                              {(() => {
                                const hasLot = Boolean((r["Lot Number"] ?? "").toString().trim());
                                const lotNumber = (r["Lot Number"] ?? "").toString().trim();
                                const jo = (r["Job Order No"] ?? "").toString().trim();
                                const isBusyThis = pdfBusyId && pdfBusyId === jo;

                                // UPDATED - Check if lot already has at least one successful PDF generation
                                const hasExistingSuccessfulPdf = generatedLots.has(lotNumber);

                                if (hasExistingSuccessfulPdf) {

                                  return (
                                    <span className="jox-status-badge jox-status-badge--success" title="PDF already successfully generated for this Lot Number">
                                      <span className="jox-ico">✅</span> Already Generated
                                    </span>
                                  );
                                }

                                // Determine disabled state
                                const isDisabled = !hasLot || Boolean(pdfBusyId);

                                // Determine title message
                                let titleMessage = "";
                                if (!hasLot) {
                                  titleMessage = "No Lot Number — cannot export";
                                } else if (isBusyThis) {
                                  titleMessage = "Generating…";
                                } else {
                                  titleMessage = "Download PDF of this Job Order";
                                }


                                return (
                                  <button
                                    className="jox-btn"
                                    onClick={() => hasLot && generatePdf(r)}
                                    disabled={isDisabled}
                                    title={titleMessage}
                                  >
                                    <span className="jox-ico">{isBusyThis ? "⏳" : "📝"}</span>
                                    <span>{isBusyThis ? "Working…" : "Create JobOrder Pdf"}</span>
                                  </button>
                                );
                              })()}
                            </td>

                            {ambulanceOnly && (
                              <>
                                <td className="jox-td jox-td--actions">
                                  {savedTimeline ? (
                                    <div style={{ display: "inline-flex", gap: "6px", flexWrap: "wrap", justifyContent: "center" }}>
                                      <button
                                        className="jox-btn jox-btn--sm"
                                        onClick={() => downloadSavedTimelinePdf(savedTimeline)}
                                        title={`Download saved PDF (${savedTimeline.pdf_filename || "Timeline"})`}
                                      >
                                        <span className="jox-ico">⬇️</span>
                                        <span>Download PDF</span>
                                      </button>
                                      <button
                                        className="jox-btn jox-btn--light jox-btn--sm"
                                        onClick={() => openTimelineModal(r, savedTimeline)}
                                        title="Edit existing timeline & re-save PDF"
                                      >
                                        <span className="jox-ico">✏️</span>
                                        <span>Edit Timeline</span>
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      className="jox-btn jox-btn--light"
                                      onClick={() => openTimelineModal(r)}
                                      title="Fill department timeline & download Timeline Report PDF"
                                    >
                                      <span className="jox-ico">📊</span>
                                      <span>Create Timeline Report</span>
                                    </button>
                                  )}
                                </td>
                                <td className="jox-td" style={{ fontWeight: 700, whiteSpace: "nowrap" }}>
                                  {startDateText}
                                </td>
                                <td className="jox-td" style={{ fontWeight: 700, whiteSpace: "nowrap", color: isOverdueLot ? "#dc2626" : "#0f172a" }}>
                                  <span>{completionDateText}</span>
                                  {isOverdueLot && (
                                    <span className="jox-prio-pill jox-prio-pill--super" style={{ marginLeft: "6px" }}>
                                      ⏰ OVERDUE
                                    </span>
                                  )}
                                </td>
                              </>
                            )}
                          </tr>

                          {/* Details row */}
                          {open && (
                            <tr className="jox-tr jox-tr--details">
                              <td className="jox-td jox-td--details" colSpan={colSpanAll}>
                                <div className="jox-detail">
                                  {DETAIL_HEADERS.map((H) => {
                                    if (H === "Image URL") {
                                      const raw = r[H];
                                      const has = !!(raw && raw.toString().trim());

                                      return (
                                        <div key={H} className="jox-detail__item">
                                          <div className="jox-detail__label">{H}</div>
                                          <div className="jox-detail__value">
                                            {has ? (
                                              <button
                                                className="jox-btn jox-btn--light jox-btn--sm"
                                                onClick={() =>
                                                  setPreview({
                                                    open: true,
                                                    src: getEmbeddableImageSrc(raw),
                                                    alt: `Image • JO ${r["Job Order No"] || ""}`,
                                                  })
                                                }
                                              >
                                                <span className="jox-ico">🖼️</span> View
                                              </button>
                                            ) : (
                                              <span className="jox-muted">No image</span>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    }
                                    if (H === "Priority") {
                                      const lvl = normalizePriority(r["Priority"]);

                                      return (
                                        <div key={H} className="jox-detail__item">
                                          <div className="jox-detail__label">{H}</div>
                                          <div className="jox-detail__value">
                                            {lvl ? <span className={priorityClass(lvl)}>{lvl}</span> : <span className="jox-prio">—</span>}
                                          </div>
                                        </div>
                                      );
                                    }
                                    if (H === "Lot Number") return null; // already visible
                                    if (H === "Shade") {

                                      return (
                                        <div key={H} className="jox-detail__item" style={{ background: "#eff6ff", borderColor: "#93c5fd" }}>
                                          <div className="jox-detail__label" style={{ color: "#1d4ed8" }}>🎨 {H}</div>
                                          <div className="jox-detail__value" style={{ fontWeight: 700, color: "#1e40af" }}>
                                            {formatCell(H, r[H]) || "—"}
                                          </div>
                                        </div>
                                      );
                                    }

                                    return (
                                      <div key={H} className="jox-detail__item">
                                        <div className="jox-detail__label">{H}</div>
                                        <div className="jox-detail__value">{formatCell(H, r[H]) || "—"}</div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* ===== Pagination ===== */}
            <div className="jox-pager">
              <div className="jox-pager__info">
                <span>📊</span>
                <span>
                  Showing <strong>{start + 1}–{Math.min(start + pageSize, sorted.length)}</strong> of <strong>{sorted.length.toLocaleString()}</strong> job orders
                </span>
              </div>
              <div className="jox-pager__controls">
                <button
                  className="jox-btn jox-btn--ghost jox-btn--sm"
                  onClick={() => setPage(1)}
                  disabled={pageSafe === 1}
                  title="First Page"
                >
                  <span>⏮️ First</span>
                </button>

                <button
                  className="jox-btn jox-btn--light jox-btn--sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={pageSafe === 1}
                >
                  <span className="jox-ico">⬅️</span><span>Previous</span>
                </button>

                <span className="jox-pager__page">Page {pageSafe} of {totalPages}</span>

                <button
                  className="jox-btn jox-btn--light jox-btn--sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={pageSafe === totalPages}
                >
                  <span>Next</span><span className="jox-ico">➡️</span>
                </button>

                <button
                  className="jox-btn jox-btn--ghost jox-btn--sm"
                  onClick={() => setPage(totalPages)}
                  disabled={pageSafe === totalPages}
                  title="Last Page"
                >
                  <span>Last ⏭️</span>
                </button>
              </div>
            </div>
          </>
        )}

        {/* ===== Full-Page Professional Timeline Report Workspace ===== */}
        {timelineModal.open && timelineModal.row && (() => {
          const tRow = timelineModal.row;
          const totalDepts = timelineModal.stages.length;
          const assignedSupervisors = timelineModal.stages.filter((s) => String(s.responsiblePerson || "").trim()).length;
          const completedCount = timelineModal.stages.filter((s) => s.status === "Completed").length;
          const inProgressCount = timelineModal.stages.filter((s) => s.status === "In Progress").length;
          const totalPlannedDays = computeOverallTimelineDays(timelineModal.stages);

          const statusColors = {
            Pending: { bg: "#fef3c7", color: "#92400e", border: "#fcd34d" },
            "In Progress": { bg: "#dbeafe", color: "#1e40af", border: "#93c5fd" },
            Completed: { bg: "#dcfce7", color: "#166534", border: "#86efac" },
            "On Hold": { bg: "#fee2e2", color: "#991b1b", border: "#fca5a5" },
            "N/A": { bg: "#f1f5f9", color: "#475569", border: "#cbd5e1" },
          };

          const fabSup = String(tRow["FABRIC_SUPERVISOR"] || "").trim().toUpperCase();
          const baseSups =
            supervisorOptions.length > 0
              ? supervisorOptions
              : [
                { label: "MONU MASTER JI", sublabel: "CUTTING" },
                { label: "ASLAM MASTER JI", sublabel: "EMBROIDERY" },
                { label: "RAHUL MASTER", sublabel: "PRINTING" },
                { label: "SHYAM SUNDAR", sublabel: "STITCHING" },
                { label: "VARUN JI", sublabel: "ADMIN" },
                { label: "MOHIT JI", sublabel: "ADMIN" },
              ];
          const supervisorSelectOptions =
            fabSup && !baseSups.some((b) => b.label === fabSup)
              ? [...baseSups, { label: fabSup, sublabel: "FABRIC" }]
              : baseSups;

          const departmentSelectOptions = Array.from(
            new Set([
              "CUTTING",
              "EMBROIDERY",
              "PRINTING",
              "STITCHING",
              "CHECKING",
              "PACKING",
              "READY TO DISPATCH",
              ...departmentOptions.filter((d) => !["ADMIN", "CRM", "MANAGER"].includes(String(d || "").trim().toUpperCase())),
            ].filter(Boolean))
          );

          const getSupervisorsForDepartment = (deptName) => {
            const d = String(deptName || "").trim().toUpperCase();
            if (!d) return supervisorSelectOptions;
            const aliases = new Set([d]);
            if (d === "OVERLOCK" || d === "OVELOCK") {
              aliases.add("OVERLOCK");
              aliases.add("OVELOCK");
            }
            if (d === "CHECKING" || d === "QUALITY") {
              aliases.add("CHECKING");
              aliases.add("QUALITY");
            }
            if (d === "EMBROIDERY" || d === "EMB") {
              aliases.add("EMBROIDERY");
              aliases.add("EMB");
            }
            const matched = supervisorSelectOptions.filter((opt) =>
              aliases.has(String(opt.sublabel || "").trim().toUpperCase())
            );
            return matched;
          };


          return (
            <div
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 9999,
                background: "#f1f5f9",
                overflowY: "auto",
                fontFamily: "inherit",
              }}
            >

              {/* Sticky Top Command Bar */}
              <div
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 20,
                  background: "linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)",
                  color: "#ffffff",
                  padding: "14px 28px",
                  boxShadow: "0 4px 20px rgba(15, 23, 42, 0.22)",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => setTimelineModal((prev) => ({ ...prev, open: false }))}
                    style={{
                      background: "rgba(255,255,255,0.14)",
                      color: "#ffffff",
                      border: "1px solid rgba(255,255,255,0.28)",
                      borderRadius: "10px",
                      padding: "8px 14px",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    ← Back to Lots
                  </button>

                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                      <h2 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 800, letterSpacing: "-0.01em" }}>
                        📊 Production Timeline & Supervisor Plan
                      </h2>
                      <span
                        style={{
                          background: "#dc2626",
                          color: "#ffffff",
                          padding: "3px 10px",
                          borderRadius: "999px",
                          fontSize: "0.72rem",
                          fontWeight: 800,
                          letterSpacing: "0.05em",
                        }}
                      >
                        ⚡ SUPER URGENT
                      </span>
                      <span
                        style={{
                          background: "rgba(255,255,255,0.16)",
                          color: "#e2e8f0",
                          padding: "3px 10px",
                          borderRadius: "8px",
                          fontSize: "0.78rem",
                          fontWeight: 700,
                        }}
                      >
                        Lot {tRow["Lot Number"] || "—"} • {tRow["Job Order No"] || "—"}
                      </span>
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <button
                    type="button"
                    onClick={addTimelineStage}
                    style={{
                      background: "rgba(255,255,255,0.14)",
                      color: "#ffffff",
                      border: "1px solid rgba(255,255,255,0.28)",
                      borderRadius: "10px",
                      padding: "9px 14px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    + Add Department
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(timelineBusyId)}
                    onClick={downloadTimelinePdf}
                    style={{
                      background: "linear-gradient(135deg, #2563eb, #3b82f6)",
                      color: "#ffffff",
                      border: "1px solid #60a5fa",
                      borderRadius: "10px",
                      padding: "9px 18px",
                      fontWeight: 800,
                      cursor: timelineBusyId ? "not-allowed" : "pointer",
                      boxShadow: "0 4px 14px rgba(37, 99, 235, 0.4)",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <span>{timelineBusyId ? "⏳" : "📄"}</span>
                    <span>{timelineBusyId ? "Generating PDF…" : "Download Timeline Report PDF"}</span>
                  </button>
                </div>
              </div>

              {/* Full-Page Body Container */}
              <div style={{ width: "100%", boxSizing: "border-box", padding: "18px 24px 44px", display: "flex", flexDirection: "column", gap: "18px" }}>
                {/* SOP Objective, Rules & Governance Card */}
                <div
                  style={{
                    background: "linear-gradient(135deg, #fffbeb 0%, #ffffff 55%, #fef2f2 100%)",
                    borderRadius: "16px",
                    border: "1.5px solid #f59e0b",
                    boxShadow: "0 4px 16px rgba(217, 119, 6, 0.08)",
                    padding: "16px 22px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "14px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "10px" }}>
                    <div>
                      <div style={{ fontSize: "0.75rem", fontWeight: 900, letterSpacing: "0.06em", color: "#b45309", textTransform: "uppercase" }}>
                        MOHIT HOSIERY • STANDARD OPERATING PROCEDURE (SOP)
                      </div>
                      <h3 style={{ margin: "2px 0 4px", fontSize: "1.02rem", fontWeight: 800, color: "#0f172a" }}>
                        Ambulance / Urgent Lot Management System — {timelineModal.lotType}
                      </h3>
                      <p style={{ margin: 0, fontSize: "0.84rem", color: "#334155", lineHeight: 1.45 }}>
                        <strong>Objective:</strong> Har urgent lot ko ek separate project ki tarah manage karna, jisme{" "}
                        <strong>Cutting se Ready to Dispatch</strong> tak har process ki fixed timeline, responsible person aur daily follow-up ensure ho.{" "}
                        <span style={{ color: "#b91c1c", fontWeight: 700 }}>Kisi bhi condition mein urgent lot delay nahi hona chahiye.</span>
                      </p>
                    </div>
                    <span
                      style={{
                        background: timelineModal.approvalStatus === "Approved & Signed by Mohit Sir" ? "#dcfce7" : "#fee2e2",
                        color: timelineModal.approvalStatus === "Approved & Signed by Mohit Sir" ? "#166534" : "#991b1b",
                        border: `1px solid ${timelineModal.approvalStatus === "Approved & Signed by Mohit Sir" ? "#86efac" : "#fca5a5"}`,
                        borderRadius: "999px",
                        padding: "5px 12px",
                        fontSize: "0.76rem",
                        fontWeight: 800,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {timelineModal.approvalStatus === "Approved & Signed by Mohit Sir" ? "✅ " : "✍️ "}
                      {timelineModal.approvalStatus}
                    </span>
                  </div>

                  {/* SOP 6-Step Checklist */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                      gap: "8px 14px",
                      background: "rgba(255,255,255,0.85)",
                      border: "1px solid #fde68a",
                      borderRadius: "12px",
                      padding: "10px 14px",
                      fontSize: "0.79rem",
                      color: "#1e293b",
                    }}
                  >
                    <div><strong>1. Planning Form:</strong> Order receive hote hi <strong>Deepak Ji</strong>, <strong>Pintu</strong> ke saath Urgent Lot Planning Form fill karenge.</div>
                    <div><strong>2. Fixed Timeline:</strong> Cutting se Ready to Dispatch tak har process ki expected timeline mention hogi (e.g. Cutting 2d, Emb 2d).</div>
                    <div><strong>3. Advance Responsibility:</strong> Har process ke liye advance mein responsible persons / supervisors ke names mention honge.</div>
                    <div><strong>4. Mandatory Sign:</strong> Form <strong>Mohit Sir</strong> se check aur sign karwana mandatory hoga.</div>
                    <div><strong>5. Dept Notification:</strong> Approval ke baad sabhi concerned persons aur respective departments ko system notification jayegi.</div>
                    <div><strong>6. Daily Follow-Up:</strong> Regular follow-up <strong>Deepak Ji</strong> lenge (Support: Pintu, Primary Responsibility: Deepak Ji).</div>
                  </div>

                  {/* Editable SOP Governance Fields */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                      gap: "12px",
                    }}
                  >
                    <div>
                      <label style={{ display: "block", fontSize: "0.7rem", fontWeight: 800, color: "#475569", textTransform: "uppercase", marginBottom: "4px" }}>
                        Urgent Lot Category
                      </label>
                      <select
                        className="jox-select"
                        style={{ width: "100%", padding: "7px 10px", fontWeight: 700, borderRadius: "8px" }}
                        value={timelineModal.lotType}
                        onChange={(e) => setTimelineModal((prev) => ({ ...prev, lotType: e.target.value }))}
                      >
                        <option value="TYPE 1 — URGENT FROM BEGINNING">TYPE 1 — URGENT FROM BEGINNING</option>
                        <option value="TYPE 2 — MID-PROCESS URGENT">TYPE 2 — MID-PROCESS URGENT</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: "0.7rem", fontWeight: 800, color: "#475569", textTransform: "uppercase", marginBottom: "4px" }}>
                        Form Filled By
                      </label>
                      <input
                        type="text"
                        className="jox-input"
                        style={{ width: "100%", padding: "7px 10px", fontWeight: 700, borderRadius: "8px" }}
                        value={timelineModal.filledBy}
                        onChange={(e) => setTimelineModal((prev) => ({ ...prev, filledBy: e.target.value.toUpperCase() }))}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: "0.7rem", fontWeight: 800, color: "#475569", textTransform: "uppercase", marginBottom: "4px" }}>
                        Primary Follow-Up Responsibility
                      </label>
                      <input
                        type="text"
                        className="jox-input"
                        style={{ width: "100%", padding: "7px 10px", fontWeight: 700, borderRadius: "8px" }}
                        value={timelineModal.primaryFollowUp}
                        onChange={(e) => setTimelineModal((prev) => ({ ...prev, primaryFollowUp: e.target.value.toUpperCase() }))}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: "0.7rem", fontWeight: 800, color: "#475569", textTransform: "uppercase", marginBottom: "4px" }}>
                        Support Follow-Up
                      </label>
                      <input
                        type="text"
                        className="jox-input"
                        style={{ width: "100%", padding: "7px 10px", fontWeight: 700, borderRadius: "8px" }}
                        value={timelineModal.supportFollowUp}
                        onChange={(e) => setTimelineModal((prev) => ({ ...prev, supportFollowUp: e.target.value.toUpperCase() }))}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: "0.7rem", fontWeight: 800, color: "#475569", textTransform: "uppercase", marginBottom: "4px" }}>
                        Mandatory Approval (Mohit Sir)
                      </label>
                      <select
                        className="jox-select"
                        style={{ width: "100%", padding: "7px 10px", fontWeight: 700, borderRadius: "8px" }}
                        value={timelineModal.approvalStatus}
                        onChange={(e) => setTimelineModal((prev) => ({ ...prev, approvalStatus: e.target.value }))}
                      >
                        <option value="Pending Mohit Sir Sign">Pending Mohit Sir Sign</option>
                        <option value="Approved & Signed by Mohit Sir">Approved & Signed by Mohit Sir</option>
                      </select>
                    </div>
                  </div>
                </div>
                {/* Executive Lot Passport Card */}
                <div
                  style={{
                    background: "#ffffff",
                    borderRadius: "16px",
                    border: "1px solid #cbd5e1",
                    boxShadow: "0 4px 16px rgba(15, 23, 42, 0.05)",
                    padding: "18px 22px",
                  }}
                >
                  <div style={{ fontSize: "0.78rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: "#475569", marginBottom: "12px" }}>
                    Lot & Order Passport
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                      gap: "12px 18px",
                    }}
                  >
                    {[
                      ["Party Name", tRow["Party Name"]],
                      ["Brand", tRow["Brand"]],
                      ["Fabric", tRow["Fabric"]],
                      ["Garment Type", tRow["Garment Type"]],
                      ["Style", tRow["Style"]],
                      ["Quantity", `${tRow["Quantity"] || "—"} ${tRow["Unit"] || ""}`.trim()],
                      ["Order Date", formatCell("Date", tRow["Date"])],
                      ["Pattern", tRow["Pattern"]],
                      ["Fabric Supervisor", tRow["FABRIC_SUPERVISOR"]],
                      ["Shade", tRow["Shade"]],
                    ].map(([label, val]) => (
                      <div key={label} style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "8px 12px" }}>
                        <div style={{ fontSize: "0.7rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                          {label}
                        </div>
                        <div style={{ fontSize: "0.88rem", fontWeight: 700, color: "#0f172a", marginTop: "2px", wordBreak: "break-word" }}>
                          {val || "—"}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live Timeline KPI Strip */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                    gap: "14px",
                  }}
                >
                  <div style={{ background: "#ffffff", border: "1px solid #cbd5e1", borderRadius: "14px", padding: "14px 18px", borderLeft: "5px solid #2563eb" }}>
                    <div style={{ fontSize: "0.74rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>Total Departments</div>
                    <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#0f172a", marginTop: "4px" }}>{totalDepts} Stages</div>
                  </div>
                  <div style={{ background: "#ffffff", border: "1px solid #cbd5e1", borderRadius: "14px", padding: "14px 18px", borderLeft: "5px solid #7c3aed" }}>
                    <div style={{ fontSize: "0.74rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>Supervisors Assigned</div>
                    <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#0f172a", marginTop: "4px" }}>{assignedSupervisors} / {totalDepts}</div>
                  </div>
                  <div style={{ background: "#ffffff", border: "1px solid #cbd5e1", borderRadius: "14px", padding: "14px 18px", borderLeft: "5px solid #16a34a" }}>
                    <div style={{ fontSize: "0.74rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>Dates Scheduled</div>
                    <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#0f172a", marginTop: "4px" }}>
                      {timelineModal.stages.filter((s) => s.startDate && s.targetDate).length} / {totalDepts}
                    </div>
                  </div>
                  <div style={{ background: "#ffffff", border: "1px solid #cbd5e1", borderRadius: "14px", padding: "14px 18px", borderLeft: "5px solid #d97706" }}>
                    <div style={{ fontSize: "0.74rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>Total Planned Days</div>
                    <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#0f172a", marginTop: "4px" }}>{totalPlannedDays} Days</div>
                  </div>
                </div>

                {/* 2-Column Split: Timeline Table (Left) + Reference Image (Right) */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(0, 1fr) 340px",
                    gap: "18px",
                    alignItems: "start",
                  }}
                >
                  {/* Left Column: Department Supervisor & Timeline Table */}
                  <div
                    style={{
                      background: "#ffffff",
                      borderRadius: "16px",
                      border: "1px solid #cbd5e1",
                      boxShadow: "0 4px 16px rgba(15, 23, 42, 0.05)",
                      padding: "18px 20px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "12px",
                      minWidth: 0,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                      <div>
                        <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 800, color: "#0f172a" }}>
                          Department-Wise Supervisor & Schedule Assignment
                        </h3>
                        <div style={{ fontSize: "0.82rem", color: "#64748b", marginTop: "2px" }}>
                          Define the responsible supervisor and start/target dates for every department.
                        </div>
                      </div>
                      <button
                        type="button"
                        className="jox-btn jox-btn--light jox-btn--sm"
                        onClick={addTimelineStage}
                      >
                        + Add Department
                      </button>
                    </div>

                    <div style={{ overflowX: "auto", border: "1px solid #cbd5e1", borderRadius: "12px" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.84rem", minWidth: "880px" }}>
                        <thead>
                          <tr style={{ background: "#0f172a", color: "#ffffff", textAlign: "left" }}>
                            <th style={{ padding: "10px 8px", width: "44px", textAlign: "center" }}>#</th>
                            <th style={{ padding: "10px 10px", minWidth: "135px" }}>Department</th>
                            <th style={{ padding: "10px 10px", minWidth: "170px" }}>Supervisor (Responsible)</th>
                            <th style={{ padding: "10px 10px", minWidth: "140px" }}>Start / Issue Date</th>
                            <th style={{ padding: "10px 10px", minWidth: "135px" }}>Target / End Date</th>
                            <th style={{ padding: "10px 8px", width: "70px", textAlign: "center" }}>Days</th>
                            <th style={{ padding: "10px 10px", minWidth: "150px" }}>Notes</th>
                            <th style={{ padding: "10px 6px", width: "42px" }}></th>
                          </tr>
                        </thead>
                        <tbody>
                          {timelineModal.stages.map((st, idx) => {
                            const sc = statusColors[st.status] || statusColors.Pending;

                            return (
                              <tr
                                key={idx}
                                style={{
                                  borderTop: "1px solid #e2e8f0",
                                  background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                                }}
                              >
                                <td style={{ padding: "8px 8px", textAlign: "center", borderLeft: `4px solid ${sc.border}` }}>
                                  <span
                                    style={{
                                      display: "inline-grid",
                                      placeItems: "center",
                                      width: "26px",
                                      height: "26px",
                                      borderRadius: "7px",
                                      background: "#0f172a",
                                      color: "#ffffff",
                                      fontWeight: 800,
                                      fontSize: "0.75rem",
                                    }}
                                  >
                                    {String(idx + 1).padStart(2, "0")}
                                  </span>
                                </td>
                                <td style={{ padding: "7px 8px" }}>
                                  <SearchableSelect
                                    value={st.department}
                                    onChange={(val) => updateTimelineStage(idx, "department", val)}
                                    options={departmentSelectOptions}
                                    placeholder="Select department..."
                                    searchPlaceholder="🔍 Search department..."
                                    fontWeight={700}
                                  />
                                  {String(st.department || "").trim().toUpperCase() === "STITCHING" &&
                                    timelineModal.accessoryReadyDate && (
                                      <div style={{ fontSize: "0.68rem", fontWeight: 700, color: "#1d4ed8", marginTop: "3px" }}>
                                        🧵 Auto-starts ≥ Accessory Ready ({String(timelineModal.accessoryReadyDate).split("-").reverse().join("/")})
                                      </div>
                                    )}
                                </td>
                                <td style={{ padding: "7px 8px" }}>
                                  <SearchableSelect
                                    value={st.responsiblePerson || ""}
                                    onChange={(val) => updateTimelineStage(idx, "responsiblePerson", val)}
                                    options={getSupervisorsForDepartment(st.department)}
                                    placeholder="Select supervisor..."
                                    searchPlaceholder="🔍 Search name or dept..."
                                    fontWeight={600}
                                  />
                                </td>
                                <td style={{ padding: "7px 8px" }}>
                                  <input
                                    type="date"
                                    className="jox-input"
                                    style={{ width: "100%", padding: "5px 7px", borderRadius: "8px" }}
                                    value={st.startDate}
                                    onChange={(e) => updateTimelineStage(idx, "startDate", e.target.value)}
                                  />
                                </td>
                                <td style={{ padding: "7px 8px" }}>
                                  <input
                                    type="date"
                                    className="jox-input"
                                    style={{ width: "100%", padding: "5px 7px", borderRadius: "8px" }}
                                    value={st.targetDate}
                                    onChange={(e) => updateTimelineStage(idx, "targetDate", e.target.value)}
                                  />
                                </td>
                                <td style={{ padding: "7px 6px" }}>
                                  <input
                                    type="text"
                                    className="jox-input"
                                    style={{ width: "100%", padding: "6px 6px", textAlign: "center", fontWeight: 700, borderRadius: "8px" }}
                                    value={st.days}
                                    placeholder="0"
                                    onChange={(e) => updateTimelineStage(idx, "days", e.target.value)}
                                  />
                                </td>
                                <td style={{ padding: "7px 8px" }}>
                                  <input
                                    type="text"
                                    className="jox-input"
                                    style={{ width: "100%", padding: "6px 8px", borderRadius: "8px" }}
                                    value={st.notes}
                                    placeholder="Notes..."
                                    onChange={(e) => updateTimelineStage(idx, "notes", e.target.value)}
                                  />
                                </td>
                                <td style={{ padding: "7px 6px", textAlign: "center" }}>
                                  {timelineModal.stages.length > 1 && (
                                    <button
                                      type="button"
                                      className="jox-btn jox-btn--ghost jox-btn--sm"
                                      title="Remove department"
                                      onClick={() => removeTimelineStage(idx)}
                                    >
                                      🗑️
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Right Column: Reference Image Card */}
                  {(() => {
                    const rawImgUrl = String(tRow["Image URL"] || "").trim();
                    const driveId = rawImgUrl ? extractDriveFileId(rawImgUrl) : "";
                    const imgSrc = driveId
                      ? `https://drive.google.com/thumbnail?id=${driveId}&sz=w1000`
                      : rawImgUrl;


                    return (
                      <div
                        style={{
                          position: "sticky",
                          top: "82px",
                          background: "#ffffff",
                          borderRadius: "16px",
                          border: "1px solid #cbd5e1",
                          boxShadow: "0 4px 16px rgba(15, 23, 42, 0.05)",
                          padding: "16px 18px",
                          display: "flex",
                          flexDirection: "column",
                          gap: "12px",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ fontWeight: 800, fontSize: "0.92rem", color: "#0f172a" }}>
                            🖼️ Reference Image
                          </span>
                          {rawImgUrl && (
                            <button
                              type="button"
                              className="jox-btn jox-btn--light jox-btn--sm"
                              onClick={() =>
                                setPreview({
                                  open: true,
                                  src: getEmbeddableImageSrc(rawImgUrl),
                                  alt: `Image • Lot ${tRow["Lot Number"] || ""}`,
                                })
                              }
                            >
                              🔍 Full View
                            </button>
                          )}
                        </div>

                        <div
                          style={{
                            width: "100%",
                            minHeight: "280px",
                            maxHeight: "420px",
                            background: "#f8fafc",
                            border: "1px solid #e2e8f0",
                            borderRadius: "12px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            overflow: "hidden",
                            padding: "8px",
                          }}
                        >
                          {driveId ? (
                            <iframe
                              src={getEmbeddableImageSrc(rawImgUrl)}
                              title={`Lot ${tRow["Lot Number"] || ""} reference`}
                              style={{
                                width: "100%",
                                height: "380px",
                                border: "none",
                                borderRadius: "8px",
                                background: "#ffffff",
                              }}
                              allow="fullscreen"
                            />
                          ) : imgSrc ? (
                            <img
                              src={imgSrc}
                              alt={`Lot ${tRow["Lot Number"] || ""} reference`}
                              style={{
                                width: "100%",
                                maxHeight: "400px",
                                objectFit: "contain",
                                borderRadius: "8px",
                              }}
                            />
                          ) : (
                            <div style={{ textAlign: "center", color: "#94a3b8", fontSize: "0.84rem", padding: "20px" }}>
                              <div style={{ fontSize: "2rem", marginBottom: "6px" }}>🖼️</div>
                              No reference image attached for this lot.
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Accessory Planning & Tracking Card */}
                <div
                  style={{
                    background: "#ffffff",
                    borderRadius: "16px",
                    border: "1px solid #cbd5e1",
                    boxShadow: "0 4px 16px rgba(15, 23, 42, 0.05)",
                    padding: "18px 20px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                  }}
                >
                  <datalist id="jox-accessory-list">
                    {(accessoryOptions.length > 0
                      ? accessoryOptions
                      : [
                        "Collar",
                        "Bone",
                        "Tape / Lace",
                        "Bottom Rib",
                        "Zip",
                        "Sticker",
                        "Button",
                        "Elastic",
                        "Drawstring",
                        "Label / Tag",
                        "Patch / Logo",
                        "Polybag",
                      ]
                    ).map((opt) => (
                      <option key={opt} value={opt} />
                    ))}
                  </datalist>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 800, color: "#0f172a" }}>
                        🧵 Accessory Planning & Tracking
                      </h3>
                      <div style={{ fontSize: "0.82rem", color: "#64748b", marginTop: "2px" }}>
                        Define who places out-of-stock accessory orders and who collects & bunches material (Pooja).
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <label style={{ fontSize: "0.72rem", fontWeight: 800, color: "#475569", textTransform: "uppercase", whiteSpace: "nowrap" }}>
                          Order / Purchase Resp.:
                        </label>
                        <div style={{ width: "200px" }}>
                          <SearchableSelect
                            value={timelineModal.accessoryOrderSupervisor || ""}
                            onChange={(val) => setTimelineModal((prev) => ({ ...prev, accessoryOrderSupervisor: val }))}
                            options={supervisorSelectOptions}
                            placeholder="Select person..."
                            searchPlaceholder="🔍 Search name or dept..."
                          />
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <label style={{ fontSize: "0.72rem", fontWeight: 800, color: "#475569", textTransform: "uppercase", whiteSpace: "nowrap" }}>
                          Collection & Bunching:
                        </label>
                        <div style={{ width: "185px" }}>
                          <SearchableSelect
                            value={timelineModal.accessorySupervisor || ""}
                            onChange={(val) => setTimelineModal((prev) => ({ ...prev, accessorySupervisor: val }))}
                            options={supervisorSelectOptions}
                            placeholder="Pooja"
                            searchPlaceholder="🔍 Search name or dept..."
                          />
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <label style={{ fontSize: "0.72rem", fontWeight: 800, color: "#1d4ed8", textTransform: "uppercase", whiteSpace: "nowrap" }}>
                          Accessory Ready Date:
                        </label>
                        <input
                          type="date"
                          className="jox-input"
                          style={{ width: "145px", padding: "6px 8px", borderRadius: "8px", borderColor: "#93c5fd" }}
                          value={timelineModal.accessoryReadyDate || ""}
                          title="Auto-sets Stitching Start Date to max(Previous Dept End Date, Accessory Ready Date)"
                          onChange={(e) => updateAccessoryReadyDate(e.target.value)}
                        />
                      </div>
                      <button
                        type="button"
                        className="jox-btn jox-btn--light jox-btn--sm"
                        onClick={addTimelineAccessory}
                      >
                        + Add Accessory
                      </button>
                    </div>
                  </div>

                  <div style={{ overflowX: "auto", border: "1px solid #cbd5e1", borderRadius: "12px" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.84rem", minWidth: "640px" }}>
                      <thead>
                        <tr style={{ background: "#0f172a", color: "#ffffff", textAlign: "left" }}>
                          <th style={{ padding: "10px 8px", width: "44px", textAlign: "center" }}>#</th>
                          <th style={{ padding: "10px 10px", minWidth: "200px" }}>Accessory Name</th>
                          <th style={{ padding: "10px 10px", minWidth: "170px" }}>Qty / Pcs</th>
                          <th style={{ padding: "10px 10px", minWidth: "220px" }}>Notes</th>
                          <th style={{ padding: "10px 6px", width: "42px" }}></th>
                        </tr>
                      </thead>
                      <tbody>
                        {(timelineModal.accessories || []).map((acc, idx) => (
                          <tr
                            key={idx}
                            style={{
                              borderTop: "1px solid #e2e8f0",
                              background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                            }}
                          >
                            <td style={{ padding: "8px 8px", textAlign: "center" }}>
                              <span
                                style={{
                                  display: "inline-grid",
                                  placeItems: "center",
                                  width: "26px",
                                  height: "26px",
                                  borderRadius: "7px",
                                  background: "#0f172a",
                                  color: "#ffffff",
                                  fontWeight: 800,
                                  fontSize: "0.75rem",
                                }}
                              >
                                {String(idx + 1).padStart(2, "0")}
                              </span>
                            </td>
                            <td style={{ padding: "7px 8px" }}>
                              <input
                                type="text"
                                list="jox-accessory-list"
                                className="jox-input"
                                style={{ width: "100%", padding: "6px 8px", fontWeight: 700, borderRadius: "8px" }}
                                value={acc.name}
                                placeholder="Select or type accessory..."
                                onChange={(e) => updateTimelineAccessory(idx, "name", e.target.value)}
                              />
                            </td>
                            <td style={{ padding: "7px 8px" }}>
                              <input
                                type="text"
                                className="jox-input"
                                style={{ width: "100%", padding: "6px 8px", borderRadius: "8px" }}
                                value={acc.qtySpec}
                                placeholder="e.g. 500 pcs"
                                onChange={(e) => updateTimelineAccessory(idx, "qtySpec", e.target.value)}
                              />
                            </td>
                            <td style={{ padding: "7px 8px" }}>
                              <input
                                type="text"
                                className="jox-input"
                                style={{ width: "100%", padding: "6px 8px", borderRadius: "8px" }}
                                value={acc.notes}
                                placeholder="Notes..."
                                onChange={(e) => updateTimelineAccessory(idx, "notes", e.target.value)}
                              />
                            </td>
                            <td style={{ padding: "7px 6px", textAlign: "center" }}>
                              {(timelineModal.accessories || []).length > 1 && (
                                <button
                                  type="button"
                                  className="jox-btn jox-btn--ghost jox-btn--sm"
                                  title="Remove accessory"
                                  onClick={() => removeTimelineAccessory(idx)}
                                >
                                  🗑️
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Overall Remarks & Actions Card */}
                <div
                  style={{
                    background: "#ffffff",
                    borderRadius: "16px",
                    border: "1px solid #cbd5e1",
                    boxShadow: "0 4px 16px rgba(15, 23, 42, 0.05)",
                    padding: "18px 22px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "14px",
                  }}
                >
                  <div>
                    <label style={{ display: "block", fontWeight: 800, fontSize: "0.86rem", marginBottom: "6px", color: "#0f172a" }}>
                      Overall Timeline Remarks & Priority Instructions
                    </label>
                    <textarea
                      className="jox-input"
                      rows={3}
                      style={{ width: "100%", padding: "10px 12px", resize: "vertical", borderRadius: "10px" }}
                      value={timelineModal.remarks}
                      placeholder="Enter overall timeline instructions, escalation notes, or delivery commitments..."
                      onChange={(e) => setTimelineModal((prev) => ({ ...prev, remarks: e.target.value.toUpperCase() }))}
                    />
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", paddingTop: "6px" }}>
                    <button
                      type="button"
                      className="jox-btn jox-btn--ghost"
                      onClick={() => setTimelineModal((prev) => ({ ...prev, open: false }))}
                    >
                      Cancel & Return
                    </button>
                    <button
                      type="button"
                      className="jox-btn"
                      disabled={Boolean(timelineBusyId)}
                      onClick={downloadTimelinePdf}
                    >
                      <span className="jox-ico">{timelineBusyId ? <span className="jox-btn-spinner" /> : "📄"}</span>
                      <span>{timelineBusyId ? "Generating PDF…" : "Download Timeline Report PDF"}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* ===== Modal Preview ===== */}
        {preview.open && (
          <div className="jox-modal" onClick={() => setPreview({ open: false, src: "", alt: "" })}>
            <div className="jox-modal__card" onClick={(e) => e.stopPropagation()}>
              <div className="jox-modal__head">
                <strong className="jox-modal__title">{preview.alt || "Image preview"}</strong>
                <button className="jox-btn jox-btn--ghost" onClick={() => setPreview({ open: false, src: "", alt: "" })}>✕</button>
              </div>
              <div className="jox-modal__body">
                <iframe src={preview.src} title={preview.alt || "preview"} className="jox-modal__frame" allow="fullscreen" />
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default JobOrders;
