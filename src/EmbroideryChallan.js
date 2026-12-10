// src/pages/EmbroideryChallan.jsx
import React, { useEffect, useMemo, useState } from 'react';
import './EmbroideryChallan.css';
import { BACKEND_API_URL, fetchSheetsWithRetry } from './config/api';

/**
 * ======= CONFIG =======
 * ⚠️ For production, do NOT hardcode keys—use env vars or a backend proxy.
 */
const API_KEY = /* process.env.NEXT_PUBLIC_GSHEETS_KEY || */ 'AIzaSyAomDFBkOySlIxKWSKGHe6ATv9gvaBr7uk';

const APPSCRIPT_WEB_APP_URL =
  'https://script.google.com/macros/s/AKfycbz1k9jfPQ7sbBqJggliaUTcyqSHThkPHSjrP7dfD0nLHXDozD-gIKSad3A9Yp6M1jTJlw/exec';

const postJSON = async (url, data) => {
  try {
    const backendEndpoint = `${BACKEND_API_URL}/challan/action`;
    const res = await fetch(backendEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (res.ok) {
      const json = await res.json();
      if (json && json.success !== false) return json;
    }
  } catch (err) {
    console.warn('⚠️ Express Backend offline, falling back to Apps Script:', err.message);
  }

  const res = await fetch(url || APPSCRIPT_WEB_APP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(data),
  });
  return res.json();
};
const SOURCES = {
  cutting: {
    SHEET_ID: '1Hj3JeJEKB43aYYWv8gk2UhdU6BWuEQfCg5pBlTdBMNA',
    TAB_NAME: 'Cutting',
    RANGE: 'A1:Z',
  },
  second: {
    SHEET_ID: '1fKSwGBIpzWEFk566WRQ4bzQ0anJlmasoY8TwrTLQHXI',
    TAB_NAME: 'JobOrder',
    RANGE: 'A1:ZZZ', // ⬅️ increased
    lotKey: 'Lot Number',
  },
  cuttingScans: {
    SHEET_ID: '1UU9P1IOjuUYpm3Ojx06V5L-r6K2QRb4mpFQmlGblgDA',
    TAB_NAME: 'CuttingScanss',
    RANGE: 'A1:C',
  },
};


/* =======================
   Utility helpers
======================= */
const buildSheetsUrl = (sheetId, tabName, range, apiKey) => {
  const encodedRange = encodeURIComponent(`${tabName}!${range}`);
  return `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodedRange}?key=${apiKey}`;
};
// Material Status from Challan History
const getMaterialStatus = (row) => {
  const hist = getChallanHistoryFromRow(row);
  if (!hist.length) return ''; // nothing generated yet
  const anyUnreceived = hist.some(e => !e?.receivedDate);
  return anyUnreceived ? 'Pending' : 'Material Received';
};
const getembroiderystatus = (row) => {
  const histo = getChallanHistoryFromRow(row);
  if (!histo.length) return ''; // nothing generated yet
  const anyCompleted = histo.some(e => !e?.embCompleted);
  return anyCompleted ? 'Pending' : 'Complete Emb';
};
const getChallanCountForLot = (lotNumber, challanHistory) => {
  const baseNumber = 'CH-EMB-'; // Your base challan number prefix
  let count = 0;

  challanHistory.forEach(entry => {
    if (entry.number && entry.number.startsWith(baseNumber)) {
      count++;
    }
  });

  return count;
};
const loadImageAsBase64ForPdf = (url) => {
  return new Promise((resolve, reject) => {
    if (!url || typeof url !== 'string') {
      console.warn('⚠️ Invalid image URL:', url);
      return reject(new Error('Invalid URL'));
    }

    const cleanUrl = url.replace(/^https?:\/\//, '');
    const proxiedUrl = `https://images.weserv.nl/?url=${encodeURIComponent(cleanUrl)}`;

    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;

        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);

        const base64 = canvas.toDataURL('image/jpeg');
        resolve(base64);
      } catch (err) {
        console.error('❌ Canvas conversion error:', err);
        reject(err);
      }
    };

    img.onerror = () => {
      console.warn('⚠️ Image failed to load:', proxiedUrl);
      reject(new Error('Image load failed'));
    };

    img.src = proxiedUrl;
  });
};



const reserveChallanNo = async (series = 'CH-EMB-', zeroPad = 0) => {
  const res = await postJSON(APPSCRIPT_WEB_APP_URL, {
    action: 'reserveChallanNo',
    series,
    zeroPad,
  });
  if (res?.success && res?.challanNo) return res.challanNo;

  const now = new Date();
  return `CH-FB-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}-${Math.floor(Math.random() * 9000 + 1000)}`;
};
// === Challan History helpers (reuse your normalize + parseNum) ===
const parseDateLoose = (s) => {
  if (!s) return null;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
};
// --- NEW: Set/Clear challan receivedDate (ISO) ---
// - const setChallanReceivedDate = async ({ lotNumber, challanNumber, setNow }) => {
const setChallanReceivedDate = async ({ lotNumber, challanNumber, historyIndex, setNow }) => {
  const payload = {
    action: 'setChallanReceivedDate',
    lotNumber,
    challanNumber,
    historyIndex,                // <— NEW
    receivedDate: setNow ? new Date().toISOString() : '', // set or clear
  };
  return postJSON(APPSCRIPT_WEB_APP_URL, payload);
};
// --- NEW: per-challan Emb status (completed / not)
const setChallanEmbStatus = async ({ lotNumber, challanNumber, historyIndex, embCompleted }) => {
  const payload = {
    action: 'setChallanEmbStatus',
    lotNumber,
    challanNumber,
    historyIndex,      // prefer exact index we computed in UI
    embCompleted: !!embCompleted
  };
  return postJSON(APPSCRIPT_WEB_APP_URL, payload);
};
const requestNotificationPermission = async () => {
  if (!('Notification' in window)) {
    console.log('This browser does not support notifications');
    return false;
  }

  if (Notification.permission === 'granted') {
    return true;
  }

  const permission = await Notification.requestPermission();
  return permission === 'granted';
};

// Create a service worker registration (add this to your main app file or public folder)
const registerServiceWorker = async () => {
  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      console.log('SW registered: ', registration);
    } catch (registrationError) {
      console.log('SW registration failed: ', registrationError);
    }
  }
};

// --- NEW: mark the JobOrder row as Completed (true) by Lot Number ---
// const setLotCompleted = async ({ lotNumber, completed = true }) => {
//   const payload = {
//     action: 'setLotCompleted',
//     lotNumber,
//     completed, // boolean
//   };
//   return postJSON(APPSCRIPT_WEB_APP_URL, payload);
// };

const fmtDate = (s) => {
  const d = parseDateLoose(s);
  if (!d) return String(s || '');
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(d);
};

const getChallanHistoryFromRow = (row) => {
  const key = findColumnKey(row, ['Challan History JSON', 'Challan History']);
  if (!key) return [];
  const raw = row[key];
  if (!raw || typeof raw !== 'string') return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
};


const rowsToObjects = (values = []) => {
  if (!values?.length) return [];
  const [rawHeaders, ...rows] = values;

  const seen = new Set();
  const keys = rawHeaders.map((h, idx) => {
    let base = String(h || '').trim();
    if (!base) base = `Column ${idx + 1}`;
    const low = base.toLowerCase();
    if (low === 'date') base = 'Challan Date';
    if (low === 'submitted by') base = 'Challan Submitted By';

    let candidate = base;
    let n = 2;
    while (seen.has(candidate)) candidate = `${base} (${n++})`;
    seen.add(candidate);
    return candidate;
  });

  return rows.map((row) => {
    const o = {};
    keys.forEach((k, i) => (o[k] = row[i] ?? ''));
    return o;
  });
};

const normalizeHeader = (s = '') => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const normalizeLot = (v) => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]+/g, '').trim();
const normalizeShade = (s) => String(s ?? '').trim().replace(/\s+/g, ' ').toUpperCase();

const findColumnKey = (rowObj, desiredKeyCandidates = []) => {
  const keys = Object.keys(rowObj || {});
  if (!keys.length) return null;

  for (const cand of desiredKeyCandidates) if (Object.prototype.hasOwnProperty.call(rowObj, cand)) return cand;

  const normMap = new Map(keys.map((k) => [normalizeHeader(k), k]));
  for (const cand of desiredKeyCandidates) {
    const n = normalizeHeader(cand);
    if (normMap.has(n)) return normMap.get(n);
  }

  for (const k of keys) if (/\blot\b/.test(normalizeHeader(k))) return k;
  return null;
};

const debounce = (fn, wait = 300) => {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
};

const toCSV = (rows, headers) => {
  const escape = (v) => {
    const s = String(v ?? '');
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const head = headers.map(escape).join(',');
  const body = rows.map((r) => headers.map((h) => escape(r[h])).join(',')).join('\n');
  return `${head}\n${body}`;
};

const download = (filename, text) => {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

const COLS_KEY = 'mh-ec-visible-cols';
const BORDERS_KEY = 'mh-ec-borders';

const arrayBufferToBase64 = (buf) => {
  let binary = '';
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
};

const pickDefaultVisibleColumns = (allCols = []) => {
  // Your desired columns in order of priority
  const desiredColumns = [
    'Lot No.',
    'Fabric',
    'Brand',
    'Garment Type',
    'Style',
    // Note: 'Pending Challan Shades', 'Pending Qty', 'Generated Challan Qty', 
    // 'Material Status', 'Embroidery Status', 'Challan History', 'Challan', 'Job Order'
    // are special columns added in the table render, not from the data source
  ];

  // Create a map of normalized headers to actual column names
  const headerMap = new Map();
  allCols.forEach(col => {
    headerMap.set(normalizeHeader(col), col);
  });

  // Try to find your desired columns by normalizing and matching
  const foundColumns = [];

  // First, look for exact matches or close matches
  desiredColumns.forEach(desiredCol => {
    const normalizedDesired = normalizeHeader(desiredCol);

    // Try exact match first
    if (headerMap.has(normalizedDesired)) {
      foundColumns.push(headerMap.get(normalizedDesired));
      headerMap.delete(normalizedDesired); // Remove to avoid duplicates
    } else {
      // Try partial matching
      for (const [normKey, actualCol] of headerMap.entries()) {
        if (normKey.includes(normalizedDesired) ||
          normalizedDesired.includes(normKey) ||
          // Common variations
          (desiredCol === 'Lot No.' && (normKey.includes('lot') && !normKey.includes('Lot Number'))) ||
          (desiredCol === 'Garment Type' && (normKey.includes('garment') || normKey.includes('gmt'))) ||
          (desiredCol === 'Brand' && (normKey.includes('brand') || normKey.includes('buyer'))) ||
          (desiredCol === 'Fabric' && normKey.includes('fabric')) ||
          (desiredCol === 'Style' && normKey.includes('style'))) {
          foundColumns.push(actualCol);
          headerMap.delete(normKey);
          break;
        }
      }
    }
  });

  // If we couldn't find some columns, try the old pattern matching as fallback
  if (foundColumns.length < 3) {
    const groups = [
      { id: 'job', pats: ['job order', 'joborder', 'job no', 'jo no', 'job#', 'job'] },
      { id: 'lot', pats: ['lot number', 'lot no', 'Lot Number'] },
      { id: 'party', pats: ['party name', 'party', 'buyer', 'customer'] },
      { id: 'style', pats: ['style', 'style no', 'style name'] },
      { id: 'emb', pats: ['emb', 'embroidery', 'design name', 'design'] },
      { id: 'embd', pats: ['emb details', 'embroidery details', 'design details'] },
      { id: 'fabric', pats: ['fabric'] },
      { id: 'size', pats: ['size', 'sizes'] },
      { id: 'qty', pats: ['total qty', 'total quantity', 'quantity', 'qty', 'pcs', 'pieces'] },
      { id: 'remarks', pats: ['remarks', 'note', 'notes'] },
    ];

    const wanted = new Set();
    const res = [];

    const matchCol = (col) => {
      const n = normalizeHeader(col);
      return groups.find((g) => g.pats.some((p) => n.includes(p)));
    };

    for (const col of allCols) {
      const m = matchCol(col);
      if (m && !wanted.has(m.id)) {
        wanted.add(m.id);
        res.push(col);
      }
    }

    // Merge with found columns, avoiding duplicates
    const merged = [...new Set([...foundColumns, ...res])];

    if (merged.length < 5) return allCols.slice(0, Math.min(8, allCols.length));
    return merged;
  }

  return foundColumns;
};

/** Parse Cutting sheet to find lots + items (shade + qty) */
const parseCuttingSheet = (values = []) => {
  const lots = new Set();
  const itemsByLot = {};
  let currentLot = null;

  const norm = (s) => String(s || '').trim();
  const ic = (s) => norm(s).toLowerCase();

  for (let r = 0; r < values.length; r++) {
    const row = values[r] || [];
    for (let c = 0; c < row.length; c++) {
      const cell = norm(row[c]);
      if (!cell) continue;
      if (/cutting\s*matrix/i.test(cell) && /lot/i.test(cell)) {
        const m = cell.match(/lot[^0-9a-z]*([0-9a-z\-]+)/i);
        if (m && m[1]) {
          currentLot = normalizeLot(m[1]);
          if (currentLot) lots.add(currentLot);
        }
      }
      if (/^lot\s*number[:\s]*$/i.test(cell)) {
        const next = norm(row[c + 1]);
        const cand = normalizeLot(next);
        if (cand) {
          currentLot = cand;
          lots.add(cand);
        }
      }
    }

    const lowerRow = row.map(ic);
    const colorCol = lowerRow.findIndex((s) =>
      s === 'color' || s === 'colour' || s === 'shade' || s === 'shade color' || s === 'shade colour'
    );
    const tableCol = lowerRow.findIndex((s) =>
      s === 'cutting table' || s === 'table' || s === 'table no' || s === 'table no.' || s === 'table #' || s === 'tbl'
    );
    const totalCol = lowerRow.findIndex((s) =>
      /total\s*pcs/.test(s) || s === 'total' || s === 'total qty' || s === 'qty total'
    );

    if (colorCol !== -1 && totalCol !== -1 && currentLot) {
      let k = r + 1;
      let rowIdx = 1;
      while (k < values.length) {
        const prow = values[k] || [];
        if (!prow.some((x) => norm(x))) break;
        if (/^total$/i.test(norm(prow[0]))) break;

        const shade = norm(prow[colorCol]);
        const qtyRaw = norm(prow[totalCol]);
        const tableNoVal = tableCol !== -1 ? norm(prow[tableCol]) : '';
        if (shade) {
          const qty = Number(String(qtyRaw).replace(/,/g, '')) || 0;
          const tableNo = tableNoVal || String(rowIdx);
          if (!itemsByLot[currentLot]) itemsByLot[currentLot] = [];
          itemsByLot[currentLot].push({ shade, qty, tableNo });
          rowIdx++;
        }
        k++;
      }
    }
  }
  lots.delete('');
  return { lots, itemsByLot };
};
// --- NEW: merge helper to preserve previous challans for a lot ---
const getExistingChallanAggregateForLot = (lot, allRows) => {
  const parseNum = (v) => {
    if (v == null) return 0;
    const n = Number(String(v).toString().replace(/,/g, '').trim());
    return Number.isFinite(n) ? n : 0;
  };
  const L = normalizeLot(lot);
  if (!L) return { items: [], totalQty: 0, completeLot: false };

  // Resolve column names robustly
  const sample = allRows[0] || {};
  const keys = Object.keys(sample);
  const byNorm = new Map(keys.map(k => [normalizeHeader(k), k]));

  const lotKey =
    byNorm.get('lot number') || byNorm.get('lot no') || byNorm.get('lot') || 'Lot Number';
  const itemsKey =
    byNorm.get('challan items json') || byNorm.get('challan items') || 'Challan Items JSON';
  const totalKey =
    byNorm.get('challan total qty') || byNorm.get('challan total quantity') || 'Challan Total Qty';
  const completeKey =
    byNorm.get('challan complete lot') || byNorm.get('challan complete') || 'Challan Complete Lot';

  const aggMap = {}; // shade -> qty
  let total = 0;
  let complete = false;

  for (const r of allRows) {
    if (normalizeLot(r[lotKey]) !== L) continue;

    // total
    total += parseNum(r[totalKey]);

    // complete flag
    const c = String(r[completeKey] ?? '').trim().toLowerCase();
    if (c === 'true' || c === 'yes' || c === 'y' || c === '1') complete = true;

    // items json (merge per-shade)
    const j = r[itemsKey];
    if (j && typeof j === 'string') {
      try {
        const parsed = JSON.parse(j);
        const items = Array.isArray(parsed?.items) ? parsed.items : [];
        for (const it of items) {
          const shadeK = normalizeShade(it?.shade || '');
          const q = parseNum(it?.qty);
          if (!shadeK || q <= 0) continue;
          aggMap[shadeK] = (aggMap[shadeK] || 0) + q;
        }
      } catch (_) {
      }
    }
  }

  const items = Object.entries(aggMap).map(([shade, qty]) => ({ shade, qty }));
  return { items, totalQty: total, completeLot: complete };
};



/* =======================
   Main Component
======================= */
const EmbroideryChallan = () => {
  const [matchedRows, setMatchedRows] = useState([]);
  const [displayRows, setDisplayRows] = useState([]);
  const [columns, setColumns] = useState([]);
  const [visibleCols, setVisibleCols] = useState([]);
  // Challan History dialog
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyRow, setHistoryRow] = useState(null);
  const [markingLotComplete, setMarkingLotComplete] = useState(false);



  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const openHistoryDialog = (row) => { setHistoryRow(row); setHistoryOpen(true); };
  const closeHistoryDialog = () => { setHistoryOpen(false); setHistoryRow(null); };

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [markingEmbId, setMarkingEmbId] = useState(null);
  // Add this to your component's state
  const [browserNotificationsEnabled, setBrowserNotificationsEnabled] = useState(false);
  const [jobOrderDialogOpen, setJobOrderDialogOpen] = useState(false);
  const [selectedJobOrder, setSelectedJobOrder] = useState(null);
  const openJobOrderDialog = (row) => {
    console.log('Opening job order dialog for lot:', getLotFromRow(row));
    setSelectedJobOrder(row);
    setJobOrderDialogOpen(true);
  };

  // Add this function to close the Job Order dialog
  const closeJobOrderDialog = () => {
    setJobOrderDialogOpen(false);
    setSelectedJobOrder(null);
  };



  const [query, setQuery] = useState('');
  const [matFilter, setMatFilter] = useState('ALL');
  const [embFilter, setEmbFilter] = useState('ALL');
  const [lotFilter, setLotFilter] = useState('ALL');
  const [fabricFilter, setFabricFilter] = useState('ALL');
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [garmentFilter, setGarmentFilter] = useState('ALL');
  const [styleFilter, setStyleFilter] = useState('ALL');
  const [lotViewFilter, setLotViewFilter] = useState('PENDING');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(40);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [audio, setAudio] = useState(null);

  const [colMgrOpen, setColMgrOpen] = useState(false);
  const [colMgrSearch, setColMgrSearch] = useState('');
  const [markingReceivedId, setMarkingReceivedId] = useState(null);

  const [showBorders, setShowBorders] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(BORDERS_KEY) || 'true');
    } catch {
      return true;
    }
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [modalRow, setModalRow] = useState(null);
  const [items, setItems] = useState([{ shade: '', qty: '' }]);
  const [completeLot, setCompleteLot] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);

  const [cuttingItemsByLot, setCuttingItemsByLot] = useState({});

  // NEW: Generated challan qty (TOTAL) and PER-SHADE by lot, plus completeLot flags
  const [generatedByLotTotal, setGeneratedByLotTotal] = useState({});      // { [lot]: number }
  const [generatedByLotShade, setGeneratedByLotShade] = useState({});      // { [lot]: { [SHADE]: number } }
  const [completeLotByLot, setCompleteLotByLot] = useState({});            // { [lot]: boolean }
  const [cuttingDates, setCuttingDates] = useState({});                    // { [lot]: string (timestamp) }

  const urls = useMemo(
    () => ({
      cutting: buildSheetsUrl(SOURCES.cutting.SHEET_ID, SOURCES.cutting.TAB_NAME, SOURCES.cutting.RANGE, API_KEY),
      second: buildSheetsUrl(SOURCES.second.SHEET_ID, SOURCES.second.TAB_NAME, SOURCES.second.RANGE, API_KEY),
      cuttingScans: buildSheetsUrl(SOURCES.cuttingScans.SHEET_ID, SOURCES.cuttingScans.TAB_NAME, SOURCES.cuttingScans.RANGE, API_KEY),
    }),
    []
  );

  // ===== HELPERS: cutting + pending + generated =====
  const getLotFromRow = (row) =>
    normalizeLot(String(row['Lot Number'] ?? row['Lot No.'] ?? row['Lot'] ?? ''));

  const getPositiveQtyItemsForLot = (rowOrLot) => {
    const lot = typeof rowOrLot === 'string' ? normalizeLot(rowOrLot) : getLotFromRow(rowOrLot);
    const items = cuttingItemsByLot[lot] || [];
    return items
      .map((it) => ({
        shade: String(it.shade || '').trim(),
        qty: Number(it.qty) || 0,
        tableNo: String(it.tableNo || '').trim(),
      }))
      .filter((it) => it.qty > 0);
  };

  const getCuttingTotalQty = (rowOrLot) =>
    getPositiveQtyItemsForLot(rowOrLot).reduce((s, it) => s + it.qty, 0);

  const getLotGeneratedQtyTotal = (rowOrLot) => {
    const lot = typeof rowOrLot === 'string' ? normalizeLot(rowOrLot) : getLotFromRow(rowOrLot);
    return Number(generatedByLotTotal[lot] || 0);
  };

  const isLotMarkedComplete = (rowOrLot) => {
    const lot = typeof rowOrLot === 'string' ? normalizeLot(rowOrLot) : getLotFromRow(rowOrLot);
    return !!completeLotByLot[lot];
  };

  // Compute remaining per shade (Cutting − Generated per-shade), zero-clamped.
  const getRemainingItemsForLot = (rowOrLot) => {
    const lot = typeof rowOrLot === 'string' ? normalizeLot(rowOrLot) : getLotFromRow(rowOrLot);

    // If lot is marked complete, no remaining items
    if (isLotMarkedComplete(lot)) return [];

    const cutting = getPositiveQtyItemsForLot(lot);
    const genMap = generatedByLotShade[lot] || {};

    // If no cutting data but we have expected shades from job order
    if (cutting.length === 0) {
      const row = typeof rowOrLot === 'object' ? rowOrLot : matchedRows.find(r => getLotFromRow(r) === lot);
      const expectedShades = getShadeListFromRow(row);
      const missingShades = expectedShades.filter(shade =>
        !genMap[shade] || Number(genMap[shade]) <= 0
      );

      return missingShades.map(shade => ({ shade, qty: 1 })); // Default qty of 1 for missing shades
    }

    // Normal case: cutting data available
    const cuttingMap = {};
    for (const { shade, qty, tableNo } of cutting) {
      const key = normalizeShade(shade);
      if (!cuttingMap[key]) {
        cuttingMap[key] = { qty: 0, tableNo: tableNo || '' };
      }
      cuttingMap[key].qty += qty;
      if (tableNo && !cuttingMap[key].tableNo) {
        cuttingMap[key].tableNo = tableNo;
      }
    }

    const remaining = [];
    for (const key of Object.keys(cuttingMap)) {
      const cutQty = cuttingMap[key].qty;
      const genQty = Number(genMap[key] || 0);
      const rem = Math.max(0, cutQty - genQty);
      if (rem > 0) {
        remaining.push({
          shade: key,
          qty: rem,
          tableNo: cuttingMap[key].tableNo || '',
        });
      }
    }

    return remaining;
  };
  // Pull expected shade names from the JobOrder row's Shade/Color cell (comma-separated)
  const getShadeListFromRow = (row) => {
    if (!row) return [];
    // best-effort: find a Shade / Color column
    const key = findColumnKey(row, ['Shade', 'Shades', 'Color', 'Colour', 'Shade Color', 'Shade/Color']);
    let raw = key ? row[key] : '';

    // Fallback: scan any column whose header mentions shade/color
    if (!raw) {
      const k = Object.keys(row || {}).find((h) => /shade|color|colour/i.test(h));
      raw = k ? row[k] : '';
    }

    if (!raw) return [];
    return String(raw)
      .split(/[,|/]+/g)
      .map((s) => normalizeShade(s))
      .filter(Boolean);
  };


  const getCancelledShadesSet = (lot) => {
    const rawItems = cuttingItemsByLot[lot] || [];
    if (!rawItems.length) return new Set();
    const totals = {};
    for (const it of rawItems) {
      const k = normalizeShade(it.shade);
      if (!k) continue;
      totals[k] = (totals[k] || 0) + (Number(it.qty) || 0);
    }
    const cancelled = new Set();
    for (const [k, tot] of Object.entries(totals)) {
      if (tot <= 0) cancelled.add(k);
    }
    return cancelled;
  };

  // For display: which shades (from the job row list) are not yet generated at all
  const getMissingShadesFromRowAgainstGenerated = (rowOrLot) => {
    const lot = typeof rowOrLot === 'string' ? normalizeLot(rowOrLot) : normalizeLot(getLotFromRow(rowOrLot));
    const expected = Array.isArray(rowOrLot) ? rowOrLot : getShadeListFromRow(rowOrLot);
    const cancelled = getCancelledShadesSet(lot);
    const genMap = generatedByLotShade[lot] || {};
    const missing = [];
    for (const sh of expected) {
      if (cancelled.has(sh)) continue;
      if (!genMap[sh] || Number(genMap[sh]) <= 0) missing.push(sh);
    }
    return missing;
  };

  // Status: "Completed" when Cutting shades/qty == JSON (generated) shades/qty; else "Pending".
  const getLotStatus = (rowOrLot) => {
    const lot = typeof rowOrLot === 'string' ? normalizeLot(rowOrLot) : getLotFromRow(rowOrLot);

    // Explicit complete → Completed
    if (isLotMarkedComplete(lot)) return 'Completed';

    const { set: expectedShades, fromCutting } = getExpectedShadesUnion(rowOrLot);
    const genMap = generatedByLotShade[lot] || {};

    // If we truly have no expectations and nothing generated, don't show status
    if (expectedShades.size === 0 && Object.keys(genMap).length === 0) return '';

    // Rule A: for shades that Cutting specifies with qty, Generated must match that exact qty
    for (const shade of Object.keys(fromCutting)) {
      if (Number(genMap[shade] || 0) !== Number(fromCutting[shade] || 0)) return 'Pending';
    }

    // Rule B: for shades coming only from the row (no Cutting qty), they must exist (>0) in Generated
    for (const shade of expectedShades) {
      if (!fromCutting[shade]) {
        if (!genMap[shade] || Number(genMap[shade]) <= 0) return 'Pending';
      }
    }

    // Rule C: no extra positive shades in Generated beyond what we expected
    for (const shade of Object.keys(genMap)) {
      if (!expectedShades.has(shade) && Number(genMap[shade] || 0) > 0) return 'Pending';
    }

    return 'Completed';
  };

  const getExpectedShadesUnion = (rowOrLot) => {
    const lot = typeof rowOrLot === 'string' ? normalizeLot(rowOrLot) : getLotFromRow(rowOrLot);

    // Cutting map: shade -> required qty
    const cuttingMap = {};
    for (const { shade, qty } of getPositiveQtyItemsForLot(lot)) {
      const k = normalizeShade(shade);
      const q = Number(qty) || 0;
      if (k && q > 0) cuttingMap[k] = (cuttingMap[k] || 0) + q;
    }

    // Row shades: only presence required (>0), excluding cancelled 0-qty shades
    const cancelled = getCancelledShadesSet(lot);
    const rowShades = typeof rowOrLot === 'object'
      ? getShadeListFromRow(rowOrLot).filter((sh) => !cancelled.has(sh))
      : [];
    const expSet = new Set([...Object.keys(cuttingMap), ...rowShades]);

    return { set: expSet, fromCutting: cuttingMap };
  };


  const getLotPendingQtyNumber = (rowOrLot) =>
    getRemainingItemsForLot(rowOrLot).reduce((s, it) => s + it.qty, 0);

  const getLotPendingQtyDisplay = (row) => {
    const n = getLotPendingQtyNumber(row);
    return n > 0 ? n.toLocaleString('en-IN') : null;
  };

  const getLotPendingShadesDisplay = (row) => {
    if (isLotMarkedComplete(row)) return null;
    // First try Cutting-vs-Generated remainder
    const rem = getRemainingItemsForLot(row);
    if (rem.length) {
      const shades = [...new Set(rem.map((it) => it.shade))];
      return shades.length ? shades.join(', ') : null;
    }
    // Fallback: if Cutting didn’t help, show shades from the row that are not yet generated at all (excluding 0-qty cancelled shades)
    const missing = getMissingShadesFromRowAgainstGenerated(row);
    return missing.length ? missing.join(', ') : null;
  };


  // ===== JobOrder aggregation (total, per shade, completeLot) =====
  const parseNum = (v) => {
    if (v == null) return 0;
    const n = Number(String(v).toString().replace(/,/g, '').trim());
    return Number.isFinite(n) ? n : 0;
  };

  const buildGeneratedMapsFromJobOrder = (rows, lotKeyName) => {
    const keys = rows.length ? Object.keys(rows[0]) : [];
    const headerByNorm = new Map(keys.map((k) => [normalizeHeader(k), k]));

    const challanTotalKey =
      headerByNorm.get('challan total qty') ||
      headerByNorm.get('challan total quantity') ||
      'Challan Total Qty';

    const challanItemsJSONKey =
      headerByNorm.get('challan items json') ||
      headerByNorm.get('challan items') ||
      'Challan Items JSON';

    const challanHistoryKey =
      headerByNorm.get('challan history json') ||
      headerByNorm.get('challan history') ||
      'Challan History JSON';

    const challanCompleteKey =
      headerByNorm.get('challan complete lot') ||
      headerByNorm.get('challan complete') ||
      'Challan Complete Lot';

    const totalByLot = {};
    const shadeByLot = {};   // { lot: { SHADE: qty } }
    const completeByLot = {};

    for (const r of rows) {
      const lot = normalizeLot(r[lotKeyName]);
      if (!lot) continue;

      // Total
      const t = parseNum(r[challanTotalKey]);
      if (t > 0) totalByLot[lot] = (totalByLot[lot] || 0) + t;

      // Complete-Lot flag
      const compRaw = String(r[challanCompleteKey] ?? '').trim().toLowerCase();
      const comp =
        compRaw === 'true' ||
        compRaw === 'yes' ||
        compRaw === 'y' ||
        compRaw === '1';
      if (comp) completeByLot[lot] = true;

      // Primary: Parse per-shade from Challan History JSON (accumulates ALL challans)
      const h = r[challanHistoryKey];
      let hasHistoryItems = false;
      if (h && typeof h === 'string') {
        try {
          const histArr = JSON.parse(h);
          if (Array.isArray(histArr)) {
            for (const entry of histArr) {
              if (entry?.completeLot) completeByLot[lot] = true;
              const items = Array.isArray(entry?.items) ? entry.items : [];
              for (const it of items) {
                const shadeKey = normalizeShade(it?.shade || '');
                const qty = parseNum(it?.qty);
                if (!shadeKey || qty <= 0) continue;
                if (!shadeByLot[lot]) shadeByLot[lot] = {};
                shadeByLot[lot][shadeKey] = (shadeByLot[lot][shadeKey] || 0) + qty;
                hasHistoryItems = true;
              }
            }
          }
        } catch { }
      }

      // Fallback: Parse Challan Items JSON only if history did not yield per-shade items
      if (!hasHistoryItems) {
        const j = r[challanItemsJSONKey];
        if (j && typeof j === 'string') {
          try {
            const parsed = JSON.parse(j);
            if (parsed?.completeLot) completeByLot[lot] = true;
            const items = Array.isArray(parsed?.items) ? parsed.items : [];
            for (const it of items) {
              const shadeKey = normalizeShade(it?.shade || '');
              const qty = parseNum(it?.qty);
              if (!shadeKey || qty <= 0) continue;
              if (!shadeByLot[lot]) shadeByLot[lot] = {};
              shadeByLot[lot][shadeKey] = (shadeByLot[lot][shadeKey] || 0) + qty;
            }
          } catch {
            // ignore malformed JSON
          }
        }
      }
    }

    return { totalByLot, shadeByLot, completeByLot };
  };


  const fetchBoth = async () => {
    try {
      setLoading(true);
      setError('');
      setMatchedRows([]);
      setDisplayRows([]);
      setColumns([]);
      setPage(1);

      const [resCut, resSec, resScans] = await Promise.all([
        fetchSheetsWithRetry(urls.cutting, 'mh_cache_emb_cutting'),
        fetchSheetsWithRetry(urls.second, 'mh_cache_emb_second'),
        fetchSheetsWithRetry(urls.cuttingScans, 'mh_cache_emb_scans').catch(() => ({ values: [] })),
      ]);

      if (resCut?.error) throw new Error(resCut.error.message || 'Cutting fetch error');
      if (resSec?.error) throw new Error(resSec.error.message || 'JobOrder fetch error');

      const cuttingVals = resCut.values || [];
      const sec = rowsToObjects(resSec.values);
      const scansVals = resScans?.values || [];

      const scanMap = {};
      if (scansVals.length > 1) {
        const headers = scansVals[0];
        const lotIdx = headers.findIndex((h) => String(h).trim().toLowerCase() === 'lot number');
        const timeIdx = headers.findIndex((h) => String(h).trim().toLowerCase() === 'timestamp');
        if (lotIdx !== -1 && timeIdx !== -1) {
          for (let i = 1; i < scansVals.length; i++) {
            const row = scansVals[i];
            const lot = normalizeLot(row[lotIdx]);
            const time = row[timeIdx];
            if (lot && time) {
              scanMap[lot] = time;
            }
          }
        }
      }
      setCuttingDates(scanMap);

      if (!cuttingVals.length) throw new Error('Cutting sheet returned no rows.');
      if (!sec.length) throw new Error('JobOrder returned no rows.');

      const secKey = findColumnKey(sec[0], [SOURCES.second.lotKey]);
      const embKey = findColumnKey(sec[0], ['Emb', 'Embroidery', 'Design', 'Design Name']);
      if (!secKey) throw new Error(`Could not find JobOrder lot column (${SOURCES.second.lotKey}).`);

      // Build Generated maps BEFORE filtering (use entire JobOrder to be safe)
      const { totalByLot, shadeByLot, completeByLot } = buildGeneratedMapsFromJobOrder(sec, secKey);
      setGeneratedByLotTotal(totalByLot);
      setGeneratedByLotShade(shadeByLot);
      setCompleteLotByLot(completeByLot);

      const { lots, itemsByLot } = parseCuttingSheet(cuttingVals);
      setCuttingItemsByLot(itemsByLot);

      const isNAish = (v) => {
        const s = String(v ?? '').trim().toLowerCase();
        return !s || s === 'na' || s === 'n/a' || s === '-' || s === 'not applicable';
      };

      const filtered = sec.filter((r) => {
        const lotOk = (() => {
          const v = normalizeLot(r[secKey]);
          return v && lots.has(v);
        })();
        if (!lotOk) return false;
        if (!embKey) return true;
        return !isNAish(r[embKey]);
      });

      const hiddenCols = new Set([
        'Direct Stitching',
        'Submitted By',
        'Image URL',
        'Printing',
        'Printing Details',
        'Challan Date',
        'Challan Submitted By',
      ]);

      const allCols = filtered.length ? Object.keys(filtered[0]).filter((c) => !hiddenCols.has(c)) : [];
      setColumns(allCols);

      const saved = (() => {
        try {
          return JSON.parse(localStorage.getItem(COLS_KEY) || 'null');
        } catch {
          return null;
        }
      })();
      const safeVisible = Array.isArray(saved) ? saved.filter((c) => allCols.includes(c)) : pickDefaultVisibleColumns(allCols);

      setVisibleCols(safeVisible);
      setMatchedRows(filtered);
    } catch (e) {
      setError(e.message || 'Failed to fetch');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBoth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urls.cutting, urls.second]);
  useEffect(() => {
    const initNotifications = async () => {
      const hasPermission = await requestNotificationPermission();
      setBrowserNotificationsEnabled(hasPermission);

      // Register service worker for background notifications
      if ('serviceWorker' in navigator) {
        registerServiceWorker();
      }
    };

    initNotifications();
  }, []);

  // ===== stats memoization for dashboard metrics (updates dynamically with active filters) =====
  const stats = useMemo(() => {
    let totalPendingQty = 0;
    let pendingEmbCount = 0;
    let completedEmbCount = 0;
    let pendingMatCount = 0;
    let receivedMatCount = 0;

    displayRows.forEach((row) => {
      totalPendingQty += getLotPendingQtyNumber(row) || 0;

      const emb = getembroiderystatus(row);
      if (emb === 'Complete Emb') {
        completedEmbCount++;
      } else if (emb === 'Pending') {
        pendingEmbCount++;
      }

      const mat = getMaterialStatus(row);
      if (mat === 'Material Received') {
        receivedMatCount++;
      } else if (mat === 'Pending') {
        pendingMatCount++;
      }
    });

    return {
      totalPendingQty,
      pendingEmbCount,
      completedEmbCount,
      pendingMatCount,
      receivedMatCount,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayRows, cuttingItemsByLot, generatedByLotTotal, generatedByLotShade, completeLotByLot]);

  const getRowFieldVal = (row, candidates) => {
    const key = findColumnKey(row, candidates);
    return key ? String(row[key] ?? '').trim() : '';
  };

  const isLotFullyCompleted = (row) => {
    const materialStatus = getMaterialStatus(row);
    const embroideryStatus = getembroiderystatus(row);
    const pendingShades = getLotPendingShadesDisplay(row);
    const pendingQty = getLotPendingQtyNumber(row);
    const shadesStr = String(pendingShades || '').trim();
    const hasPendingShade = shadesStr !== '' && shadesStr !== '—' && shadesStr !== '-';

    return (
      embroideryStatus === 'Complete Emb' &&
      materialStatus === 'Material Received' &&
      !hasPendingShade &&
      pendingQty <= 0
    );
  };

  const matchesLotView = (row) => {
    if (lotViewFilter === 'ALL') return true;
    const done = isLotFullyCompleted(row);
    return lotViewFilter === 'COMPLETED' ? done : !done;
  };

  // Base rows scoped by Challan View (Pending by default, or Completed / All)
  const activeBaseRows = useMemo(() => {
    return matchedRows.filter((row) => matchesLotView(row));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchedRows, lotViewFilter, cuttingItemsByLot, generatedByLotTotal, generatedByLotShade, completeLotByLot]);

  // Dynamic cascading filter options: each dropdown reflects the space of the other active filters
  const filterOptions = useMemo(() => {
    const matchesOtherFilters = (row, excludeKey) => {
      if (query.trim()) {
        const needle = query.toLowerCase();
        const cols = visibleCols.length ? visibleCols : columns;
        if (!cols.some((c) => String(row[c] ?? '').toLowerCase().includes(needle))) return false;
      }
      if (excludeKey !== 'lot' && lotFilter !== 'ALL' && getLotFromRow(row) !== lotFilter) return false;
      if (excludeKey !== 'fabric' && fabricFilter !== 'ALL' && getRowFieldVal(row, ['Fabric', 'FABRIC']) !== fabricFilter) return false;
      if (excludeKey !== 'brand' && brandFilter !== 'ALL' && getRowFieldVal(row, ['Brand', 'BRAND']) !== brandFilter) return false;
      if (excludeKey !== 'garment' && garmentFilter !== 'ALL' && getRowFieldVal(row, ['Garment Type', 'Garment']) !== garmentFilter) return false;
      if (excludeKey !== 'style' && styleFilter !== 'ALL' && getRowFieldVal(row, ['Style', 'STYLE']) !== styleFilter) return false;
      if (excludeKey !== 'mat' && matFilter !== 'ALL') {
        const m = getMaterialStatus(row);
        if (matFilter === 'RECEIVED' && m !== 'Material Received') return false;
        if (matFilter === 'PENDING' && m !== 'Pending') return false;
      }
      if (excludeKey !== 'emb' && embFilter !== 'ALL') {
        const e = getembroiderystatus(row);
        if (embFilter === 'COMPLETED' && e !== 'Complete Emb') return false;
        if (embFilter === 'PENDING' && e !== 'Pending') return false;
      }
      return true;
    };

    const collectUnique = (excludeKey, extractor, currentVal) => {
      const s = new Set();
      activeBaseRows.forEach((row) => {
        if (!matchesOtherFilters(row, excludeKey)) return;
        const v = extractor(row);
        if (v && v !== '-' && v !== '—') s.add(v);
      });
      if (currentVal && currentVal !== 'ALL') s.add(currentVal);
      return Array.from(s).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    };

    return {
      lots: collectUnique('lot', (r) => getLotFromRow(r), lotFilter),
      fabrics: collectUnique('fabric', (r) => getRowFieldVal(r, ['Fabric', 'FABRIC']), fabricFilter),
      brands: collectUnique('brand', (r) => getRowFieldVal(r, ['Brand', 'BRAND']), brandFilter),
      garments: collectUnique('garment', (r) => getRowFieldVal(r, ['Garment Type', 'Garment']), garmentFilter),
      styles: collectUnique('style', (r) => getRowFieldVal(r, ['Style', 'STYLE']), styleFilter),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeBaseRows,
    query,
    lotFilter,
    fabricFilter,
    brandFilter,
    garmentFilter,
    styleFilter,
    matFilter,
    embFilter,
    columns,
    visibleCols,
  ]);

  const hasActiveFilters =
    query.trim() !== '' ||
    matFilter !== 'ALL' ||
    embFilter !== 'ALL' ||
    lotFilter !== 'ALL' ||
    fabricFilter !== 'ALL' ||
    brandFilter !== 'ALL' ||
    garmentFilter !== 'ALL' ||
    styleFilter !== 'ALL' ||
    lotViewFilter !== 'PENDING';

  const resetAllFilters = () => {
    setQuery('');
    setMatFilter('ALL');
    setEmbFilter('ALL');
    setLotFilter('ALL');
    setFabricFilter('ALL');
    setBrandFilter('ALL');
    setGarmentFilter('ALL');
    setStyleFilter('ALL');
    setLotViewFilter('PENDING');
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      const cols = visibleCols.length ? visibleCols : columns;
      let next = matchedRows;

      // Text search filter
      if (query.trim()) {
        const needle = query.toLowerCase();
        next = next.filter((row) =>
          cols.some((c) => String(row[c] ?? '').toLowerCase().includes(needle))
        );
      }

      // Lot Number filter
      if (lotFilter !== 'ALL') {
        next = next.filter((row) => getLotFromRow(row) === lotFilter);
      }

      // Fabric filter
      if (fabricFilter !== 'ALL') {
        next = next.filter((row) => getRowFieldVal(row, ['Fabric', 'FABRIC']) === fabricFilter);
      }

      // Brand filter
      if (brandFilter !== 'ALL') {
        next = next.filter((row) => getRowFieldVal(row, ['Brand', 'BRAND']) === brandFilter);
      }

      // Garment Type filter
      if (garmentFilter !== 'ALL') {
        next = next.filter((row) => getRowFieldVal(row, ['Garment Type', 'Garment']) === garmentFilter);
      }

      // Style filter
      if (styleFilter !== 'ALL') {
        next = next.filter((row) => getRowFieldVal(row, ['Style', 'STYLE']) === styleFilter);
      }

      // Dropdown Material filter
      if (matFilter !== 'ALL') {
        next = next.filter((row) => {
          const m = getMaterialStatus(row);
          if (matFilter === 'RECEIVED') return m === 'Material Received';
          if (matFilter === 'PENDING') return m === 'Pending';
          return true;
        });
      }

      // Dropdown Embroidery filter
      if (embFilter !== 'ALL') {
        next = next.filter((row) => {
          const e = getembroiderystatus(row);
          if (embFilter === 'COMPLETED') return e === 'Complete Emb';
          if (embFilter === 'PENDING') return e === 'Pending';
          return true;
        });
      }

      // Filter by Challan View: Pending Only (default), Completed Challans, or All
      next = next.filter((row) => matchesLotView(row));

      setPage(1);
      setDisplayRows(next);
    }, 150);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    query,
    matFilter,
    embFilter,
    lotFilter,
    fabricFilter,
    brandFilter,
    garmentFilter,
    styleFilter,
    lotViewFilter,
    matchedRows,
    columns,
    visibleCols,
    cuttingItemsByLot,
    generatedByLotTotal,
    generatedByLotShade,
    completeLotByLot,
  ]);

  const totalPages = Math.max(1, Math.ceil(displayRows.length / pageSize));
  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize;
    return displayRows.slice(start, start + pageSize);
  }, [displayRows, page, pageSize]);

  const renderCols = visibleCols.length ? visibleCols : columns;
  const exportCSV = () => {
    if (!displayRows.length) return;

    // Enhanced CSV data with Material Status and Embroidery Status
    const enhancedRows = displayRows.map(row => {
      const rowData = { ...row };

      // Add Material Status
      const materialStatus = getMaterialStatus(row);
      rowData['Material Status'] = materialStatus || '';

      // Add Embroidery Status
      const embroideryStatus = getembroiderystatus(row);
      rowData['Embroidery Status'] = embroideryStatus || '';

      // Add Pending Qty and Generated Qty for reference
      const pendingQty = getLotPendingQtyNumber(row);
      rowData['Pending Qty'] = pendingQty > 0 ? pendingQty : '';

      const generatedQty = getLotGeneratedQtyTotal(row);
      rowData['Generated Challan Qty'] = generatedQty > 0 ? generatedQty : '';

      return rowData;
    });

    // Include the new columns in the export
    const exportColumns = [...renderCols, 'Material Status', 'Embroidery Status', 'Pending Qty', 'Generated Challan Qty'];

    const csv = toCSV(enhancedRows, exportColumns);
    const ts = new Date().toISOString().split('T')[0];
    download(`challan_matches_${ts}.csv`, csv);
  };

  useEffect(() => {
    try {
      localStorage.setItem(BORDERS_KEY, JSON.stringify(showBorders));
    } catch { }
  }, [showBorders]);
  // Update the useEffect that creates notifications
  useEffect(() => {
    if (matchedRows.length > 0) {
      const pendingChallans = matchedRows.filter(row => {
        const pendingQty = getLotPendingQtyNumber(row);
        return pendingQty > 0 && !isLotMarkedComplete(row);
      });

      const newNotifications = pendingChallans.map(row => ({
        id: Date.now() + Math.random(),
        type: 'pending',
        message: `Pending challan for Lot ${getLotFromRow(row)}`,
        lot: getLotFromRow(row),
        rowData: row,
        timestamp: new Date(),
        read: false
      }));

      setNotifications(prev => {
        const existingLotIds = prev.map(n => n.lot);
        const uniqueNew = newNotifications.filter(n => !existingLotIds.includes(n.lot));

        if (uniqueNew.length > 0) {
          playNotificationSound('pending');

          // Show browser notifications for new pending challans
          uniqueNew.forEach(showBrowserNotification);
        }

        return [...prev, ...uniqueNew];
      });
    }
  }, [matchedRows]);
  useEffect(() => {
    let notificationCheckInterval;

    if (autoRefresh) {
      notificationCheckInterval = setInterval(() => {
        // This would ideally check with a backend API for new notifications
        // For now, we'll just use the existing logic
        fetchBoth();
      }, 5 * 60 * 1000); // Check every 5 minutes
    }

    return () => {
      if (notificationCheckInterval) clearInterval(notificationCheckInterval);
    };
  }, [autoRefresh]);
  useEffect(() => {
    const unread = notifications.filter(n => !n.read).length;
    setUnreadCount(unread);
  }, [notifications]);
  const markAllAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    setUnreadCount(0);
  };

  // Clear all notifications
  const clearNotifications = () => {
    setNotifications([]);
    setUnreadCount(0);
  };
  useEffect(() => {
    // Create audio element
    const newAudio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbVtfdJivrJBhNjVgodDbq2EcBStztvLInFMcACFvq+bQpG8iABxqouLJqXUkABdmmNvDq3slABRgk9W+sIUlAA5ajNC7tY0lAAhXh8u5uJIlAANVg8i2uZUlAABTgMW1u5YlAABRf8S0vZclAABQfsOzvpglAABPfcKyv5klAABOfMGxwJolAABNe8CwwZslAABMer+vwqAlAABLeb6uw6ElAABLeL2txKIlAABLd7ysxaMlAABLdruqxqQlAABLdbqpx6UlAABLdLmoyKUlAABLc7ioyaUlAABLc7eoysUlAABLcreny8YlAABLcbaozMYlAABLcbWpzccmAABLcbSpz8gmAABLcbOq0MkmAABLcbKq0comAABLcbGq0ssmAABLcbCq1MwmAABLca+q1c0mAABLca6q1s4mAABLca2q188mAABLcayq2NAmAABLcauq2dEmAABLcaqq2tImAABLcamq29MmAABLcaiq3NQmAABLcaeq3dUmAABLcaaq3tYmAABLcaWq39cmAABLcaSq4NgmAABLcaOq4dkmAABLcaKq4tomAABLcaGq49smAABLcaCq5NwmAABLcZ+q5d0mAABLcZ6q5t4mAABLcZ2q598mAABLcZyq6OAmAABLcZuq6eEmAABLcZqq6uImAABLcZmq6+MmAABLcZiq7OQmAABLcZeq7eUmAABLcZaq7uYmAABLcZWq7+cmAABLcZSq8OgmAABLcZOq8ekmAABLcZKq8uomAABLcZGq8+smAABLcZCq9OwmAABLcY+q9e0mAABLcY6q9u4mAABLcY2q9+8mAABLcYyq+PAmAABLcYuq+fEmAABLcYqq+vImAABLcYmq+/MmAABLcYiq/PQmAABLcYeq/fUmAABLcYaq/vYmAABLcYWq//cnAABLcYSrAPgnAABLcYOrAfknAABLcYKrAvonAABLcYGrA/onAABLcYCrBPonAABLcX+rBfonAABLcX6rBvonAABLcX2rCPonAABLcXyrCfonAABLcXurCvonAABLcXqrC/onAABLcXmrDPonAABLcXirDfonAABLcXerDvonAABLcXarDvonAABLcXWrD/onAABLcXSrEPonAABLcXOrEfonAABLcXKrEvonAABLcXGrE/onAABLcXCrFPonAABLcW+rFfonAABLcW6rF/onAABLcW2rGPonAABLcWyrGfonAABLcWurGvonAABLcWqrG/onAABLcWmrHPonAABLcWirHfonAABLcWerHvonAABLcWarH/onAABLcWWrIPonAABLcWSrIfonAABLcWOrIvonAABLcWKrI/onAABLcWGrJPonAABLcWCrJfonAABLcV+rJ/onAABLcV6rKPorAABLcV2rKforAABLcVyrKvorAABLcVurK/orAABLcVqrLPorAABLcVmrLforAABLcVirLvorAABLcVerL/orAABLcVarMPorAABLcVWrMforAABLcVSrMvorAABLcVOrM/orAABLcVKrNPorAABLcVGrNforAABLcVCrNvorAABLcU+rN/orAABLcU6rOPorAABLcU2rOforAABLcUyrOvorAABLcUurO/orAABLcUqrPPr');
    newAudio.volume = 0.3;
    setAudio(newAudio);

    // Clean up on unmount
    return () => {
      if (newAudio) {
        newAudio.pause();
        newAudio.src = '';
      }
    };
  }, []);

  const playNotificationSound = (type = 'default') => {
    if (audio && audioEnabled) {
      // You could implement different sounds for different types here
      // For now, we'll use the same sound for all types
      audio.currentTime = 0;
      audio.play().catch(e => console.log('Audio play failed:', e));
    }
  };

  const handleNotificationClick = (notification) => {
    setShowNotifications(false);
    // Find the row in the current display
    const rowIndex = displayRows.findIndex(row =>
      getLotFromRow(row) === notification.lot
    );

    if (rowIndex !== -1) {
      // Calculate which page this row is on
      const pageNumber = Math.floor(rowIndex / pageSize) + 1;
      setPage(pageNumber);

      // Optional: Highlight the row briefly
      const element = document.querySelector(`tr:nth-child(${rowIndex % pageSize + 1})`);
      if (element) {
        element.style.backgroundColor = 'rgba(91, 156, 255, 0.2)';
        setTimeout(() => {
          element.style.backgroundColor = '';
        }, 2000);
      }
    }
  };



  const openChallanModal = (row) => {
    const lot = normalizeLot(String(row['Lot Number'] ?? row['Lot No.'] ?? row['Lot'] ?? ''));

    // Get ONLY remaining (pending) items: Cutting − Generated per-shade
    const remaining = getRemainingItemsForLot(lot);

    if (remaining.length > 0) {
      // Show only pending shades with their remaining quantities and table numbers
      setItems(remaining.map((it) => ({ shade: it.shade, qty: String(it.qty), tableNo: it.tableNo || '', selected: true })));
    } else {
      // If no remaining items but lot is not marked complete, show empty row
      // If lot is marked complete, show empty but disabled
      if (isLotMarkedComplete(lot)) {
        setItems([{ shade: '', qty: '', tableNo: '', selected: true }]);
      } else {
        // Fallback: try to get any shades from the row that haven't been generated (excluding 0-qty cancelled shades)
        const cancelled = getCancelledShadesSet(lot);
        const expectedShades = getShadeListFromRow(row).filter((sh) => !cancelled.has(sh));
        const generatedMap = generatedByLotShade[lot] || {};
        const missingShades = expectedShades.filter(shade =>
          !generatedMap[shade] || Number(generatedMap[shade]) <= 0
        );

        if (missingShades.length > 0) {
          setItems(missingShades.map((shade, idx) => ({ shade, qty: '', tableNo: String(idx + 1), selected: true })));
        } else {
          setItems([{ shade: '', qty: '', tableNo: '', selected: true }]);
        }
      }
    }

    setModalRow(row);
    setCompleteLot(false);
    setModalOpen(true);
  };

  const closeChallanModal = () => {
    setModalOpen(false);
    setModalRow(null);
    setItems([{ shade: '', qty: '' }]);
    setCompleteLot(false);
  };

  const addItemRow = () => setItems((prev) => [...prev, { shade: '', qty: '', selected: true }]);
  const removeItemRow = (idx) => setItems((prev) => prev.filter((_, i) => i !== idx));
  const updateItem = (idx, field, value) =>
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));
  const selectOnlyItem = (idx) =>
    setItems((prev) => prev.map((it, i) => ({ ...it, selected: i === idx })));
  const toggleAllItems = (checked) =>
    setItems((prev) => prev.map((it) => ({ ...it, selected: checked })));

  const buildA3PortraitChallanPDF = async (row, challanNo, challanDate, pdfDisplayItems, completeLotFlag, displayChallanNo, isDuplicate = false) => {
    const first = (keys, fb = '-') => {
      for (const k of keys) {
        const v = (row[k] ?? '').toString().trim();
        if (v) return v;
      }
      return fb;
    };
    const parseNum = (v) => {
      const n = Number(String(v).replace(/,/g, ''));
      return Number.isFinite(n) ? n : 0;
    };
    const fmtNum = (v) => {
      const n = Number(v);
      return Number.isFinite(n) ? n.toLocaleString('en-IN') : (v ?? '-');
    };

    const jobOrder = first(['Job Order No', 'JobOrder', 'Job No']);
    const lot = first(['Lot Number', 'Lot No.', 'Lot']);
    const party = first(['Party Name', 'Party', 'Buyer', 'Customer']);
    const qtySheet = first(['Quantity', 'Qty', 'Total Qty'], '0');
    const unit = first(['Unit', 'Units'], '');
    const remarks = first(['Remarks', 'Note'], '');
    const style = first(['Style', 'Style No', 'Style Name']);
    const emb = first(['Emb', 'Design', 'Design Name']);
    const embDet = first(['Emb Details', 'Embroidery Details']);
    const fabric = first(['Fabric', 'Fabric Type']);
    const size = first(['Size', 'Sizes']);
    const garmentType = first(['Garment Type', 'Garment', 'Gmt', 'Gmt Type'], '-');
    const brand = first(['Brand', 'Brand Name'], '-');

    const MIN_TABLE_ROWS = 23;
    const generatedTimestamp = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date());

    const { jsPDF } = await import('jspdf');
    const autoTable = (await import('jspdf-autotable')).default;

    // Design tokens
    const M = 42;
    const FOOTER_H = 44;
    const GRID_COL_GAP = 20;
    const GRID_ROW_GAP = 18;
    const IMG_MAX = 900;
    const F = { h1: 34, h2: 24, h3: 20, body: 15, label: 13, meta: 12, small: 11 };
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
      highlight: [0, 0, 0],
    };

    const setFont = (doc, weight, size, color = C.dark) => {
      try { doc.setFont("Arial Black", weight); } catch (e) { doc.setFont("helvetica", weight); }
      doc.setFontSize(size);
      doc.setTextColor(...color);
    };
    const asText = (v) => (v == null || String(v).trim() === "" ? "—" : String(v).trim());
    const HIGHLIGHTS = new Set(["Lot Number", "Garment Type", "Priority"]);
    const isHighlighted = (label) => HIGHLIGHTS.has(String(label).trim());

    const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a3", compress: true, putOnlyUsedFonts: true });
    const PAGE = { w: doc.internal.pageSize.getWidth(), h: doc.internal.pageSize.getHeight() };
    const contentW = () => PAGE.w - M * 2;

    const imageBase64 = typeof loadImageAsBase64ForPdf === "function" && (row?.["Image URL"] || '').trim()
      ? await (async () => {
        try { return await loadImageAsBase64ForPdf(row["Image URL"], { maxWidth: IMG_MAX, maxHeight: IMG_MAX }); }
        catch { return null; }
      })()
      : null;

    const lotKeyNormalized = normalizeLot(lot);
    const cuttingDateFromSheet = cuttingDates[lotKeyNormalized] || '-';
    const pdfDisplayTotal = (pdfDisplayItems || []).reduce((s, it) => s + (Number(it.qty) || 0), 0);

    const pairs = [
      { label: "Job Order No", value: jobOrder || '-' },
      { label: "Date", value: challanDate || '-' },
      { label: "Lot Number", value: lot || '-' },
      { label: "Fabric", value: first(['Fabric', 'Fabric Type']) || '-' },
      { label: "Brand", value: brand || '-' },
      { label: "Garment Type", value: garmentType || '-' },
      { label: "Section", value: first(['Section']) || '-' },
      { label: "Season", value: first(['Season']) || '-' },
      { label: "Shade", value: pdfDisplayItems && pdfDisplayItems.length ? pdfDisplayItems.map(it => it.shade).join(", ") : first(['Shade']) || '-' },
      { label: "Quantity", value: fmtNum(pdfDisplayTotal > 0 ? pdfDisplayTotal : (qtySheet || '0')) },
      { label: "Unit", value: unit || '' },
      { label: "Style", value: style || '-' },
      { label: "Priority", value: first(['Priority']) || '-' },
      { label: "Pattern", value: first(['Pattern']) || '-' },
      { label: "Size", value: size || '-' },
      { label: "Embroidery", value: emb || '-' },
      { label: "Printing", value: first(['Printing']) || '-' },
      { label: "Direct Stitching", value: first(['Direct Stitching']) ? asText(first(['Direct Stitching'])) : '-' },
      { label: "Embroidery Details", value: embDet || '-' },
      { label: "Printing Details", value: first(['Printing Details']) || '-' },
      { label: "Component", value: first(['Component']) || '-' },
      { label: "Remarks", value: remarks || '-' },
      { label: "Cutting Date", value: cuttingDateFromSheet },
    ];

    const cols = 4;
    const rowHeight = 24;
    const rowGap = 10;
    const pad = 18;
    const titleH = 26;
    const titleGap = 10;

    const rows = Math.ceil(pairs.length / cols);
    const gridH = rows * (rowHeight + rowGap) - rowGap;

    const drawPageHeaderAndBorder = (doc, isDupe) => {
      // Header & border
      doc.setFillColor(...C.white);
      doc.rect(0, 0, PAGE.w, 90, "F");
      doc.roundedRect(M, 70, PAGE.w - M * 2, PAGE.h - 160, 12, 12, "F");
      doc.setDrawColor(...C.border);
      doc.setLineWidth(0.8);
      doc.rect(12, 12, PAGE.w - 24, PAGE.h - 24);

      let y = 100;

      doc.setFillColor(...C.white);
      doc.setDrawColor(...C.dark);
      doc.setLineWidth(1);
      doc.circle(M + 30, 60, 30, "FD");
      setFont(doc, "bold", 18, C.dark);
      doc.text("CH", M + 30, 67, { align: "center" });

      setFont(doc, "bold", F.h1, C.primary);
      const titleText = isDupe ? "EMB CHALLAN (DUPLICATE COPY)" : "EMBROIDERY CHALLAN";
      doc.text(titleText, PAGE.w / 2, 62, { align: "center" });

      setFont(doc, "bold", 18, C.dark);
      const lotText = `Lot No: ${lot || '—'}`;
      const challanText = `Challan No: ${displayChallanNo || challanNo || '—'}`;
      doc.text(`${lotText}   |   ${challanText}`, PAGE.w / 2, 90, { align: "center" });

      setFont(doc, "normal", F.meta, C.grayDark);
      doc.text(`Submitted by: ${localStorage.getItem('mh-user-name') || ''}`, PAGE.w - M, 118, { align: "right" });

      // ----- Order Summary box -----
      const boxX = M;
      const boxY = y;
      const boxW = contentW();
      const boxH = pad + titleH + titleGap + gridH + pad;

      doc.setDrawColor(...C.border);
      doc.setFillColor(...C.white);
      doc.setLineWidth(1);
      doc.roundedRect(boxX, boxY, boxW, boxH, 8, 8, "FD");

      setFont(doc, "bold", F.h3, C.primary);
      doc.text("Order Summary", boxX + pad, boxY + pad + titleH - 6);

      const innerX = boxX + pad;
      const innerYStart = boxY + pad + titleH + titleGap;
      const colW = (boxW - pad * 2 - GRID_COL_GAP * (cols - 1)) / cols;

      let drawY = innerYStart;
      for (let i = 0; i < pairs.length; i += cols) {
        const rowSlice = pairs.slice(i, i + cols);
        rowSlice.forEach((p, idx) => {
          const x = innerX + idx * (colW + GRID_COL_GAP);
          setFont(doc, "bold", F.small, C.primary);
          doc.text((p.label || "").toUpperCase(), x, drawY);
          const isHL = isHighlighted(p.label);
          setFont(doc, "bold", F.small, isHL ? C.highlight : C.dark);
          const line = doc.splitTextToSize(asText(p.value), colW)[0] || "—";
          doc.text(line, x, drawY + 12);
        });
        drawY += rowHeight + rowGap;
      }

      const yRemarksImg = boxY + boxH + GRID_ROW_GAP;

      // ------- Full Remarks & Image -------
      const colGap = GRID_COL_GAP;
      const colW2 = (boxW - colGap) / 2;
      const leftX = M;
      const rightX = M + colW2 + colGap;
      const yTop = yRemarksImg;

      const remarksTextFull = remarks && remarks.trim() ? remarks : "No remarks provided";
      const padX = 18, padY = 16, labelH = F.label * 1.6;
      const maxWidth = colW2 - padX * 2;
      setFont(doc, "normal", F.body, C.dark);
      const linesRemarks = doc.splitTextToSize(remarksTextFull, maxWidth);
      const lineH = F.body * 1.45;
      const cardH = padY + labelH + 6 + Math.max(lineH, linesRemarks.length * lineH) + padY;
      doc.setDrawColor(...C.border); doc.setLineWidth(1.1);
      doc.setFillColor(...C.white); doc.roundedRect(leftX, yTop, colW2, cardH, 8, 8, "FD");
      setFont(doc, "bold", F.label, C.primary);
      doc.text("COMPLETE REMARKS", leftX + padX, yTop + padY);
      setFont(doc, "normal", F.body, C.dark);
      linesRemarks.forEach((t, i) => doc.text(t, leftX + padX, yTop + padY + labelH + 6 + i * lineH));

      const estRightH = Math.max(220, cardH);
      doc.setDrawColor(...C.border); doc.setLineWidth(1.1);
      doc.setFillColor(...C.white); doc.roundedRect(rightX, yTop, colW2, estRightH, 8, 8, "FD");
      setFont(doc, "bold", F.label, C.primary);
      doc.text("IMAGE", rightX + padX, yTop + padY);

      if (imageBase64) {
        try {
          const p = doc.getImageProperties(imageBase64);
          const fitW = colW2 - 40, fitH = estRightH - (padY + labelH + 6) - 20;
          const ratio = Math.min(fitW / p.width, fitH / p.height);
          const iw = Math.max(1, p.width * ratio), ih = Math.max(1, p.height * ratio);
          const ix = rightX + (colW2 - iw) / 2;
          const iy = yTop + padY + labelH + 10 + (fitH - ih) / 2;
          doc.addImage(imageBase64, "JPEG", ix, iy, iw, ih);
        } catch (err) {
          setFont(doc, "normal", F.meta, C.grayDark);
          doc.text("No image provided / failed to load", rightX + colW2 / 2, yTop + estRightH / 2, { align: "center" });
        }
      } else {
        setFont(doc, "normal", F.meta, C.grayDark);
        doc.text("No image provided", rightX + colW2 / 2, yTop + estRightH / 2, { align: "center" });
      }

      doc.setDrawColor(...C.border);
      doc.setLineWidth(1);
      doc.line(M + colW2 + colGap / 2, yTop + 6, M + colW2 + colGap / 2, Math.max(yTop + cardH, yTop + estRightH) - 6);

      return Math.max(yTop + cardH, yTop + estRightH) + GRID_ROW_GAP;
    };

    const drawTopHeaderOnly = (doc, isDupe) => {
      doc.setFillColor(...C.white);
      doc.rect(0, 0, PAGE.w, 90, "F");
      doc.roundedRect(M, 70, PAGE.w - M * 2, PAGE.h - 160, 12, 12, "F");
      doc.setDrawColor(...C.border);
      doc.setLineWidth(0.8);
      doc.rect(12, 12, PAGE.w - 24, PAGE.h - 24);

      doc.setFillColor(...C.white);
      doc.setDrawColor(...C.dark);
      doc.setLineWidth(1);
      doc.circle(M + 30, 60, 30, "FD");
      setFont(doc, "bold", 18, C.dark);
      doc.text("CH", M + 30, 67, { align: "center" });

      setFont(doc, "bold", F.h1, C.primary);
      const titleText = isDupe ? "EMBROIDERY CHALLAN (DUPLICATE COPY)" : "EMBROIDERY CHALLAN";
      doc.text(titleText, PAGE.w / 2, 62, { align: "center" });

      setFont(doc, "bold", 18, C.dark);
      const lotText = `Lot No: ${lot || '—'}`;
      const challanText = `Challan No: ${displayChallanNo || challanNo || '—'}`;
      doc.text(`${lotText}   |   ${challanText}`, PAGE.w / 2, 90, { align: "center" });

      setFont(doc, "normal", F.meta, C.grayDark);
      doc.text(`Submitted by: ${localStorage.getItem('mh-user-name') || ''}`, PAGE.w - M, 118, { align: "right" });
    };

    // Draw on page 1
    const startTableY = drawPageHeaderAndBorder(doc, isDuplicate);

    // ------- Cutting Schedule table (ONLY ACTUAL DATA ROWS) -------
    const cuttingItemsForLot = getPositiveQtyItemsForLot(lot);
    const tableNoMap = {};
    for (const item of cuttingItemsForLot) {
      if (item.shade && item.tableNo) {
        tableNoMap[normalizeShade(item.shade)] = item.tableNo;
      }
    }

    const shadesArr = (pdfDisplayItems || []).map((it, idx) => {
      const normS = normalizeShade(it.shade);
      const tableVal = it.tableNo || tableNoMap[normS] || (idx + 1);
      return { tableNo: tableVal, shade: it.shade, qty: Number(it.qty) || 0 };
    });

    const tableData = shadesArr.map((r, idx) => [
      idx + 1,
      r.tableNo,
      r.shade,
      fmtNum(r.qty),
      challanDate
    ]);

    const totalQtyRow = [
      '',
      '',
      'TOTAL',
      fmtNum(pdfDisplayTotal),
      ''
    ];
    tableData.push(totalQtyRow);

    autoTable(doc, {
      startY: startTableY,
      margin: { top: 130, left: M, right: M },
      theme: 'grid',
      head: [['Sr. No.', 'Table No.', 'Shade', 'Quantity', 'Date of Issue']],
      body: tableData,
      styles: {
        fontSize: 10,
        cellPadding: 6,
        halign: 'center',
        valign: 'middle',
        lineWidth: 1,
        lineColor: [0, 0, 0],
        textColor: [0, 0, 0],
      },
      headStyles: {
        fillColor: [255, 255, 255],
        textColor: [0, 0, 0],
        fontStyle: 'bold',
        halign: 'center'
      },
      columnStyles: {
        0: { cellWidth: 42, halign: 'center' },
        1: { cellWidth: 64, halign: 'center' },
        2: { cellWidth: (PAGE.w - M * 2 - 106) * 0.54, halign: 'center' },
        3: { cellWidth: (PAGE.w - M * 2 - 106) * 0.22, halign: 'center' },
        4: { cellWidth: (PAGE.w - M * 2 - 106) * 0.24, halign: 'center' },
      },
      didParseCell: (data) => {
        if (data.row.index === tableData.length - 1) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [240, 240, 240];
        }
      },
      didDrawPage: (data) => {
        if (data.pageNumber > 1) {
          drawTopHeaderOnly(doc, isDuplicate);
        }
      }
    });

    const finalTableY = (doc.lastAutoTable && doc.lastAutoTable.finalY) ? doc.lastAutoTable.finalY : 790;
    const finalAfterTotalY = finalTableY + 18;

    // ---------- SIGNATURE LINES ----------
    const sigLineHeight = 1;
    const sigGap = 20;
    const sigBoxW = (contentW() - sigGap * 2) / 3;
    const bottomPreferredY = PAGE.h - FOOTER_H - 30;
    const sigY = Math.max(finalAfterTotalY + 65, bottomPreferredY);

    // ---------- TERMS & CONDITIONS (POSITIONED DIRECTLY ABOVE SIGNATURES) ----------
    const noticeY = sigY - 45;

    setFont(doc, "bold", 9.5, C.dark);
    doc.text("TERMS & CONDITIONS / OPERATIONAL MANDATE", PAGE.w / 2, noticeY, { align: "center" });

    setFont(doc, "bold", 8.5, C.dark);
    doc.text("• Entry Challan creation must be executed within 24 hours of cutting completion.", PAGE.w / 2, noticeY + 12, { align: "center" });
    doc.text("• Design proof approval must be processed and passed within 24 hours of receipt. Strict adherence is required with zero operational delay.", PAGE.w / 2, noticeY + 22, { align: "center" });

    doc.setLineWidth(sigLineHeight);
    const sigLabels = ["Prepared By", "Verified By", "Receiver Signature"];
    for (let i = 0; i < 3; i++) {
      const x = M + i * (sigBoxW + sigGap);
      const lineX1 = x + 12;
      const lineX2 = x + sigBoxW - 12;
      doc.setDrawColor(...C.border);
      doc.line(lineX1, sigY, lineX2, sigY);
      setFont(doc, "bold", 10, C.dark);
      doc.text(sigLabels[i], x + sigBoxW / 2, sigY - 8, { align: "center" });
    }

    // Footer
    const totalPages = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      const w = doc.internal.pageSize.getWidth();
      const h = doc.internal.pageSize.getHeight();
      setFont(doc, "normal", F.meta, C.grayDark);
      if (i === 1) {
        doc.text(`Page ${i} of ${totalPages}`, w - M - 360, h - FOOTER_H - 5, { align: "right" });
        // const totalQtyLabel = `Total Qty: ${fmtNum(pdfDisplayTotal)}${unit ? ` ${unit}` : ''}`;
        // doc.text(totalQtyLabel, w - M - 200, h - FOOTER_H - 5, { align: "right" });
        doc.text(`Generated on: ${generatedTimestamp}`, w - M, h - FOOTER_H - 5, { align: "right" });
      } else {
        doc.text(`Page ${i} of ${totalPages}`, w - M, h - FOOTER_H - 5, { align: "right" });
      }
      doc.setDrawColor(...C.border);
      doc.setLineWidth(0.9);
      doc.line(M, h - FOOTER_H - 12, w - M, h - FOOTER_H - 12);
    }

    const safe = (s) => String(s || "").replace(/[\\/:*?"<>|]+/g, "_").slice(0, 80);
    const filename = `Challan_${safe(lot || 'Challan')}_${safe(displayChallanNo || challanNo)}.pdf`;

    return { doc, filename };
  };

  const handleCreateChallan = async (row, extras = {}) => {
    // ===== helpers & small constants =====
    const get = (key, fb = '-') => (row[key] ?? '').toString().trim() || fb;
    const first = (keys, fb = '-') => {
      for (const k of keys) {
        const v = (row[k] ?? '').toString().trim();
        if (v) return v;
      }
      return fb;
    };
    const parseNum = (v) => {
      const n = Number(String(v).replace(/,/g, ''));
      return Number.isFinite(n) ? n : 0;
    };
    const fmtNum = (v) => {
      const n = Number(v);
      return Number.isFinite(n) ? n.toLocaleString('en-IN') : (v ?? '-');
    };
    const normalizeShade = (s) => (s ?? '').toString().trim();
    const arrayBufferToBase64 = (buf) => {
      let binary = '';
      const bytes = new Uint8Array(buf);
      const len = bytes.byteLength;
      for (let i = 0; i < len; i++) binary += String.fromCharCode(bytes[i]);
      return btoa(binary);
    };

    // ===== data extraction =====
    const jobOrder = first(['Job Order No', 'JobOrder', 'Job No']);
    const lot = first(['Lot Number', 'Lot No.', 'Lot']);
    const party = first(['Party Name', 'Party', 'Buyer', 'Customer']);
    const qtySheet = first(['Quantity', 'Qty', 'Total Qty'], '0');
    const unit = first(['Unit', 'Units'], '');
    const remarks = first(['Remarks', 'Note'], '');
    const style = first(['Style', 'Style No', 'Style Name']);
    const emb = first(['Emb', 'Design', 'Design Name']);
    const embDet = first(['Emb Details', 'Embroidery Details']);
    const fabric = first(['Fabric', 'Fabric Type']);
    const size = first(['Size', 'Sizes']);
    const garmentType = first(['Garment Type', 'Garment', 'Gmt', 'Gmt Type'], '-');
    const brand = first(['Brand', 'Brand Name'], '-');

    // ===== helpers assumed available =====
    // getExistingChallanAggregateForLot, getChallanHistoryFromRow, reserveChallanNo, matchedRows, postJSON, APPSCRIPT_WEB_APP_URL, fetchBoth, loadImageAsBase64ForPdf

    // (A) existing aggregate for this lot
    const existing = getExistingChallanAggregateForLot(lot, matchedRows);

    // collect new items from extras
    const completeLotFlag = !!extras.completeLot;
    const newItems = Array.isArray(extras.items)
      ? extras.items
        .map(it => ({ shade: normalizeShade(it.shade || ''), qty: parseNum(it.qty), tableNo: it.tableNo || '' }))
        .filter(it => it.shade && it.qty > 0)
      : [];

    const newItemsTotal = newItems.reduce((s, it) => s + (Number(it.qty) || 0), 0);

    // FOR PDF DISPLAY: Only show the new items being challaned now
    const pdfDisplayItems = newItems;
    const pdfDisplayTotal = newItemsTotal;

    const challanTotal = completeLotFlag
      ? parseNum(qtySheet)
      : newItemsTotal;

    // Always reserve next sequential series Challan No
    let challanNo = '';
    try { challanNo = await reserveChallanNo('CH-EMB-', 0); }
    catch { challanNo = await reserveChallanNo('CH-EMB-', 0); }

    // ===== UPDATED CHALLAN COUNT SECTION =====
    const getChallanCountForLot = (lotNumber, baseChallanNo, challanHistory) => {
      if (!challanHistory || !Array.isArray(challanHistory)) return 0;

      let count = 0;
      challanHistory.forEach(entry => {
        if (entry.number && entry.number === baseChallanNo) {
          count++;
        }
      });

      return count;
    };

    const existingHistory = getChallanHistoryFromRow(row);
    const challanCount = getChallanCountForLot(lot, challanNo, existingHistory);
    const displayChallanNo = challanCount > 0 ? `${challanNo}(${challanCount + 1})` : challanNo;
    // ===== END UPDATED SECTION =====

    const now = new Date();
    const fmtLong = (d) => {
      const day = d.getDate();
      const month = d.toLocaleString('en-GB', { month: 'short' });
      const year = d.getFullYear();
      return `${day} ${month} ${year}`;
    };
    const challanDate = fmtLong(now);

    try {
      let doc = null;
      let filename = '';
      try {
        const res = await buildA3PortraitChallanPDF(row, challanNo, challanDate, pdfDisplayItems, completeLotFlag, displayChallanNo);
        doc = res.doc;
        filename = res.filename;
        doc.save(filename);
      } catch (err) {
        console.error(err);
        throw new Error('Failed to generate PDF');
      }

      let pdfPart = null;
      try {
        const arr = doc.output('arraybuffer');
        const b64 = arrayBufferToBase64(arr);
        pdfPart = { name: filename, mimeType: 'application/pdf', base64: b64 };
      } catch { pdfPart = null; }

      const submittedBy = localStorage.getItem('mh-user-name') || '';
      const payload = {
        action: 'saveChallan',
        lotNumber: lot,
        challan: {
          number: challanNo,
          displayNumber: displayChallanNo,
          date: challanDate,
          items: newItems.map(it => ({ shade: it.shade, qty: it.qty, tableNo: it.tableNo })),
          totalQty: challanTotal,
          completeLot: completeLotFlag,
          by: submittedBy,
          pdf: pdfPart || undefined,
        },
        mergeStrategy: 'perShadeAdd',
      };

      try {
        const result = await postJSON(APPSCRIPT_WEB_APP_URL, payload);
        if (!result || !result.success) {
          console.warn('Apps Script write failed:', result);
          alert(result?.error || 'Could not update Google Sheet.');
        } else {
          const normLotKey = normalizeLot(lot);
          if (normLotKey) {
            setGeneratedByLotTotal((prev) => ({
              ...prev,
              [normLotKey]: (Number(prev[normLotKey]) || 0) + challanTotal,
            }));
            setGeneratedByLotShade((prev) => {
              const lotMap = { ...(prev[normLotKey] || {}) };
              for (const it of newItems) {
                const shKey = String(it.shade || '').trim().replace(/\s+/g, ' ').toUpperCase();
                if (shKey) lotMap[shKey] = (Number(lotMap[shKey]) || 0) + (Number(it.qty) || 0);
              }
              return { ...prev, [normLotKey]: lotMap };
            });
            if (completeLotFlag) {
              setCompleteLotByLot((prev) => ({ ...prev, [normLotKey]: true }));
            }
          }
          setTimeout(() => { fetchBoth(); }, 1500);
        }
      } catch (err) {
        console.error(err);
        alert('PDF created, but saving challan to sheet failed.');
      }

    } catch (e) {
      console.error(e);
      alert('Failed to create challan PDF.');
    }
  };






  // --- helper: pull first non-empty value from row ---
  const _firstFromRow = (row, keys, fb = '-') => {
    for (const k of keys) {
      const v = (row?.[k] ?? '').toString().trim();
      if (v) return v;
    }
    return fb;
  };
  useEffect(() => {
    let intervalId;

    if (autoRefresh) {
      intervalId = setInterval(() => {
        fetchBoth();
      }, 30000); // Refresh every 5 minutes
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [autoRefresh]);
  useEffect(() => {
    // Request notification permission
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);
  // Add this useEffect for periodic reminders
  useEffect(() => {
    let reminderInterval;

    if (unreadCount > 0 && audioEnabled) {
      // Play reminder sound every 5 minutes for unread notifications
      reminderInterval = setInterval(() => {
        playNotificationSound();
      }, 5 * 60 * 1000); // 5 minutes
    }

    return () => {
      if (reminderInterval) clearInterval(reminderInterval);
    };
  }, [unreadCount, audioEnabled]);

  // Add this function to show browser notifications
  // Update the browser notification function
  const showBrowserNotification = (notification) => {
    if (browserNotificationsEnabled) {
      new Notification('Embroidery Challan', {
        body: notification.message,
        icon: '/icon-192x192.png', // Add an icon to your public folder
        tag: notification.lot, // Group notifications by lot
        requireInteraction: true // Keep notification visible until interacted with
      });
    }
  };

  // Add auto-refresh toggle to the toolbar


  // === CLIENT-ONLY: Generate & Download PDF for a single history entry ===
  const generateChallanPdfLocal = async (row, entry) => {
    try {
      const itemsFromEntry = Array.isArray(entry?.items)
        ? entry.items.map(it => ({
          shade: String(it?.shade || '').trim(),
          qty: Number(it?.qty) || 0
        })).filter(it => it.shade && it.qty > 0)
        : [];

      const fmtLong = (d) => {
        const day = d.getDate();
        const month = d.toLocaleString('en-GB', { month: 'short' });
        const year = d.getFullYear();
        return `${day} ${month} ${year}`;
      };

      const entryDateObj = entry?.date ? new Date(entry.date) : new Date();
      const challanDate = Number.isNaN(entryDateObj.getTime()) ? String(entry?.date || '') : fmtLong(entryDateObj);
      const displayChallanNo = entry?.number || 'CHALLAN';

      const { doc, filename } = await buildA3PortraitChallanPDF(
        row,
        entry?.number || 'CHALLAN',
        challanDate,
        itemsFromEntry,
        entry?.completeLot,
        displayChallanNo,
        true // isDuplicate
      );
      doc.save(filename);
    } catch (e) {
      console.error(e);
      alert('Failed to generate challan PDF.');
    }
  };

  const toggleCol = (col) => {
    setVisibleCols((prev) => {
      const has = prev.includes(col);
      const next = has ? prev.filter((c) => c !== col) : [...prev, col];
      try {
        localStorage.setItem(COLS_KEY, JSON.stringify(next));
      } catch { }
      return next;
    });
  };
  const setAllCols = () => {
    setVisibleCols(columns);
    try {
      localStorage.setItem(COLS_KEY, JSON.stringify(columns));
    } catch { }
  };
  const clearAllCols = () => {
    setVisibleCols([]);
    try {
      localStorage.setItem(COLS_KEY, JSON.stringify([]));
    } catch { }
  };
  const setDefaultCols = () => {
    const def = pickDefaultVisibleColumns(columns);
    setVisibleCols(def);
    try {
      localStorage.setItem(COLS_KEY, JSON.stringify(def));
    } catch { }
  };


  const filteredColList = useMemo(() => {
    const q = colMgrSearch.trim().toLowerCase();
    if (!q) return columns;
    return columns.filter((c) => c.toLowerCase().includes(q));
  }, [columns, colMgrSearch]);

  return (
    <div className="mh-ec">
      {/* Flowing Wavy Ambient Backdrop */}
      <div className="ec-wave-backdrop" aria-hidden="true">
        <div className="ec-wave-track ec-wave-slow">
          <svg viewBox="0 0 1440 200" preserveAspectRatio="none">
            <path fill="rgba(124, 58, 237, 0.07)" d="M0,110 C200,175 400,45 640,105 C880,165 1120,40 1440,110 L1440,200 L0,200 Z" />
          </svg>
          <svg viewBox="0 0 1440 200" preserveAspectRatio="none">
            <path fill="rgba(124, 58, 237, 0.07)" d="M0,110 C200,175 400,45 640,105 C880,165 1120,40 1440,110 L1440,200 L0,200 Z" />
          </svg>
        </div>
        <div className="ec-wave-track ec-wave-reverse">
          <svg viewBox="0 0 1440 200" preserveAspectRatio="none">
            <path fill="rgba(59, 130, 246, 0.06)" d="M0,135 C260,70 500,185 780,120 C1060,55 1260,175 1440,135 L1440,200 L0,200 Z" />
          </svg>
          <svg viewBox="0 0 1440 200" preserveAspectRatio="none">
            <path fill="rgba(59, 130, 246, 0.06)" d="M0,135 C260,70 500,185 780,120 C1060,55 1260,175 1440,135 L1440,200 L0,200 Z" />
          </svg>
        </div>
      </div>

      <div className="shell">
        {/* Header / Wavy Hero */}
        <div className="hero">
          <div className="ec-header-waves" aria-hidden="true">
            <div className="ec-wave-track ec-wave-fast">
              <svg viewBox="0 0 600 80" preserveAspectRatio="none">
                <path fill="rgba(168, 85, 247, 0.22)" d="M0,45 Q75,15 150,45 T300,45 T450,45 T600,45 L600,80 L0,80 Z" />
              </svg>
              <svg viewBox="0 0 600 80" preserveAspectRatio="none">
                <path fill="rgba(168, 85, 247, 0.22)" d="M0,45 Q75,15 150,45 T300,45 T450,45 T600,45 L600,80 L0,80 Z" />
              </svg>
            </div>
            <div className="ec-wave-track ec-wave-reverse">
              <svg viewBox="0 0 600 80" preserveAspectRatio="none">
                <path fill="rgba(56, 189, 248, 0.14)" d="M0,55 Q75,28 150,55 T300,55 T450,55 T600,55 L600,80 L0,80 Z" />
              </svg>
              <svg viewBox="0 0 600 80" preserveAspectRatio="none">
                <path fill="rgba(56, 189, 248, 0.14)" d="M0,55 Q75,28 150,55 T300,55 T450,55 T600,55 L600,80 L0,80 Z" />
              </svg>
            </div>
          </div>

          <span className="kicker">✨ Embroidery Suite</span>
          <div className="hero-title">
            <button className="back" onClick={() => window.history.back()} title="Back">← Back</button>
            <h1>Challan Embroidery Matchboard</h1>
          </div>

          <div className="stats-container">
            <div className="stat-card stat-violet">
              <div className="stat-aura" />
              <div className="stat-top">
                <div className="stat-lbl">Active Lots</div>
                <div className="stat-icon-badge badge-violet">📦</div>
              </div>
              <div className="stat-val">{displayRows.length.toLocaleString()}</div>
              <div className="stat-sub">
                {hasActiveFilters ? `Filtered from ${activeBaseRows.length.toLocaleString()} active` : `${matchedRows.length.toLocaleString()} total matched`}
              </div>
            </div>
            <div className="stat-card stat-amber">
              <div className="stat-aura" />
              <div className="stat-top">
                <div className="stat-lbl">Pending Qty</div>
                <div className="stat-icon-badge badge-amber">⏳</div>
              </div>
              <div className="stat-val">{stats.totalPendingQty.toLocaleString('en-IN')} <span className="stat-unit">Pcs</span></div>
              <div className="stat-sub">{hasActiveFilters ? 'In filtered lots' : 'Total awaiting challan'}</div>
            </div>
            <div className="stat-card stat-indigo">
              <div className="stat-aura" />
              <div className="stat-top">
                <div className="stat-lbl">Embroidery Status</div>
                <div className="stat-icon-badge badge-indigo">🧵</div>
              </div>
              <div className="stat-val">
                <span style={{ color: 'var(--warn)' }}>{stats.pendingEmbCount}</span> <span style={{ color: 'var(--muted)', fontSize: 15 }}>/</span> <span style={{ color: 'var(--ok)' }}>{stats.completedEmbCount}</span>
              </div>
              <div className="stat-sub">Pending / Completed</div>
            </div>
            <div className="stat-card stat-cyan">
              <div className="stat-aura" />
              <div className="stat-top">
                <div className="stat-lbl">Material Transit</div>
                <div className="stat-icon-badge badge-cyan">🚚</div>
              </div>
              <div className="stat-val">
                <span style={{ color: 'var(--warn)' }}>{stats.pendingMatCount}</span> <span style={{ color: 'var(--muted)', fontSize: 15 }}>/</span> <span style={{ color: 'var(--ok)' }}>{stats.receivedMatCount}</span>
              </div>
              <div className="stat-sub">Pending / Received</div>
            </div>
          </div>
        </div>

        {error && (
          <div role="alert" className="alert">⚠️ {error}</div>
        )}

        {/* Card */}
        <section className={`card ${showBorders ? 'table-bordered' : ''}`} aria-label="Results">
          <div className="ec-filter-studio">
            {/* Row 1: Search + Live Space Pill + Quick Actions */}
            <div className="ec-command-row">
              <label className="search-wrap" style={{ flex: '1 1 320px', maxWidth: 'none' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M21 21l-4.2-4.2" stroke="#64748b" strokeWidth="1.8" strokeLinecap="round" />
                  <circle cx="11" cy="11" r="7" stroke="#64748b" strokeWidth="1.8" />
                </svg>
                <input
                  className="search"
                  placeholder="Search lot, fabric, brand, style…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Global search"
                />
              </label>

              <div className="ec-space-pill">
                <span className="dot" />
                <span>Showing <strong>{displayRows.length}</strong> of {activeBaseRows.length} lots</span>
              </div>

              <div className="ec-command-actions">
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={showBorders}
                    onChange={(e) => setShowBorders(e.target.checked)}
                  />
                  <span className="slider"></span>
                  <span>Borders</span>
                </label>

                <select
                  className="select"
                  value={pageSize}
                  onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                  aria-label="Rows per page"
                  title="Rows per page"
                >
                  {[10, 20, 50, 100].map((n) => (
                    <option key={n} value={n}>{n} / page</option>
                  ))}
                </select>

                <button className="btn btn-ghost" onClick={exportCSV} disabled={!displayRows.length} title="Export CSV">
                  ⭳ Export
                </button>
                <button className="btn btn-primary" onClick={fetchBoth} disabled={loading} title="Refresh">
                  <span className={loading ? 'ec-refresh-spin' : ''}>⟳</span> {loading ? 'Loading...' : 'Refresh'}
                </button>

                <label className="switch">
                  <input
                    type="checkbox"
                    checked={autoRefresh}
                    onChange={(e) => setAutoRefresh(e.target.checked)}
                  />
                  <span className="slider"></span>
                  <span>Auto Refresh</span>
                </label>

                <div style={{ position: 'relative' }}>
                  <button
                    className="btn"
                    onClick={() => setShowNotifications(!showNotifications)}
                    title="Notifications"
                    style={{
                      position: 'relative',
                      background: unreadCount > 0 ? '#fffbeb' : '#f1f5f9',
                      border: `1px solid ${unreadCount > 0 ? '#fde68a' : '#cbd5e1'}`,
                      color: '#0f172a',
                    }}
                  >
                    🔔
                    {unreadCount > 0 && (
                      <span
                        style={{
                          position: 'absolute',
                          top: -6,
                          right: -6,
                          background: '#ef4444',
                          color: 'white',
                          borderRadius: '50%',
                          width: 20,
                          height: 20,
                          fontSize: 11,
                          fontWeight: 800,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {showNotifications && (
                    <div
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 8px)',
                        right: 0,
                        width: '360px',
                        maxWidth: '90vw',
                        background: 'var(--panel, #ffffff)',
                        border: '1px solid var(--border, #e2e8f0)',
                        borderRadius: '14px',
                        boxShadow: '0 20px 40px -10px rgba(0, 0, 0, 0.3), 0 8px 16px -4px rgba(0, 0, 0, 0.15)',
                        zIndex: 9999,
                        padding: '12px 14px',
                        color: 'var(--ink, #0f172a)'
                      }}
                    >
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '10px',
                        paddingBottom: '8px',
                        borderBottom: '1px solid var(--border, #e2e8f0)'
                      }}>
                        <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--ink, #0f172a)' }}>Notifications</h4>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          {unreadCount > 0 && (
                            <button
                              className="btn btn-ghost"
                              onClick={markAllAsRead}
                              style={{ padding: '3px 8px', fontSize: '11px', height: 'auto' }}
                            >
                              Mark all read
                            </button>
                          )}
                          <button
                            className="btn btn-ghost"
                            onClick={clearNotifications}
                            style={{ padding: '3px 8px', fontSize: '11px', height: 'auto' }}
                          >
                            Clear all
                          </button>
                        </div>
                      </div>

                      <div style={{ maxHeight: '320px', overflowY: 'auto' }}>
                        {notifications.length === 0 ? (
                          <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--ink-dim, #64748b)', fontSize: '13px' }}>
                            No notifications
                          </div>
                        ) : (
                          notifications.map(notification => (
                            <div
                              key={notification.id}
                              onClick={() => handleNotificationClick(notification)}
                              style={{
                                padding: '10px 12px',
                                marginBottom: '6px',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                border: '1px solid ' + (notification.read ? 'transparent' : 'rgba(59, 130, 246, 0.3)'),
                                backgroundColor: notification.read ? 'rgba(0, 0, 0, 0.02)' : 'rgba(59, 130, 246, 0.08)',
                                transition: 'all 0.15s ease'
                              }}
                            >
                              <div style={{
                                fontWeight: notification.read ? '500' : '700',
                                fontSize: '13px',
                                color: 'var(--ink, #0f172a)',
                                lineHeight: '1.4'
                              }}>
                                {notification.message}
                              </div>
                              <div style={{ fontSize: '11px', color: 'var(--ink-dim, #64748b)', marginTop: '4px' }}>
                                {new Date(notification.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Row 2: Dynamic Multi-Filter Grid */}
            <div className="ec-filter-grid">
              <div className="ec-filter-slot">
                <span className="ec-filter-lbl">Lot Number</span>
                <select
                  className={`select ${lotFilter !== 'ALL' ? 'filter-active' : ''}`}
                  value={lotFilter}
                  onChange={(e) => setLotFilter(e.target.value)}
                  title="Filter by Lot Number"
                >
                  <option value="ALL">All Lots ({filterOptions.lots.length})</option>
                  {filterOptions.lots.map((lot) => (
                    <option key={lot} value={lot}>{lot}</option>
                  ))}
                </select>
              </div>

              <div className="ec-filter-slot">
                <span className="ec-filter-lbl">Fabric</span>
                <select
                  className={`select ${fabricFilter !== 'ALL' ? 'filter-active' : ''}`}
                  value={fabricFilter}
                  onChange={(e) => setFabricFilter(e.target.value)}
                  title="Filter by Fabric"
                >
                  <option value="ALL">All Fabrics ({filterOptions.fabrics.length})</option>
                  {filterOptions.fabrics.map((fab) => (
                    <option key={fab} value={fab}>{fab}</option>
                  ))}
                </select>
              </div>

              <div className="ec-filter-slot">
                <span className="ec-filter-lbl">Brand</span>
                <select
                  className={`select ${brandFilter !== 'ALL' ? 'filter-active' : ''}`}
                  value={brandFilter}
                  onChange={(e) => setBrandFilter(e.target.value)}
                  title="Filter by Brand"
                >
                  <option value="ALL">All Brands ({filterOptions.brands.length})</option>
                  {filterOptions.brands.map((br) => (
                    <option key={br} value={br}>{br}</option>
                  ))}
                </select>
              </div>

              <div className="ec-filter-slot">
                <span className="ec-filter-lbl">Garment Type</span>
                <select
                  className={`select ${garmentFilter !== 'ALL' ? 'filter-active' : ''}`}
                  value={garmentFilter}
                  onChange={(e) => setGarmentFilter(e.target.value)}
                  title="Filter by Garment Type"
                >
                  <option value="ALL">All Garments ({filterOptions.garments.length})</option>
                  {filterOptions.garments.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>

              <div className="ec-filter-slot">
                <span className="ec-filter-lbl">Style</span>
                <select
                  className={`select ${styleFilter !== 'ALL' ? 'filter-active' : ''}`}
                  value={styleFilter}
                  onChange={(e) => setStyleFilter(e.target.value)}
                  title="Filter by Style"
                >
                  <option value="ALL">All Styles ({filterOptions.styles.length})</option>
                  {filterOptions.styles.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>

              <div className="ec-filter-slot">
                <span className="ec-filter-lbl">Material</span>
                <select
                  className={`select ${matFilter !== 'ALL' ? 'filter-active' : ''}`}
                  value={matFilter}
                  onChange={(e) => setMatFilter(e.target.value)}
                  title="Filter by Material Status"
                >
                  <option value="ALL">All Status</option>
                  <option value="RECEIVED">Received</option>
                  <option value="PENDING">Pending</option>
                </select>
              </div>

              <div className="ec-filter-slot">
                <span className="ec-filter-lbl">Embroidery</span>
                <select
                  className={`select ${embFilter !== 'ALL' ? 'filter-active' : ''}`}
                  value={embFilter}
                  onChange={(e) => setEmbFilter(e.target.value)}
                  title="Filter by Embroidery Status"
                >
                  <option value="ALL">All Status</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="PENDING">Pending</option>
                </select>
              </div>

              <div className="ec-filter-slot">
                <span className="ec-filter-lbl">Challan View</span>
                <select
                  className={`select ${lotViewFilter !== 'PENDING' ? 'filter-active' : ''}`}
                  value={lotViewFilter}
                  onChange={(e) => setLotViewFilter(e.target.value)}
                  title="Show Pending Challans (default), Completed Challans, or All"
                >
                  <option value="PENDING">Pending Only (Default)</option>
                  <option value="COMPLETED">Completed Challans</option>
                  <option value="ALL">All Challans</option>
                </select>
              </div>

              <div className="ec-filter-slot ec-filter-reset-slot">
                <span className="ec-filter-lbl">&nbsp;</span>
                <button
                  type="button"
                  className={`btn ec-reset-btn ${hasActiveFilters ? 'active' : ''}`}
                  onClick={resetAllFilters}
                  disabled={!hasActiveFilters}
                  title="Clear all filters"
                >
                  ✕ Clear All
                </button>
              </div>
            </div>
          </div>



          {/* Table */}
          {loading ? (
            <div>
              <div className="ec-loading-panel" role="status" aria-live="polite">
                <div className="ec-loading-spinner" />
                <div className="ec-loading-title">Loading Embroidery Challan Data…</div>
                <div className="ec-loading-sub">Syncing Cutting Matrix, Job Orders &amp; Challan History</div>
              </div>
              <div className="sk">
                <div className="sk-line" style={{ height: 44 }} />
                {Array.from({ length: 6 }).map((_, i) => <div key={i} className="sk-line" />)}
              </div>
            </div>
          ) : !displayRows.length ? (
            <div className="empty">
              <div className="emoji">🧵</div>
              <h3>No results</h3>
              <p>Try clearing the search or refreshing the data.</p>
            </div>
          ) : (
            <>
              <div className="table-wrap">
                <table className="minw">
                  <thead>
                    <tr>
                      {renderCols.map((c) => (<th key={c}>{c}</th>))}
                      <th>Pending Challan Shades</th>
                      <th>Cutting Date</th>
                      <th>Pending Qty</th>
                      <th>Generated Challan Qty</th>

                      {/* ⬇️ NEW */}
                      <th>Material Status</th>
                      <th>Embroidery Status</th>

                      <th>Challan History</th>
                      <th>Challan</th>
                      <th>Job Order</th>
                    </tr>
                  </thead>



                  <tbody>
                    {paginated.map((row, i) => {
                      const pendingShades = getLotPendingShadesDisplay(row);
                      const pendingQty = getLotPendingQtyDisplay(row);
                      const generatedQty = getLotGeneratedQtyTotal(row);
                      const status = getLotStatus(row);
                      const hist = getChallanHistoryFromRow(row);
                      const histCount = hist.length;

                      // ⬇️ NEW
                      const materialStatus = getMaterialStatus(row);
                      const embstatus = getembroiderystatus(row);

                      return (
                        <tr key={i}>
                          {renderCols.map((c) => {
                            const isLotCol = c === 'Lot Number' || c === 'Lot No.' || c === 'Lot';
                            return (
                              <td key={c} data-label={c} style={isLotCol ? { fontWeight: '900', fontSize: '15px', color: 'red' } : undefined}>
                                {row[c]}
                              </td>
                            );
                          })}

                          <td data-label="Pending Challan Shades">{pendingShades || '—'}</td>
                          <td data-label="Cutting Date">{cuttingDates[getLotFromRow(row)] || '—'}</td>
                          {(() => {
                            const pNum = getLotPendingQtyNumber(row);
                            const hasPending = Number(pNum) > 0;
                            const isComp = status === 'Completed' || embstatus === 'Complete Emb' || isLotMarkedComplete(row);
                            return (
                              <td
                                data-label="Pending Qty"
                                className={`col-pending ${hasPending ? 'has' : ''}`}
                                title={hasPending ? `${pNum.toLocaleString('en-IN')} pending` : ''}
                              >
                                {hasPending ? pendingQty : (isComp ? '0' : '—')}
                              </td>
                            );
                          })()}

                          <td data-label="Generated Challan Qty">
                            {generatedQty > 0 ? generatedQty.toLocaleString('en-IN') : '—'}
                          </td>

                          {/* ⬇️ Material Status cell */}
                          <td data-label="Material Status">
                            {materialStatus ? (
                              <span className={`status-tag status-${materialStatus === 'Material Received' ? 'success' : 'warning'}`} title={materialStatus}>
                                <span className="status-dot"></span>
                                {materialStatus === 'Material Received' ? 'Received' : 'Pending'}
                              </span>
                            ) : '—'}
                          </td>
                          {/* ⬇️ Embroidery Status cell */}
                          <td data-label="Embroidery Status">
                            {embstatus ? (
                              <span className={`status-tag status-${embstatus === 'Complete Emb' ? 'success' : 'warning'}`} title={embstatus}>
                                <span className="status-dot"></span>
                                {embstatus === 'Complete Emb' ? 'Completed' : 'Pending'}
                              </span>
                            ) : '—'}
                          </td>

                          {/* existing cells */}
                          {/* existing cells */}
                          <td data-label="Challan History">
                            <button
                              className="btn btn-ghost"
                              onClick={() => openHistoryDialog(row)}
                              disabled={!histCount}
                              title={histCount ? 'View challan history' : 'No history yet'}
                            >
                              History {histCount ? `(${histCount})` : ''}
                            </button>
                          </td>

                          <td data-label="Challan">
                            {(() => {
                              const isCompleted = status === 'Completed' || embstatus === 'Complete Emb' || isLotMarkedComplete(row) || (getPositiveQtyItemsForLot(row).length > 0 && getRemainingItemsForLot(row).length === 0);
                              return (
                                <button
                                  className={isCompleted ? "btn btn-ghost" : "btn btn-primary"}
                                  onClick={() => openChallanModal(row)}
                                  disabled={isCompleted}
                                  title={isCompleted ? 'Lot completed' : 'Create Challan'}
                                  style={isCompleted ? { opacity: 0.6, cursor: 'not-allowed' } : undefined}
                                >
                                  {isCompleted ? 'Completed' : 'Create Challan'}
                                </button>
                              );
                            })()}
                          </td>
                          <td data-label="Job Order">
                            <button
                              className="btn btn-ghost"
                              onClick={() => openJobOrderDialog(row)}
                              title="View complete job order details"
                            >
                              Details
                            </button>
                          </td>
                        </tr>
                      );
                    })}

                  </tbody>


                </table>
              </div>

              <div className="pager">
                <span className="small">
                  Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, displayRows.length)} of {displayRows.length}
                </span>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button className="btn btn-ghost" onClick={() => setPage(1)} disabled={page === 1}>« First</button>
                  <button className="btn btn-ghost" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>‹ Prev</button>
                  <span className="page-badge">{page}</span>
                  <button className="btn btn-ghost" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}>Next ›</button>
                  <button className="btn btn-ghost" onClick={() => setPage(totalPages)} disabled={page === totalPages}>Last »</button>
                </div>
              </div>
            </>
          )}
        </section>

        <div className="footnote">
          Tip: Only necessary headers are shown by default. Use <b>Columns</b> to reveal more; your choice is saved automatically.
        </div>
      </div>
      {historyOpen && historyRow && (
        <div
          className="backdrop"
          onClick={(e) => { if (e.target === e.currentTarget) closeHistoryDialog(); }}
        >
          <div
            className="modal hist-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mh-ec-history-title"
            onKeyDown={(e) => { if (e.key === 'Escape') closeHistoryDialog(); }}
            style={{ maxWidth: '1440px' }}  // a bit wider so tables breathe
          >
            <div className="modal-h" style={{ position: 'sticky', top: 0, zIndex: 2 }}>
              <h3
                id="mh-ec-history-title"
                style={{ margin: 0, fontSize: 16, fontWeight: 800, letterSpacing: '.2px' }}
              >
                Challan History — Lot {String(historyRow['Lot Number'] ?? historyRow['Lot'] ?? '').toString()}
              </h3>
              <button
                className="btn"
                style={{ width: 36, padding: 0, textAlign: 'center' }}
                onClick={closeHistoryDialog}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            {/* Scrollable body (both axes) */}
            <div
              className="modal-b hist-body"
              style={{
                maxHeight: 'min(72vh, calc(100vh - 220px))',
                overflow: 'auto',
                WebkitOverflowScrolling: 'touch'
              }}
            >
              {(() => {
                const entriesRaw = getChallanHistoryFromRow(historyRow);
                if (!entriesRaw.length) return <div className="empty">No history available.</div>;
                const entries = entriesRaw
                  .map((e, i) => ({
                    ...e,
                    __idx: i,                           // original array index ✅
                    __date: parseDateLoose(e?.date) || new Date(0),
                  }))
                  .sort((a, b) => b.__date - a.__date || b.__idx - a.__idx);


                return (
                  <ol className="hist-cards" style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 12 }}>
                    {entries.map((e, i) => {
                      const items = Array.isArray(e?.items)
                        ? e.items
                          .filter(it => it && it.shade && (parseNum(it.qty) > 0))
                          .map(it => ({ shade: normalizeShade(it.shade), qty: parseNum(it.qty) }))
                        : [];

                      const onDownload = () => generateChallanPdfLocal(historyRow, e);

                      // ---- Loading key for this entry (lot + challan) ----
                      const lotId = String(historyRow['Lot Number'] ?? historyRow['Lot'] ?? '').toString();
                      const entryId = `${lotId}__${e?.number || i}`;

                      // Mark/unmark handler with loading indicator
                      const toggleReceived = async () => {
                        try {
                          setMarkingReceivedId(entryId);
                          const res = await setChallanReceivedDate({
                            lotNumber: lotId,
                            challanNumber: e?.number,
                            historyIndex: e?.__idx,      // <— NEW: tell backend which entry to touch
                            setNow: !e?.receivedDate,
                          });
                          if (!res?.success) {
                            alert(res?.error || 'Failed to update received date.');
                          } else {
                            fetchBoth();
                          }
                        } catch {
                          alert('Failed to update received date.');
                        } finally {
                          setMarkingReceivedId(null);
                        }
                      };


                      return (
                        <li
                          key={`${e?.number || 'CH'}-${e?.date || ''}-${i}`}
                          className="hist-card"
                          style={{
                            border: 'var(--border)',
                            background: 'linear-gradient(180deg,var(--glass),transparent)',
                            borderRadius: 12,
                            boxShadow: 'var(--shadow-sm)',
                            overflow: 'hidden'
                          }}
                        >
                          {/* Head row */}
                          <div
                            className="hist-card-head"
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(6, minmax(0,1fr)) auto', // +1 column for Received Date
                              gap: 10,
                              padding: '12px 12px',
                              alignItems: 'center',
                              borderBottom: '1px solid rgba(255,255,255,.08)'
                            }}
                          >
                            <div className="hc-line">
                              <span className="hc-label">Challan No</span><br />
                              <span className="hc-val" style={{ fontWeight: 700 }}>{e?.number || '—'}</span>
                            </div>
                            <div className="hc-line">
                              <span className="hc-label">Date</span><br />
                              <span className="hc-val">{fmtDate(e?.date)}</span>
                            </div>
                            {/* <div className="hc-line">
                        <span className="hc-label">By</span><br />
                        <span className="hc-val">{e?.by || '—'}</span>
                      </div> */}
                            <div className="hc-line">
                              <span className="hc-label">Type</span><br />
                              <span className="hc-val">{e?.completeLot ? 'Complete Lot' : 'Partial'}</span>
                            </div>
                            <div className="hc-line">
                              <span className="hc-label">Total</span><br />
                              <span className="hc-val">{parseNum(e?.totalQty).toLocaleString('en-IN')}</span>
                            </div>

                            {/* Received Date display (presence = received) */}
                            <div className="hc-line">
                              <span className="hc-label">Received Date</span><br />
                              <span className="hc-val">{e?.receivedDate ? fmtDate(e.receivedDate) : '—'}</span>
                            </div>
                            <div className="hc-line">
                              <span className="hc-label">Emb Status</span><br />
                              <span className="hc-val">
                                {e?.embCompleted ? 'Completed' : 'Pending'}
                                {e?.embUpdatedAt ? ` • ${fmtDate(e.embUpdatedAt)}` : ''}
                              </span>
                            </div>

                            {/* Actions */}
                            <div className="hc-actions" style={{ textAlign: 'right', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                              <button
                                className="btn"
                                onClick={toggleReceived}
                                title={e?.receivedDate ? 'Clear received date' : 'Mark as received (sets today)'}
                                disabled={markingReceivedId === entryId}
                              >
                                {markingReceivedId === entryId ? (
                                  <><span className="spin" aria-hidden="true" />Updating…</>
                                ) : (
                                  e?.receivedDate ? 'Unmark' : 'Mark as received'
                                )}
                              </button>
                              {/* Toggle Emb Completed */}
                              <button
                                className="btn"
                                onClick={async () => {
                                  try {
                                    const lotId = String(historyRow['Lot Number'] ?? historyRow['Lot'] ?? '').toString();
                                    const entryId = `${lotId}__${e?.number || i}__emb`;
                                    setMarkingEmbId(entryId);

                                    const res = await setChallanEmbStatus({
                                      lotNumber: lotId,
                                      challanNumber: e?.number,
                                      historyIndex: e?.__idx,              // precise index we computed
                                      embCompleted: !e?.embCompleted,      // toggle
                                    });

                                    if (!res?.success) {
                                      alert(res?.error || 'Failed to update Emb status.');
                                    } else {
                                      fetchBoth(); // refresh grid + history
                                    }
                                  } catch {
                                    alert('Failed to update Emb status.');
                                  } finally {
                                    setMarkingEmbId(null);
                                  }
                                }}
                                title={e?.embCompleted ? 'Clear Emb completed' : 'Mark Emb as completed'}
                                disabled={markingEmbId === `${String(historyRow['Lot Number'] ?? historyRow['Lot'] ?? '')}__${e?.number || i}__emb`}
                              >
                                {markingEmbId === `${String(historyRow['Lot Number'] ?? historyRow['Lot'] ?? '')}__${e?.number || i}__emb`
                                  ? (<><span className="spin" aria-hidden="true" />Updating…</>)
                                  : (e?.embCompleted ? 'Unmark Emb' : 'Mark Emb Completed')}
                              </button>

                              <button className="btn btn-primary" onClick={onDownload} title="Download PDF for this challan">
                                Generate PDF
                              </button>
                            </div>
                          </div>

                          {/* Items table */}
                          {items.length ? (
                            <div
                              className="hist-items-wrap"
                              style={{
                                overflow: 'auto',               // both axes scrollable
                                WebkitOverflowScrolling: 'touch'
                              }}
                            >
                              <table
                                className="hist-items"
                                style={{
                                  width: '100%',
                                  minWidth: 420,                // allow horizontal scroll on small screens
                                  borderCollapse: 'separate',
                                  borderSpacing: 0
                                }}
                              >
                                <thead>
                                  <tr>
                                    <th style={{ textAlign: 'left', padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,.08)' }}>Shade</th>
                                    <th style={{ textAlign: 'right', padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,.08)' }}>Qty</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {items.map((it, k) => (
                                    <tr key={k}>
                                      <td style={{ padding: '10px 12px', borderTop: '1px solid rgba(255,255,255,.06)' }}>{it.shade}</td>
                                      <td style={{ padding: '10px 12px', borderTop: '1px solid rgba(255,255,255,.06)', textAlign: 'right' }}>
                                        {it.qty.toLocaleString('en-IN')}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <div className="hist-noitems" style={{ padding: 12, color: 'var(--muted)' }}>
                              No item rows (Complete Lot or none provided)
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                );
              })()}
            </div>

            <div className="modal-f" style={{ position: 'sticky', bottom: 0, zIndex: 2 }}>
              <button className="btn btn-primary" onClick={closeHistoryDialog}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal */}

      {modalOpen && (
        <div
          className="backdrop"
          onClick={(e) => { if (e.target === e.currentTarget) closeChallanModal(); }}
        >
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="mh-ec-challan-title" style={{ maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
            <div className="modal-h">
              <h3 id="mh-ec-challan-title" style={{ margin: 0, fontSize: 16, fontWeight: 800, letterSpacing: '.2px' }}>
                Challan Items
              </h3>
              <button className="btn" style={{ width: 36, padding: 0, textAlign: 'center' }} onClick={closeChallanModal} aria-label="Close">
                ×
              </button>
            </div>

            {/* Scrollable content area */}
            <div className="modal-b" style={{ overflow: 'auto', flex: 1, maxHeight: 'calc(90vh - 120px)' }}>
              {/* Summary strip: Cutting / Pending / Generated */}
              {(() => {
                const lot = modalRow ? getLotFromRow(modalRow) : '';
                const posItems = lot ? getPositiveQtyItemsForLot(lot) : [];
                const cuttingTotal = posItems.reduce((s, it) => s + it.qty, 0);
                const generated = getLotGeneratedQtyTotal(lot);
                const remainingItems = getRemainingItemsForLot(lot);
                const pending = remainingItems.reduce((s, it) => s + it.qty, 0);
                const shades = remainingItems.length
                  ? [...new Set(remainingItems.map(i => i.shade).filter(Boolean))]
                  : [];

                return (
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 12,
                      alignItems: 'center',
                      padding: '10px 12px',
                      marginBottom: 10,
                      borderRadius: 12,
                      border: 'var(--border)',
                      background: 'linear-gradient(180deg,var(--glass),transparent)'
                    }}
                    aria-live="polite"
                  >
                    <strong style={{ color: 'var(--ink)' }}>Status:</strong>
                    <div style={{ color: 'var(--ink-dim)', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                      <span><b>Cutting Total:</b> {cuttingTotal ? cuttingTotal.toLocaleString('en-IN') : '–'}</span>
                      <span><b>Generated:</b> {generated ? generated.toLocaleString('en-IN') : '–'}</span>
                      <span><b>Pending:</b> {pending ? pending.toLocaleString('en-IN') : (isLotMarkedComplete(lot) ? 'Complete' : '–')}</span>
                      <span><b>Pending Shades:</b> {shades.length ? shades.join(', ') : (isLotMarkedComplete(lot) ? '—' : '—')}</span>
                    </div>
                  </div>
                );
              })()}

              <div className="row" style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <input
                  id="mh-ec-completeLot"
                  className="chk"
                  type="checkbox"
                  checked={completeLot}
                  onChange={(e) => setCompleteLot(e.target.checked)}
                />
                <label htmlFor="mh-ec-completeLot" style={{ fontWeight: 700, color: 'var(--ink)' }}>
                  Complete Lot (no item details)
                </label>
                <div className="fill" />
                {completeLot && <span className="small">Items table is disabled when Complete Lot is checked.</span>}
              </div>

              <div style={{ overflow: 'auto', maxHeight: '300px' }}>
                <table
                  className="items"
                  role="table"
                  aria-label="Shades and Quantities"
                  aria-disabled={completeLot}
                  style={completeLot ? { opacity: 0.5, pointerEvents: 'none' } : undefined}
                >
                  <thead>
                    <tr>
                      <th style={{ width: 46, textAlign: 'center', position: 'sticky', top: 0, background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)', color: '#ffffff' }}>
                        <input
                          type="checkbox"
                          className="chk"
                          checked={items.length > 0 && items.every((it) => it.selected !== false)}
                          onChange={(e) => toggleAllItems(e.target.checked)}
                          title="Select / Deselect all shades"
                        />
                      </th>
                      <th style={{ width: 44, textAlign: 'center', position: 'sticky', top: 0, background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)', color: '#ffffff' }}>#</th>
                      <th style={{ position: 'sticky', top: 0, background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)', color: '#ffffff' }}>Shade</th>
                      <th style={{ width: 130, position: 'sticky', top: 0, background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)', color: '#ffffff' }}>Quantity</th>
                      <th style={{ width: 110, textAlign: 'center', position: 'sticky', top: 0, background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)', color: '#ffffff' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((it, idx) => {
                      const isSel = it.selected !== false;
                      return (
                      <tr key={idx} style={{ opacity: isSel ? 1 : 0.52 }}>
                        <td style={{ textAlign: 'center' }}>
                          <input
                            type="checkbox"
                            className="chk"
                            checked={isSel}
                            onChange={(e) => updateItem(idx, 'selected', e.target.checked)}
                            disabled={completeLot}
                            title="Include this shade in challan"
                          />
                        </td>
                        <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                        <td>
                          <input
                            className="input"
                            placeholder="e.g. Navy Blue"
                            value={it.shade}
                            onChange={(e) => updateItem(idx, 'shade', e.target.value)}
                            autoFocus={idx === 0}
                            disabled={completeLot}
                          />
                        </td>
                        <td>
                          <input
                            className="input"
                            type="number"
                            min="0"
                            step="1"
                            placeholder="e.g. 120"
                            value={it.qty}
                            onChange={(e) => updateItem(idx, 'qty', e.target.value)}
                            disabled={completeLot}
                          />
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            {items.length > 1 && (
                              <button
                                type="button"
                                className="btn btn-ghost"
                                onClick={() => selectOnlyItem(idx)}
                                disabled={completeLot}
                                title="Create challan for ONLY this shade"
                                style={{ padding: '4px 8px', fontSize: 11, fontWeight: 700, color: '#6d28d9', borderColor: '#ddd6fe', background: '#f5f3ff' }}
                              >
                                Only
                              </button>
                            )}
                            <button
                              className="btn btn-ghost btn-row"
                              onClick={() => removeItemRow(idx)}
                              title="Remove"
                              aria-label={`Remove row ${idx + 1}`}
                              disabled={items.length === 1 || completeLot}
                            >
                              🗑
                            </button>
                          </div>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="row" style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                <button className="btn btn-ghost" onClick={addItemRow} disabled={completeLot}>＋ Add row</button>
                {items.length > 1 && (
                  <button className="btn btn-ghost" onClick={() => toggleAllItems(false)} disabled={completeLot}>
                    Deselect All
                  </button>
                )}
                <div className="fill" />
                <span className="small">
                  Selected: <b>{items.filter(it => it.selected !== false && (it.shade || it.qty)).length}</b> shade(s) • <b>{items.filter(it => it.selected !== false).reduce((s, it) => s + (Number(it.qty) || 0), 0).toLocaleString('en-IN')}</b> Pcs
                </span>
              </div>
            </div>

            <div className="modal-f" style={{ position: 'sticky', bottom: 0, background: 'var(--panel)' }}>
              <button className="btn" onClick={closeChallanModal}>Cancel</button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  if (!modalRow) return;
                  if (completeLot) {
                    handleCreateChallan(modalRow, { completeLot: true, items: [] });
                    closeChallanModal();
                    return;
                  }
                  const cleanItems = items
                    .filter((it) => it.selected !== false)
                    .map((it) => ({ shade: String(it.shade || '').trim(), qty: String(it.qty || '').trim(), tableNo: String(it.tableNo || '').trim() }))
                    .filter((it) => it.shade && Number(it.qty) > 0);
                  if (!cleanItems.length) {
                    alert('Please select at least one shade with quantity > 0.');
                    return;
                  }
                  handleCreateChallan(modalRow, { completeLot: false, items: cleanItems });
                  closeChallanModal();
                }}
              >
                Create PDF
              </button>
            </div>

          </div>
        </div>
      )}
      {/* Job Order Dialog */}
      {jobOrderDialogOpen && selectedJobOrder && (
        <div
          className="backdrop"
          onClick={(e) => { if (e.target === e.currentTarget) closeJobOrderDialog(); }}
        >
          <div
            className="modal job-order-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="job-order-dialog-title"
            onKeyDown={(e) => { if (e.key === 'Escape') closeJobOrderDialog(); }}
            style={{
              width: '90%',
              maxWidth: '1200px',
              margin: '20px auto'
            }}
          >
            <div className="modal-h">
              <h3 id="job-order-dialog-title" style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
                Job Order Details - Lot {getLotFromRow(selectedJobOrder)}
              </h3>
              <button
                className="btn"
                style={{ width: 36, padding: 0, textAlign: 'center' }}
                onClick={closeJobOrderDialog}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <div className="modal-b" style={{ overflow: 'auto', maxHeight: 'calc(85vh - 120px)' }}>
              {selectedJobOrder ? (
                <div className="job-order-grid" style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
                  gap: '20px'
                }}>
                  {/* Selected Headers Only */}
                  {[
                    { key: 'Job Order No', label: 'Job Order No.' },
                    { key: 'Fabric', label: 'FABRIC' },
                    { key: 'Brand', label: 'BRAND' },
                    { key: 'Shade', label: 'SHADE' },
                    { key: 'Garment Type', label: 'GARMENT TYPE' },
                    { key: 'Section', label: 'SECTION' },
                    { key: 'Season', label: 'SEASON' },
                    { key: 'Emb', label: 'EMB' },
                    { key: 'Emb Details', label: 'EMB DETAILS' },
                    { key: 'Pattern', label: 'PATTERN' },
                    { key: 'Style', label: 'STYLE' },
                    { key: 'Component', label: 'COMPONENT' },
                    { key: 'Bottom Type', label: 'BOTTOM TYPE' },
                    { key: 'Tape/Lace', label: 'TAPE/LACE' },
                    { key: 'Remarks', label: 'REMARKS' },
                    { key: 'Image URL', label: 'IMAGE URL' }
                  ].map(({ key, label }) => {
                    const value = selectedJobOrder[key];

                    // Special handling for Remarks (make it multi-line)
                    if (key === 'Remarks' && value) {
                      return (
                        <div key={key} className="job-order-field" style={{
                          gridColumn: 'span 2',
                          minWidth: '100%'
                        }}>
                          <div className="job-order-label">{label}</div>
                          <div className="job-order-value" style={{
                            minHeight: '60px',
                            padding: '8px',
                            backgroundColor: 'var(--bg-secondary)',
                            borderRadius: '4px',
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-word'
                          }}>
                            {String(value).trim() || '—'}
                          </div>
                        </div>
                      );
                    }

                    // Special handling for Image URL
                    if (key === 'Image URL' && value) {
                      return (
                        <div key={key} className="job-order-field" style={{
                          gridColumn: 'span 2',
                          minWidth: '100%'
                        }}>
                          <div className="job-order-label">{label}</div>
                          <div className="job-order-value">
                            <div style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '12px'
                            }}>
                              <button
                                className="btn btn-primary"
                                onClick={() => window.open(value, '_blank')}
                                style={{
                                  padding: '8px 16px',
                                  fontSize: '13px',
                                  alignSelf: 'flex-start'
                                }}
                              >
                                View Full Image
                              </button>

                              {/* Image Preview */}
                              <div style={{
                                border: '1px solid var(--border)',
                                borderRadius: '4px',
                                padding: '8px',
                                backgroundColor: 'var(--bg-secondary)',
                                maxWidth: '400px'
                              }}>
                                <div style={{
                                  fontSize: '12px',
                                  color: 'var(--muted)',
                                  marginBottom: '8px'
                                }}>
                                  Preview:
                                </div>
                                <img
                                  src={value}
                                  alt="Garment preview"
                                  style={{
                                    maxWidth: '100%',
                                    maxHeight: '200px',
                                    objectFit: 'contain',
                                    borderRadius: '4px'
                                  }}
                                  onError={(e) => {
                                    e.target.style.display = 'none';
                                    e.target.parentNode.innerHTML += `
                                <div style="color: var(--danger); font-size: 12px; padding: 8px;">
                                  Image failed to load
                                </div>
                              `;
                                  }}
                                />
                              </div>

                              <div style={{
                                fontSize: '11px',
                                color: 'var(--muted)',
                                wordBreak: 'break-all',
                                fontFamily: 'monospace'
                              }}>
                                {value}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    // Regular fields
                    return (
                      <div key={key} className="job-order-field" style={{
                        minHeight: '60px'
                      }}>
                        <div className="job-order-label" style={{
                          fontWeight: '600',
                          fontSize: '13px',
                          marginBottom: '6px'
                        }}>
                          {label}
                        </div>
                        <div className="job-order-value" style={{
                          padding: '8px',
                          backgroundColor: 'var(--bg-secondary)',
                          borderRadius: '4px',
                          minHeight: '38px',
                          display: 'flex',
                          alignItems: 'center',
                          wordBreak: 'break-word'
                        }}>
                          {value && String(value).trim() !== '' ? String(value) : (
                            <span style={{ color: 'var(--muted)', fontStyle: 'italic' }}>—</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="job-order-empty">No job order data available</div>
              )}
            </div>

            <div className="modal-f" style={{
              display: 'flex',
              justifyContent: 'flex-end',
              padding: '16px',
              borderTop: '1px solid var(--border)',
              gap: '12px'
            }}>
              <button
                className="btn"
                onClick={closeJobOrderDialog}
                style={{
                  padding: '8px 24px'
                }}
              >
                Close
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  // Add print or export functionality here if needed
                  window.print();
                }}
                style={{
                  padding: '8px 24px'
                }}
              >
                Print Details
              </button>
            </div>
          </div>
        </div>
      )}
    </div>

  );
};

export default EmbroideryChallan;
