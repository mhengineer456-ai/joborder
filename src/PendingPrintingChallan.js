import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { fetchSheetsWithRetry } from './config/api';

/* ===========================
   CONFIG
   =========================== */
const API_KEY = 'AIzaSyAomDFBkOySlIxKWSKGHe6ATv9gvaBr7uk';
const APPSCRIPT_WEB_APP_URL =
  'https://script.google.com/macros/s/AKfycbz1k9jfPQ7sbBqJggliaUTcyqSHThkPHSjrP7dfD0nLHXDozD-gIKSad3A9Yp6M1jTJlw/exec';

const SOURCES = {
  cutting: {
    SHEET_ID: '1Hj3JeJEKB43aYYWv8gk2UhdU6BWuEQfCg5pBlTdBMNA',
    TAB_NAME: 'Cutting',
    RANGE: 'A1:Z',
  },
  second: {
    SHEET_ID: '1fKSwGBIpzWEFk566WRQ4bzQ0anJlmasoY8TwrTLQHXI',
    TAB_NAME: 'JobOrder',
    RANGE: 'A1:ZZZ',
    lotKey: 'Lot Number',
  },
  // 🔴 Index sheet (Lot + Shades + Saved At)
  index: {
    SHEET_ID: '1Hj3JeJEKB43aYYWv8gk2UhdU6BWuEQfCg5pBlTdBMNA', // <-- replace with your Index sheet id
    TAB_NAME: 'Index',
    RANGE: 'A1:Z',
    lotKey: 'Lot Number',
    shadesKey: 'Shades',
    savedAtKey: 'Saved At',
  },
};

// Overdue threshold: 24 hours
const OVERDUE_HOURS = 24;

const buildSheetsUrl = (sheetId, tabName, range, apiKey) => {
  const encodedRange = encodeURIComponent(`${tabName}!${range}`);
  return `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodedRange}?key=${apiKey}`;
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

const normalizeLot = (v) => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]+/g, '').trim();
const normalizeShade = (s) => String(s ?? '').trim().replace(/\s+/g, ' ').toUpperCase();

const findColumnKey = (rowObj, desiredKeyCandidates = []) => {
  const keys = Object.keys(rowObj || {});
  if (!keys.length) return null;

  for (const cand of desiredKeyCandidates) if (Object.prototype.hasOwnProperty.call(rowObj, cand)) return cand;

  const normMap = new Map(keys.map((k) => [k.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), k]));
  for (const cand of desiredKeyCandidates) {
    const n = cand.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (normMap.has(n)) return normMap.get(n);
  }

  for (const k of keys) if (/\blot\b/.test(k.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim())) return k;
  return null;
};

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
    const colorCol = lowerRow.findIndex(
      (s) => s === 'color' || s === 'colour' || s === 'shade' || s === 'shade color' || s === 'shade colour'
    );

    const totalCol = lowerRow.findIndex(
      (s) => /total\s*pcs/.test(s) || s === 'total' || s === 'total qty' || s === 'qty total'
    );

    if (colorCol !== -1 && totalCol !== -1 && currentLot) {
      let k = r + 1;
      while (k < values.length) {
        const prow = values[k] || [];
        if (!prow.some((x) => norm(x))) break;
        if (/^total$/i.test(norm(prow[0]))) break;

        const shade = norm(prow[colorCol]);
        const qtyRaw = norm(prow[totalCol]);
        if (shade) {
          const qty = Number(String(qtyRaw).replace(/,/g, '')) || 0;
          if (!itemsByLot[currentLot]) itemsByLot[currentLot] = [];
          itemsByLot[currentLot].push({ shade, qty });
        }
        k++;
      }
    }
  }
  lots.delete('');
  return { lots, itemsByLot };
};

const parseNum = (v) => {
  if (v == null) return 0;
  const n = Number(String(v).toString().replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : 0;
};

const buildGeneratedMapsFromJobOrder = (rows, lotKeyName) => {
  const keys = rows.length ? Object.keys(rows[0]) : [];
  const headerByNorm = new Map(keys.map((k) => [k.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), k]));

  const challanTotalKey =
    headerByNorm.get('challan total qty') || headerByNorm.get('challan total quantity') || 'Challan Total Qty';

  const challanItemsJSONKey =
    headerByNorm.get('challan items json') || headerByNorm.get('challan items') || 'Challan Items JSON';

  const challanHistoryKey =
    headerByNorm.get('challan history json') || headerByNorm.get('challan history') || 'Challan History JSON';

  const challanCompleteKey =
    headerByNorm.get('challan complete lot') || headerByNorm.get('challan complete') || 'Challan Complete Lot';

  const totalByLot = {};
  const shadeByLot = {};
  const completeByLot = {};

  for (const r of rows) {
    const lot = normalizeLot(r[lotKeyName]);
    if (!lot) continue;

    const t = parseNum(r[challanTotalKey]);
    if (t > 0) totalByLot[lot] = (totalByLot[lot] || 0) + t;

    const compRaw = String(r[challanCompleteKey] ?? '').trim().toLowerCase();
    const comp = compRaw === 'true' || compRaw === 'yes' || compRaw === 'y' || compRaw === '1';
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

/* ===========================
   Index → Lot+Shade → SavedAt map
   =========================== */
const buildSavedAtByLotShade = (rows, { lotKey, shadesKey, savedAtKey }) => {
  const map = {};
  for (const r of rows) {
    const lot = normalizeLot(r[lotKey]);
    if (!lot) continue;

    const rawShades = String(r[shadesKey] ?? '').trim();
    if (!rawShades) continue;

    const savedAtStr = r[savedAtKey];
    const savedAtDate = savedAtStr ? new Date(savedAtStr) : null;
    if (!savedAtDate || isNaN(savedAtDate.getTime())) continue;

    const shades = rawShades.split(',').map((s) => normalizeShade(s));
    if (!map[lot]) map[lot] = {};
    for (const sh of shades) {
      if (!sh) continue;
      const prev = map[lot][sh];
      // keep the latest timestamp if duplicates
      if (!prev || savedAtDate > prev) map[lot][sh] = savedAtDate;
    }
  }
  return map; // { [lot]: { [shade]: Date } }
};

/* ===========================
   Helpers
   =========================== */
const numberFormatIN = (n) => Number(n || 0).toLocaleString('en-IN');
const uniqueSorted = (arr) => Array.from(new Set(arr.filter(Boolean))).sort((a, b) => String(a).localeCompare(String(b)));
const hoursDiff = (fromDate, to = new Date()) => {
  if (!(fromDate instanceof Date) || isNaN(fromDate)) return null;
  const ms = to.getTime() - fromDate.getTime();
  return Math.max(0, Math.floor(ms / 3600000)); // whole hours
};

/* ===========================
   COMPONENT
   =========================== */
const PrintingPendingChallans = () => {
  const [matchedRows, setMatchedRows] = useState([]);
  const [cuttingItemsByLot, setCuttingItemsByLot] = useState({});
  const [generatedByLotShade, setGeneratedByLotShade] = useState({});
  const [completeLotByLot, setCompleteLotByLot] = useState({});
  const [savedAtByLotShade, setSavedAtByLotShade] = useState({}); // ← Index map
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Track expanded lots (for “View shades”)
  const [expandedLots, setExpandedLots] = useState(() => new Set());

  // Filters / UI state
  const [search, setSearch] = useState('');
  const [partyFilter, setPartyFilter] = useState('');
  const [styleFilter, setStyleFilter] = useState('');
  const [embFilter, setEmbFilter] = useState('');
  const [minPending, setMinPending] = useState('');
  const [maxPending, setMaxPending] = useState('');
  const [sortBy, setSortBy] = useState('lot'); // 'lot' | 'pendingAsc' | 'pendingDesc'
  const [dense, setDense] = useState(false);

  const urls = useMemo(
    () => ({
      cutting: buildSheetsUrl(SOURCES.cutting.SHEET_ID, SOURCES.cutting.TAB_NAME, SOURCES.cutting.RANGE, API_KEY),
      second: buildSheetsUrl(SOURCES.second.SHEET_ID, SOURCES.second.TAB_NAME, SOURCES.second.RANGE, API_KEY),
      index: buildSheetsUrl(SOURCES.index.SHEET_ID, SOURCES.index.TAB_NAME, SOURCES.index.RANGE, API_KEY),
    }),
    []
  );

  const getLotFromRow = (row) =>
    normalizeLot(String(row['Lot Number'] ?? row['Lot No.'] ?? row['Lot'] ?? ''));

  const getPositiveQtyItemsForLot = useCallback(
    (rowOrLot) => {
      const lot = typeof rowOrLot === 'string' ? normalizeLot(rowOrLot) : getLotFromRow(rowOrLot);
      const items = cuttingItemsByLot[lot] || [];
      return items
        .map((it) => ({
          shade: String(it.shade || '').trim(),
          qty: Number(it.qty) || 0,
        }))
        .filter((it) => it.qty > 0);
    },
    [cuttingItemsByLot]
  );

  const isLotMarkedComplete = useCallback(
    (rowOrLot) => {
      const lot = typeof rowOrLot === 'string' ? normalizeLot(rowOrLot) : getLotFromRow(rowOrLot);
      return !!completeLotByLot[lot];
    },
    [completeLotByLot]
  );

  const getRemainingItemsForLot = useCallback(
    (rowOrLot) => {
      const lot = typeof rowOrLot === 'string' ? normalizeLot(rowOrLot) : getLotFromRow(rowOrLot);
      if (isLotMarkedComplete(lot)) return [];

      const cutting = getPositiveQtyItemsForLot(lot);
      const genMap = generatedByLotShade[lot] || {};

      const cuttingMap = {};
      for (const { shade, qty } of cutting) {
        const key = normalizeShade(shade);
        cuttingMap[key] = (cuttingMap[key] || 0) + qty;
      }

      const remaining = [];
      for (const key of Object.keys(cuttingMap)) {
        const cutQty = cuttingMap[key];
        const genQty = Number(genMap[key] || 0);
        const rem = Math.max(0, cutQty - genQty);
        if (rem > 0) remaining.push({ shade: key, qty: rem });
      }
      return remaining;
    },
    [generatedByLotShade, getPositiveQtyItemsForLot, isLotMarkedComplete]
  );

  const fetchAll = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      setMatchedRows([]);

      const [resCut, resSec, resIdx] = await Promise.all([
        fetchSheetsWithRetry(urls.cutting, 'mh_cache_pendingprint_cutting'),
        fetchSheetsWithRetry(urls.second, 'mh_cache_pendingprint_second'),
        fetchSheetsWithRetry(urls.index, 'mh_cache_pendingprint_index'),
      ]);

      if (resCut?.error) throw new Error(resCut.error.message || 'Cutting fetch error');
      if (resSec?.error) throw new Error(resSec.error.message || 'JobOrder fetch error');
      if (resIdx?.error) throw new Error(resIdx.error.message || 'Index fetch error');

      const cuttingVals = resCut.values || [];
      const sec = rowsToObjects(resSec.values);
      const idx = rowsToObjects(resIdx.values);

      if (!cuttingVals.length) throw new Error('Cutting sheet returned no rows.');
      if (!sec.length) throw new Error('JobOrder returned no rows.');

      const secKey = findColumnKey(sec[0], [SOURCES.second.lotKey]);
      const embKey = findColumnKey(sec[0], ['Print', 'Printing', 'Design', 'Design Name']);
      if (!secKey) throw new Error(`Could not find JobOrder lot column (${SOURCES.second.lotKey}).`);

      const { shadeByLot, completeByLot } = buildGeneratedMapsFromJobOrder(sec, secKey);
      setGeneratedByLotShade(shadeByLot);
      setCompleteLotByLot(completeByLot);

      const { lots, itemsByLot } = parseCuttingSheet(cuttingVals);
      setCuttingItemsByLot(itemsByLot);

      // Build SavedAt map from Index
      if (SOURCES.index.SHEET_ID !== 'PUT_INDEX_SHEET_ID_HERE' && idx.length) {
        const lotKey = findColumnKey(idx[0], [SOURCES.index.lotKey]) || SOURCES.index.lotKey;
        const shadesKey = findColumnKey(idx[0], [SOURCES.index.shadesKey]) || SOURCES.index.shadesKey;
        const savedAtKey = findColumnKey(idx[0], [SOURCES.index.savedAtKey]) || SOURCES.index.savedAtKey;
        const map = buildSavedAtByLotShade(idx, { lotKey, shadesKey, savedAtKey });
        setSavedAtByLotShade(map);
      } else {
        setSavedAtByLotShade({});
      }

      const isNAish = (v) => {
        const s = String(v ?? '').trim().toLowerCase();
        return !s || s === 'na' || s === 'n/a' || s === '-' || s === 'not applicable';
      };

      const filtered = sec.filter((r) => {
        const v = normalizeLot(r[secKey]);
        if (!(v && lots.has(v))) return false;
        if (!embKey) return true;
        return !isNAish(r[embKey]);
      });

      setMatchedRows(filtered);
    } catch (e) {
      setError(e.message || 'Failed to fetch');
    } finally {
      setLoading(false);
    }
  }, [urls.cutting, urls.second, urls.index]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Build pending challans (base dataset) + compute lot-level age (max hours among its pending shades)
  const pendingChallans = useMemo(() => {
    const pending = [];
    matchedRows.forEach((row) => {
      const lot = getLotFromRow(row);
      const remainingItems = getRemainingItemsForLot(lot);
      if (remainingItems.length > 0 && !isLotMarkedComplete(lot)) {
        const party = String(row['Party Name'] ?? row['Party'] ?? row['Buyer'] ?? row['Customer'] ?? '').trim();
        const style = String(row['Style'] ?? row['Style No'] ?? row['Style Name'] ?? '').trim();
        const emb = String(row['Print'] ?? row['Printing'] ?? row['Design'] ?? row['Design Name'] ?? '').trim();

        // Shade-level ages (from Index)
        const shadeAges = remainingItems.map((it) => {
          const saved = savedAtByLotShade?.[lot]?.[normalizeShade(it.shade)] || null;
          const hrs = saved ? hoursDiff(saved) : null;
          return { shade: it.shade, qty: it.qty, savedAt: saved, ageHours: hrs };
        });

        // Lot-level pending age: take max hours across its pending shades (so if any shade overdue, lot shows overdue)
        const lotAgeHours = shadeAges.reduce((max, s) => (s.ageHours != null ? Math.max(max, s.ageHours) : max), 0);
        const anyAgeKnown = shadeAges.some((s) => s.ageHours != null);

        pending.push({
          lot,
          party,
          style,
          emb,
          pendingItems: shadeAges, // includes ageHours now
          totalPending: remainingItems.reduce((sum, item) => sum + item.qty, 0),
          lotAgeHours: anyAgeKnown ? lotAgeHours : null,
          rowData: row,
        });
      }
    });
    return pending.sort((a, b) => a.lot.localeCompare(b.lot));
  }, [matchedRows, getRemainingItemsForLot, isLotMarkedComplete, savedAtByLotShade]);

  // Distinct options for filters
  const partyOptions = useMemo(() => uniqueSorted(pendingChallans.map((d) => d.party)), [pendingChallans]);
  const styleOptions = useMemo(() => uniqueSorted(pendingChallans.map((d) => d.style)), [pendingChallans]);
  const embOptions = useMemo(() => uniqueSorted(pendingChallans.map((d) => d.emb)), [pendingChallans]);

  // Apply UI filters
  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();

    let data = pendingChallans.filter((d) => {
      const matchesSearch =
        !q ||
        d.lot.toLowerCase().includes(q) ||
        (d.party || '').toLowerCase().includes(q) ||
        (d.style || '').toLowerCase().includes(q) ||
        (d.emb || '').toLowerCase().includes(q) ||
        d.pendingItems.some((it) => (it.shade || '').toLowerCase().includes(q));

      const matchesParty = !partyFilter || d.party === partyFilter;
      const matchesStyle = !styleFilter || d.style === styleFilter;
      const matchesEmb = !embFilter || d.emb === embFilter;

      const minOk = !minPending || d.totalPending >= Number(minPending);
      const maxOk = !maxPending || d.totalPending <= Number(maxPending);

      return matchesSearch && matchesParty && matchesStyle && matchesEmb && minOk && maxOk;
    });

    if (sortBy === 'pendingAsc') data = data.slice().sort((a, b) => a.totalPending - b.totalPending);
    else if (sortBy === 'pendingDesc') data = data.slice().sort((a, b) => b.totalPending - a.totalPending);
    else data = data.slice().sort((a, b) => a.lot.localeCompare(b.lot));

    return data;
  }, [pendingChallans, search, partyFilter, styleFilter, embFilter, minPending, maxPending, sortBy]);

  // Stats for UI
  const stats = useMemo(() => {
    const lots = filteredData.length;
    const totalPieces = filteredData.reduce((acc, d) => acc + d.totalPending, 0);
    const parties = new Set(filteredData.map((d) => d.party).filter(Boolean)).size;
    let shadeCount = 0;
    filteredData.forEach((d) => (shadeCount += d.pendingItems.length));
    return { lots, totalPieces, parties, shades: shadeCount };
  }, [filteredData]);

  /* ===========================
     EXPORTS (unchanged layout)
     =========================== */
  const buildFlatRows = (rows) => {
    const flat = [];
    rows.forEach((d) => {
      if (!d.pendingItems.length) {
        flat.push({
          Lot: d.lot,
          Party: d.party,
          Style: d.style,
          Printing: d.emb,
          Shade: '',
          Qty: 0,
          'Total Pending (Lot)': d.totalPending,
        });
      } else {
        d.pendingItems.forEach((it) => {
          flat.push({
            Lot: d.lot,
            Party: d.party,
            Style: d.style,
            Printing: d.emb,
            Shade: it.shade,
            Qty: it.qty,
            'Total Pending (Lot)': d.totalPending,
          });
        });
      }
    });
    return flat;
  };

  const exportToCSV = (rows, filename = 'pending_challans_grouped_readable.csv') => {
    if (!rows?.length) return;

    const headers = ['Lot', 'Party', 'Style', 'Embroidery', 'Shade', 'Qty', 'Total Pending (Lot)'];
    const esc = (v) => {
      const s = String(v ?? '').replace(/"/g, '""');
      return /[",\n]/.test(s) ? `"${s}"` : s;
    };

    const csvLines = [];
    csvLines.push(headers.join(','));

    rows.forEach((d, idx) => {
      const lot = d.lot ?? '';
      const party = d.party ?? '';
      const style = d.style ?? '';
      const emb = d.emb ?? '';
      const total = d.totalPending ?? 0;
      const items = Array.isArray(d.pendingItems) ? d.pendingItems : [];

      if (idx > 0) csvLines.push(''); // spacer

      const banner = `▶ LOT ${lot} — Party: ${party || '-'} • Style: ${style || '-'} • Emb: ${emb || '-'} • Total: ${total}`;
      csvLines.push([esc(banner), '', '', '', '', '', ''].join(','));

      if (items.length === 0) {
        csvLines.push([esc(lot), esc(party), esc(style), esc(emb), '', '', esc(total)].join(','));
        return;
      }

      const first = items[0];
      csvLines.push([esc(lot), esc(party), esc(style), esc(emb), esc(first.shade ?? ''), esc(first.qty ?? 0), esc(total)].join(','));

      for (let i = 1; i < items.length; i++) {
        const it = items[i];
        csvLines.push(['', '', '', '', esc(it.shade ?? ''), esc(it.qty ?? 0), ''].join(','));
      }
    });

    const csv = csvLines.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportToXLSXStyled = async (rows) => {
    if (!rows?.length) return;

    let XLSX;
    let supportsStyles = false;
    try {
      XLSX = (await import('xlsx-js-style')).default || (await import('xlsx-js-style'));
      supportsStyles = true;
    } catch {
      try {
        XLSX = (await import('xlsx')).default || (await import('xlsx'));
      } catch (err) {
        console.warn('xlsx not available, falling back to CSV.', err);
        exportToCSV(rows, 'pending_challans_grouped_readable.csv');
        return;
      }
    }

    const data = [];
    const header = ['Lot', 'Party', 'Style', 'Embroidery', 'Shade', 'Qty', 'Total Pending (Lot)'];
    data.push(header);

    rows.forEach((d, idx) => {
      const lot = d.lot ?? '';
      const party = d.party ?? '';
      const style = d.style ?? '';
      const emb = d.emb ?? '';
      const total = d.totalPending ?? 0;
      const items = Array.isArray(d.pendingItems) ? d.pendingItems : [];

      if (idx > 0) data.push(['', '', '', '', '', '', '']); // spacer
      const banner = `▶ LOT ${lot} — Party: ${party || '-'} • Style: ${style || '-'} • Emb: ${emb || '-'} • Total: ${total}`;
      data.push([banner, '', '', '', '', '', '']);

      if (items.length === 0) {
        data.push([lot, party, style, emb, '', '', total]);
      } else {
        const first = items[0];
        data.push([lot, party, style, emb, first.shade ?? '', first.qty ?? 0, total]);
        for (let i = 1; i < items.length; i++) {
          const it = items[i];
          data.push(['', '', '', '', it.shade ?? '', it.qty ?? 0, '']);
        }
      }
    });

    const ws = XLSX.utils.aoa_to_sheet(data);

    ws['!cols'] = [{ wch: 36 }, { wch: 20 }, { wch: 16 }, { wch: 24 }, { wch: 20 }, { wch: 10 }, { wch: 18 }];
    ws['!freeze'] = { xSplit: 0, ySplit: 1 };
    ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: 0, c: header.length - 1 } }) };

    if (supportsStyles) {
      const range = XLSX.utils.decode_range(ws['!ref']);
      for (let R = range.s.r; R <= range.e.r; ++R) {
        const cellA = ws[XLSX.utils.encode_cell({ r: R, c: 0 })];
        const aVal = cellA?.v || '';
        let rowType = 'normal';
        if (R === 0) rowType = 'header';
        else if (aVal === '' && (ws[XLSX.utils.encode_cell({ r: R, c: 1 })]?.v || '') === '') rowType = 'spacer';
        else if (typeof aVal === 'string' && aVal.startsWith('▶ LOT')) rowType = 'banner';

        for (let C = range.s.c; C <= range.e.c; ++C) {
          const addr = XLSX.utils.encode_cell({ r: R, c: C });
          ws[addr] = ws[addr] || { t: 's', v: '' };
          const baseBorder = { top: { style: 'thin', color: { rgb: 'E5E7EB' } }, bottom: { style: 'thin', color: { rgb: 'E5E7EB' } } };

          if (rowType === 'header') {
            ws[addr].s = {
              fill: { fgColor: { rgb: '1A56DB' } },
              font: { bold: true, color: { rgb: 'FFFFFF' } },
              alignment: { vertical: 'center', horizontal: 'center' },
              border: baseBorder,
            };
            continue;
          }
          if (rowType === 'spacer') {
            ws[addr].s = { fill: { fgColor: { rgb: 'F8FAFC' } } };
            continue;
          }
          if (rowType === 'banner') {
            ws[addr].s = {
              fill: { fgColor: { rgb: 'EFF6FF' } },
              font: { bold: C === 0 },
              alignment: { vertical: 'center', horizontal: C === 0 ? 'left' : 'center' },
              border: { top: { style: 'thin', color: { rgb: 'BFDBFE' } }, bottom: { style: 'thin', color: { rgb: 'BFDBFE' } } },
            };
            continue;
          }

          const zebra = R % 2 === 0 ? 'FFFFFF' : 'F9FAFB';
          ws[addr].s = {
            fill: { fgColor: { rgb: zebra } },
            font: { bold: false, color: { rgb: '111827' } },
            alignment: { vertical: 'center', horizontal: C >= 5 ? 'right' : 'left' },
            border: baseBorder,
            numFmt: C >= 5 ? '#,##0' : undefined,
          };
        }
      }
    }

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Pending');
    XLSX.writeFile(wb, 'pending_challans_styled.xlsx');
  };

  const exportToPDF = async (rows) => {
    if (!rows?.length) return;
    try {
      const jsPDFmod = await import('jspdf');
      const jsPDF = jsPDFmod.default || jsPDFmod;
      const autoTableMod = await import('jspdf-autotable');
      const autoTable = autoTableMod.default || autoTableMod;

      const BRAND = [26, 86, 219];
      const INK = [255, 255, 255];
      const BORDER = [205, 210, 220];
      const SUBTLE = [245, 247, 255];
      const GRID = [220, 224, 235];
      const TEXT = [32, 33, 36];
      const TEXT_DIM = [90, 96, 110];

      const doc = new jsPDF('p', 'pt', 'a4');
      const dateStr = new Date().toLocaleString();
      const M = 40;
      const HEADER_H = 64;
      const FOOTER_H = 24;
      const PAGE_PAD = 16;

      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const contentW = pageW - M * 2;

      const drawFrameHeaderFooter = () => {
        doc.setFillColor(...BRAND);
        doc.rect(0, 0, pageW, HEADER_H, 'F');

        doc.setDrawColor(...BORDER);
        doc.setLineWidth(0.9);
        doc.roundedRect(PAGE_PAD, PAGE_PAD, pageW - PAGE_PAD * 2, pageH - PAGE_PAD * 2, 8, 8);

        doc.setTextColor(...INK);
        doc.setFontSize(14);
        doc.text('Pending Challans — Grouped by Lot', M, 30);
        doc.setFontSize(9);
        doc.text(`Generated: ${dateStr}`, M, 46);

        const pageNo = String(doc.getNumberOfPages());
        doc.setDrawColor(...BORDER);
        doc.setLineWidth(0.7);
        doc.line(PAGE_PAD, pageH - FOOTER_H, pageW - PAGE_PAD, pageH - FOOTER_H);
        doc.setTextColor(120);
        doc.setFontSize(9);
        doc.text(`Page ${pageNo}`, pageW - M, pageH - 10, { align: 'right' });
      };

      const didDrawPageHook = () => drawFrameHeaderFooter();

      let y = HEADER_H + 20;

      const lotsCount = rows.length;
      const totalPieces = rows.reduce((s, d) => s + (d.totalPending || 0), 0);
      const shadeLines = rows.reduce((s, d) => s + (d.pendingItems?.length || 0), 0);
      const partiesCount = new Set(rows.map((d) => d.party).filter(Boolean)).size;

      const chips = [
        `Lots: ${lotsCount}`,
        `Total pieces: ${totalPieces.toLocaleString('en-IN')}`,
        `Shade lines: ${shadeLines.toLocaleString('en-IN')}`,
        `Parties: ${partiesCount}`,
      ];

      const drawChip = (x, baselineY, text) => {
        const padX = 10;
        doc.setFontSize(10);
        const tw = doc.getTextWidth(text);
        const w = tw + padX * 2;
        const h = 22;

        doc.setFillColor(...SUBTLE);
        doc.setDrawColor(210, 220, 255);
        doc.roundedRect(x, baselineY - h + 6, w, h, 7, 7, 'FD');

        doc.setTextColor(...TEXT);
        doc.text(text, x + padX, baselineY);
        return w + 10;
      };

      let cx = M;
      const chipBaseline = y + 10;
      chips.forEach((t) => {
        const estWidth = doc.getTextWidth(t) + 10 * 2 + 10;
        if (cx + estWidth > pageW - M) {
          y += 28;
          cx = M;
        }
        cx += drawChip(cx, chipBaseline, t);
      });
      y += 34;

      const ensureSpace = (need) => {
        if (y + need > pageH - FOOTER_H - 20) {
          doc.addPage();
          y = HEADER_H + 20;
        }
      };

      const drawLotHeader = (d) => {
        ensureSpace(44);
        doc.setFillColor(240, 245, 255);
        doc.setDrawColor(185, 196, 230);
        doc.roundedRect(M, y, contentW, 24, 6, 6, 'FD');

        doc.setTextColor(...TEXT);
        doc.setFontSize(11);
        doc.text(
          `Lot ${d.lot} — ${d.pendingItems.length} pending shades — Total: ${d.totalPending.toLocaleString('en-IN')}`,
          M + 8,
          y + 16
        );

        const party = d.party || '-';
        const style = d.style || '-';
        const emb = d.emb || '-';
        doc.setTextColor(...TEXT_DIM);
        doc.setFontSize(10);
        doc.text(`Party: ${party}   •   Style: ${style}   •   Emb: ${emb}`, M, y + 36);
        y += 44;
      };

      drawFrameHeaderFooter();

      for (const d of rows) {
        drawLotHeader(d);

        const body = (d.pendingItems || []).map((it) => [it.shade, (it.qty ?? 0).toLocaleString('en-IN')]);

        autoTable(doc, {
          startY: y,
          head: [['Shade', 'Qty']],
          body,
          margin: { left: M, right: M, top: HEADER_H + 12, bottom: FOOTER_H + 10 },
          styles: { fontSize: 9, textColor: TEXT, lineWidth: 0.4, lineColor: GRID },
          headStyles: { fillColor: BRAND, textColor: INK, fontStyle: 'bold', halign: 'left' },
          bodyStyles: { fillColor: [255, 255, 255] },
          alternateRowStyles: { fillColor: [249, 250, 255] },
          columnStyles: { 1: { halign: 'right' } },
          didDrawPage: didDrawPageHook,
        });

        y = doc.lastAutoTable.finalY + 16;
      }

      doc.save('pending_challans_grouped.pdf');
    } catch (err) {
      console.warn('jspdf not available, printing grouped view instead.', err);
      const lotsCount = rows.length;
      const totalPieces = rows.reduce((s, d) => s + (d.totalPending || 0), 0);
      const shadeLines = rows.reduce((s, d) => s + (d.pendingItems?.length || 0), 0);
      const partiesCount = new Set(rows.map((d) => d.party).filter(Boolean)).size;

      const html = `
        <html>
          <head>
            <title>Pending Challans — Grouped by Lot</title>
            <style>
              @media print { @page { margin: 18mm; } .page-border { border: 1px solid #cdd2dc; border-radius: 8px; padding: 16px; } }
              body{font:12px Arial, sans-serif; margin:0; background:#f8f9ff;}
              .banner{background:#1a56db;color:#fff;padding:14px 20px;border-radius:0 0 8px 8px}
              .wrap{padding:20px}
              .chips{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 6px}
              .chip{background:#f4f7ff;border:1px solid #d2daf3;border-radius:999px;padding:6px 10px;font-size:11px}
              .lot{margin:14px 0 18px;page-break-inside:avoid}
              .lot-head{background:#f0f5ff;border:1px solid #bcc7ea;border-radius:6px;padding:8px 10px;font-weight:600}
              .lot-sub{color:#5a606e;font-size:11px;margin:6px 2px 8px}
              table{border-collapse:collapse;width:100%;font-size:11px}
              th,td{border:1px solid #dce0eb;padding:6px 8px;text-align:left}
              th{background:#1a56db;color:#fff}
              tbody tr:nth-child(even){background:#f9faff}
              .page-border{margin:18px}
              .footer{border-top:1px solid #cdd2dc;margin-top:16px;padding-top:8px;color:#6b7280;font-size:11px;text-align:right}
            </style>
          </head>
          <body>
            <div class="page-border">
              <div class="banner">
                <div style="font-size:14px;font-weight:700">Pending Challans — Grouped by Lot</div>
                <div style="font-size:11px;opacity:.9">Generated: ${new Date().toLocaleString()}</div>
              </div>
              <div class="wrap">
                <div class="chips">
                  <div class="chip">Lots: ${lotsCount}</div>
                  <div class="chip">Total pieces: ${totalPieces.toLocaleString('en-IN')}</div>
                  <div class="chip">Shade lines: ${shadeLines.toLocaleString('en-IN')}</div>
                  <div class="chip">Parties: ${partiesCount}</div>
                </div>
                ${rows
          .map(
            (d) => `
                    <div class="lot">
                      <div class="lot-head">Lot ${d.lot} — ${d.pendingItems.length} pending shades — Total: ${Number(
              d.totalPending || 0
            ).toLocaleString('en-IN')}</div>
                      <div class="lot-sub">Party: ${d.party || '-'} • Style: ${d.style || '-'} • Emb: ${d.emb || '-'}</div>
                      <table>
                        <thead><tr><th>Shade</th><th style="text-align:right">Qty</th></tr></thead>
                        <tbody>
                          ${(d.pendingItems || [])
                .map(
                  (it) =>
                    `<tr><td>${it.shade}</td><td style="text-align:right">${Number(
                      it.qty || 0
                    ).toLocaleString('en-IN')}</td></tr>`
                )
                .join('') || `<tr><td colspan="2">No pending shades</td></tr>`
              }
                        </tbody>
                      </table>
                    </div>`
          )
          .join('')}
                <div class="footer">Printed ${new Date().toLocaleString()}</div>
              </div>
            </div>
            <script>window.onload = () => window.print();</script>
          </body>
        </html>`;
      const w = window.open('', '_blank');
      if (w) {
        w.document.open();
        w.document.write(html);
        w.document.close();
      }
    }
  };

  /* ===========================
     RENDER
     =========================== */

  const sharedStyles = `
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Outfit:wght@600;700;800&family=JetBrains+Mono:wght@600;700&display=swap');

    .ppc-wrap {
      width: 100%;
      min-height: calc(100vh - 64px);
      padding: 22px 28px 56px;
      background:
        radial-gradient(circle at 0% 0%, rgba(14, 165, 233, 0.08) 0%, transparent 40%),
        radial-gradient(circle at 100% 10%, rgba(99, 102, 241, 0.08) 0%, transparent 38%),
        linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%);
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      color: #0f172a;
      box-sizing: border-box;
    }
    .ppc-wrap * { box-sizing: border-box; }

    @keyframes ppcWaveSlide {
      0% { transform: translateX(0); }
      100% { transform: translateX(-50%); }
    }
    @keyframes ppcWaveReverse {
      0% { transform: translateX(-50%); }
      100% { transform: translateX(0); }
    }
    @keyframes ppcSpin {
      to { transform: rotate(360deg); }
    }
    @keyframes ppcShimmer {
      0% { background-position: -400px 0; }
      100% { background-position: 400px 0; }
    }

    /* Wavy Hero */
    .ppc-hero {
      position: relative;
      overflow: hidden;
      border-radius: 22px;
      padding: 24px 26px 26px;
      background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #0f4c81 100%);
      color: #ffffff;
      box-shadow: 0 20px 44px -14px rgba(15, 23, 42, 0.45);
      border: 1px solid rgba(148, 163, 184, 0.22);
      margin-bottom: 20px;
    }
    .ppc-waves {
      position: absolute;
      inset: auto 0 -1px 0;
      height: 54px;
      pointer-events: none;
      overflow: hidden;
    }
    .ppc-wave {
      position: absolute;
      bottom: 0;
      left: 0;
      width: 200%;
      height: 100%;
    }
    .ppc-wave-1 { animation: ppcWaveSlide 16s linear infinite; }
    .ppc-wave-2 { animation: ppcWaveReverse 22s linear infinite; }
    .ppc-wave-1 path { fill: rgba(56, 189, 248, 0.14); }
    .ppc-wave-2 path { fill: rgba(255, 255, 255, 0.08); }

    .ppc-hero-top {
      position: relative;
      z-index: 2;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }
    .ppc-hero-left {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .ppc-back-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 9px 14px;
      border-radius: 12px;
      border: 1px solid rgba(255, 255, 255, 0.24);
      background: rgba(255, 255, 255, 0.12);
      backdrop-filter: blur(8px);
      color: #ffffff;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.2s ease;
    }
    .ppc-back-btn:hover {
      background: rgba(255, 255, 255, 0.22);
      transform: translateX(-2px);
    }
    .ppc-hero-title {
      margin: 0;
      font-family: 'Outfit', sans-serif;
      font-size: 24px;
      font-weight: 800;
      color: #ffffff;
      letter-spacing: -0.02em;
    }
    .ppc-hero-sub {
      margin: 3px 0 0;
      font-size: 13px;
      color: #cbd5e1;
    }
    .ppc-kicker {
      padding: 6px 14px;
      border-radius: 9999px;
      background: rgba(56, 189, 248, 0.18);
      border: 1px solid rgba(125, 211, 252, 0.35);
      color: #bae6fd;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    /* Stats */
    .ppc-stats {
      position: relative;
      z-index: 2;
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
      margin-top: 18px;
    }
    @media (max-width: 1024px) { .ppc-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 600px) { .ppc-stats { grid-template-columns: 1fr; } }
    .ppc-stat {
      background: rgba(255, 255, 255, 0.1);
      backdrop-filter: blur(10px);
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 16px;
      padding: 14px 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .ppc-stat-lbl {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #cbd5e1;
    }
    .ppc-stat-num {
      font-family: 'Outfit', sans-serif;
      font-size: 26px;
      font-weight: 800;
      color: #ffffff;
      margin-top: 2px;
    }
    .ppc-stat-pill {
      padding: 4px 10px;
      border-radius: 9999px;
      background: rgba(255, 255, 255, 0.14);
      border: 1px solid rgba(255, 255, 255, 0.2);
      color: #e0f2fe;
      font-size: 11px;
      font-weight: 700;
    }

    /* Controls Bento Card */
    .ppc-controls {
      background: #ffffff;
      border: 1px solid #dbe4f0;
      border-radius: 18px;
      padding: 16px 18px;
      box-shadow: 0 10px 26px -10px rgba(15, 23, 42, 0.08);
      margin-bottom: 18px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .ppc-controls-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .ppc-search {
      flex: 1;
      min-width: 240px;
      padding: 10px 14px;
      border-radius: 11px;
      border: 1.5px solid #cbd5e1;
      background: #f8fafc;
      color: #0f172a;
      font-size: 13.5px;
      font-weight: 600;
      outline: none;
      transition: all 0.2s ease;
    }
    .ppc-search:focus, .ppc-input:focus, .ppc-select:focus {
      background: #ffffff;
      border-color: #4f46e5;
      box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.12);
    }
    .ppc-filters-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 10px;
      align-items: center;
    }
    .ppc-input, .ppc-select {
      width: 100%;
      padding: 9px 12px;
      border-radius: 10px;
      border: 1.5px solid #cbd5e1;
      background: #ffffff;
      color: #0f172a;
      font-size: 13px;
      font-weight: 600;
      outline: none;
    }
    .ppc-switch {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border-radius: 10px;
      border: 1.5px solid #cbd5e1;
      background: #f8fafc;
      color: #334155;
      font-size: 12.5px;
      font-weight: 700;
      cursor: pointer;
      user-select: none;
    }
    .ppc-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .ppc-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 9px 14px;
      border-radius: 10px;
      border: 1.5px solid #cbd5e1;
      background: #ffffff;
      color: #1e293b;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.18s ease;
    }
    .ppc-btn:hover:not(:disabled) {
      background: #f1f5f9;
      border-color: #94a3b8;
      transform: translateY(-1px);
    }
    .ppc-btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .ppc-btn-primary {
      background: linear-gradient(135deg, #4f46e5, #0ea5e9);
      border-color: transparent;
      color: #ffffff;
      box-shadow: 0 6px 16px rgba(79, 70, 229, 0.28);
    }
    .ppc-btn-primary:hover:not(:disabled) {
      background: linear-gradient(135deg, #4338ca, #0284c7);
      box-shadow: 0 8px 20px rgba(79, 70, 229, 0.36);
    }

    /* Table Card */
    .ppc-table-card {
      background: #ffffff;
      border: 1px solid #dbe4f0;
      border-radius: 18px;
      box-shadow: 0 12px 30px -10px rgba(15, 23, 42, 0.08);
      overflow: hidden;
    }
    .ppc-table-wrap {
      overflow: auto;
      max-height: clamp(440px, 68vh, 84vh);
    }
    table.ppc-table {
      width: 100%;
      min-width: 1080px;
      border-collapse: collapse;
      font-size: 13.5px;
    }
    table.ppc-table thead th {
      position: sticky;
      top: 0;
      z-index: 5;
      background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%);
      color: #ffffff;
      text-align: left;
      font-size: 11.5px;
      font-weight: 800;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      padding: 13px 16px;
      border-right: 1px solid rgba(255, 255, 255, 0.12);
      white-space: nowrap;
    }
    table.ppc-table thead th:last-child { border-right: none; }
    table.ppc-table tbody td {
      padding: 13px 16px;
      color: #1e293b;
      border-bottom: 1px solid #e2e8f0;
      border-right: 1px solid #e2e8f0;
      vertical-align: top;
    }
    table.ppc-table tbody td:last-child { border-right: none; }
    table.ppc-table tbody tr:nth-child(even) { background: #f8fafc; }
    table.ppc-table tbody tr:hover { background: #eef2ff; }
    table.ppc-table tbody.dense td { padding: 8px 12px; }

    .ppc-lot-pill {
      display: inline-block;
      font-family: 'JetBrains Mono', monospace;
      font-weight: 800;
      font-size: 13.5px;
      color: #4338ca;
      background: #eef2ff;
      border: 1px solid #c7d2fe;
      padding: 3px 9px;
      border-radius: 8px;
    }
    .ppc-shade-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 8px;
      border: 1.5px solid #c7d2fe;
      background: #eef2ff;
      color: #3730a3;
      font-size: 12.5px;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .ppc-shade-btn:hover {
      background: #4f46e5;
      border-color: #4f46e5;
      color: #ffffff;
    }
    .ppc-shade-drawer {
      margin-top: 8px;
      max-height: 220px;
      overflow-y: auto;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      background: #ffffff;
      box-shadow: 0 4px 12px rgba(15, 23, 42, 0.06);
    }
    .ppc-shade-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 7px 11px;
      border-bottom: 1px solid #f1f5f9;
      font-size: 12.5px;
      font-weight: 600;
    }
    .ppc-shade-item:last-child { border-bottom: none; }
    .ppc-shade-meta { font-size: 11px; color: #64748b; }
    .ppc-pending-pill {
      display: inline-block;
      background: #fef3c7;
      border: 1px solid #fcd34d;
      color: #b45309;
      padding: 4px 10px;
      border-radius: 8px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }
    .ppc-age-badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 8px;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      color: #334155;
      font-weight: 700;
      font-size: 12.5px;
    }
    .ppc-age-badge.overdue {
      background: #fef2f2;
      border-color: #fca5a5;
      color: #dc2626;
    }
    .ppc-shade-age {
      font-size: 11px;
      padding: 2px 7px;
      border-radius: 9999px;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      color: #475569;
    }
    .ppc-shade-age.overdue {
      background: #fef2f2;
      border-color: #fca5a5;
      color: #dc2626;
    }

    /* Loading & Empty States */
    .ppc-loader-card {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 16px;
      padding: 28px 24px;
      border-radius: 16px;
      background: #ffffff;
      border: 1px solid #dbe4f0;
      box-shadow: 0 10px 26px -8px rgba(15, 23, 42, 0.08);
      margin-bottom: 16px;
    }
    .ppc-spinner {
      width: 42px;
      height: 42px;
      border-radius: 50%;
      border: 4px solid #e2e8f0;
      border-top-color: #4f46e5;
      border-right-color: #0ea5e9;
      animation: ppcSpin 0.8s linear infinite;
      flex-shrink: 0;
    }
    .ppc-loader-title { font-size: 16px; font-weight: 800; color: #0f172a; }
    .ppc-loader-sub { font-size: 13px; color: #64748b; margin-top: 2px; }
    .ppc-skel-table {
      background: #ffffff;
      border: 1px solid #dbe4f0;
      border-radius: 16px;
      overflow: hidden;
    }
    .ppc-skel-row {
      display: grid;
      grid-template-columns: 0.9fr 1.2fr 1.2fr 1fr 1.3fr 0.9fr 0.9fr;
      gap: 14px;
      padding: 15px 18px;
      border-bottom: 1px solid #f1f5f9;
    }
    .ppc-skel-row:last-child { border-bottom: none; }
    .ppc-skel-bar {
      height: 14px;
      border-radius: 6px;
      background: linear-gradient(90deg, #f1f5f9 20%, #e2e8f0 50%, #f1f5f9 80%);
      background-size: 400px 100%;
      animation: ppcShimmer 1.35s infinite linear;
    }
    .ppc-empty {
      padding: 56px 20px;
      text-align: center;
      color: #64748b;
    }
    .ppc-empty .emoji { font-size: 38px; margin-bottom: 8px; }
    .ppc-empty h3 { margin: 0 0 6px; color: #0f172a; font-size: 18px; }
    .ppc-alert {
      padding: 14px 18px;
      border-radius: 14px;
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #991b1b;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
  `;

  if (loading) {
    return (
      <div className="ppc-wrap">
        <style>{sharedStyles}</style>
        <div className="ppc-hero">
          <div className="ppc-waves" aria-hidden="true">
            <svg className="ppc-wave ppc-wave-1" viewBox="0 0 1440 120" preserveAspectRatio="none">
              <path d="M0,64 C240,110 480,10 720,58 C960,106 1200,20 1440,64 L1440,120 L0,120 Z" />
            </svg>
            <svg className="ppc-wave ppc-wave-2" viewBox="0 0 1440 120" preserveAspectRatio="none">
              <path d="M0,78 C320,24 640,116 960,64 C1180,28 1320,86 1440,70 L1440,120 L0,120 Z" />
            </svg>
          </div>
          <div className="ppc-hero-top">
            <div className="ppc-hero-left">
              <button className="ppc-back-btn" onClick={() => window.history.back()} title="Back">← Back</button>
              <div>
                <h1 className="ppc-hero-title">Pending Printing Challans</h1>
                <p className="ppc-hero-sub">Lots with pending challans to generate, including specific shades and quantities.</p>
              </div>
            </div>
            <span className="ppc-kicker">Printing Suite</span>
          </div>
        </div>

        <div className="ppc-loader-card" role="status" aria-live="polite">
          <div className="ppc-spinner" aria-hidden="true" />
          <div>
            <div className="ppc-loader-title">Loading Pending Printing Challans…</div>
            <div className="ppc-loader-sub">Fetching Cutting, JobOrder, Index &amp; Printing Challan records from Google Sheets</div>
          </div>
        </div>

        <div className="ppc-skel-table" aria-hidden="true">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="ppc-skel-row">
              <div className="ppc-skel-bar" />
              <div className="ppc-skel-bar" />
              <div className="ppc-skel-bar" />
              <div className="ppc-skel-bar" />
              <div className="ppc-skel-bar" />
              <div className="ppc-skel-bar" />
              <div className="ppc-skel-bar" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="ppc-wrap">
        <style>{sharedStyles}</style>
        <div role="alert" className="ppc-alert">
          <span>⚠️ {error}</span>
          <button className="ppc-btn" onClick={fetchAll}>⟳ Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className="ppc-wrap">
      <style>{sharedStyles}</style>

      {/* WAVY HERO */}
      <div className="ppc-hero">
        <div className="ppc-waves" aria-hidden="true">
          <svg className="ppc-wave ppc-wave-1" viewBox="0 0 1440 120" preserveAspectRatio="none">
            <path d="M0,64 C240,110 480,10 720,58 C960,106 1200,20 1440,64 L1440,120 L0,120 Z" />
          </svg>
          <svg className="ppc-wave ppc-wave-2" viewBox="0 0 1440 120" preserveAspectRatio="none">
            <path d="M0,78 C320,24 640,116 960,64 C1180,28 1320,86 1440,70 L1440,120 L0,120 Z" />
          </svg>
        </div>

        <div className="ppc-hero-top">
          <div className="ppc-hero-left">
            <button className="ppc-back-btn" onClick={() => window.history.back()} title="Back">← Back</button>
            <div>
              <h1 className="ppc-hero-title">Pending Printing Challans</h1>
              <p className="ppc-hero-sub">Lots with pending challans to generate, including specific shades and quantities.</p>
            </div>
          </div>
          <span className="ppc-kicker">Printing Suite</span>
        </div>

        {/* Stats */}
        <div className="ppc-stats">
          <div className="ppc-stat">
            <div>
              <div className="ppc-stat-lbl">Pending Lots</div>
              <div className="ppc-stat-num">{numberFormatIN(stats.lots)}</div>
            </div>
            <span className="ppc-stat-pill">Lots</span>
          </div>
          <div className="ppc-stat">
            <div>
              <div className="ppc-stat-lbl">Pending Pieces</div>
              <div className="ppc-stat-num">{numberFormatIN(stats.totalPieces)}</div>
            </div>
            <span className="ppc-stat-pill">Qty</span>
          </div>
          <div className="ppc-stat">
            <div>
              <div className="ppc-stat-lbl">Parties</div>
              <div className="ppc-stat-num">{numberFormatIN(stats.parties)}</div>
            </div>
            <span className="ppc-stat-pill">Unique</span>
          </div>
          <div className="ppc-stat">
            <div>
              <div className="ppc-stat-lbl">Shades</div>
              <div className="ppc-stat-num">{numberFormatIN(stats.shades)}</div>
            </div>
            <span className="ppc-stat-pill">Lines</span>
          </div>
        </div>
      </div>

      {/* Filters + Actions */}
      <section className="ppc-controls" aria-label="Controls">
        <div className="ppc-controls-top">
          <input
            className="ppc-search"
            placeholder="🔍 Search (Lot / Party / Style / Printing / Shade)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="ppc-actions">
            <button
              className="ppc-btn"
              onClick={() => {
                setSearch('');
                setPartyFilter('');
                setStyleFilter('');
                setEmbFilter('');
                setMinPending('');
                setMaxPending('');
                setSortBy('lot');
                setDense(false);
              }}
            >
              ✕ Reset
            </button>
            <button className="ppc-btn" onClick={fetchAll} title="Refresh">⟳ Refresh</button>
            <button className="ppc-btn" onClick={() => exportToXLSXStyled(filteredData)}>⬇ Export Excel</button>
            <button className="ppc-btn ppc-btn-primary" onClick={() => exportToPDF(filteredData)}>📄 Export PDF</button>
          </div>
        </div>

        <div className="ppc-filters-row">
          <select className="ppc-select" value={partyFilter} onChange={(e) => setPartyFilter(e.target.value)}>
            <option value="">Party (All)</option>
            {partyOptions.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <select className="ppc-select" value={styleFilter} onChange={(e) => setStyleFilter(e.target.value)}>
            <option value="">Style (All)</option>
            {styleOptions.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select className="ppc-select" value={embFilter} onChange={(e) => setEmbFilter(e.target.value)}>
            <option value="">Printing (All)</option>
            {embOptions.map((e1) => (
              <option key={e1} value={e1}>{e1}</option>
            ))}
          </select>
          <input
            className="ppc-input"
            type="number"
            placeholder="Min Pending"
            value={minPending}
            onChange={(e) => setMinPending(e.target.value)}
          />
          <input
            className="ppc-input"
            type="number"
            placeholder="Max Pending"
            value={maxPending}
            onChange={(e) => setMaxPending(e.target.value)}
          />
          <select className="ppc-select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="lot">Sort: Lot (A→Z)</option>
            <option value="pendingAsc">Sort: Pending (Low→High)</option>
            <option value="pendingDesc">Sort: Pending (High→Low)</option>
          </select>
          <label className="ppc-switch">
            <input type="checkbox" checked={dense} onChange={(e) => setDense(e.target.checked)} />
            <span>Dense rows</span>
          </label>
        </div>
      </section>

      {/* Results */}
      <section className="ppc-table-card" aria-label="Pending Challans">
        {filteredData.length === 0 ? (
          <div className="ppc-empty">
            <div className="emoji">🧹</div>
            <h3>No results</h3>
            <p>Try adjusting the filters or refreshing the data.</p>
          </div>
        ) : (
          <div className="ppc-table-wrap">
            <table className="ppc-table">
              <thead>
                <tr>
                  <th>Lot Number</th>
                  <th>Party</th>
                  <th>Style</th>
                  <th>Printing</th>
                  <th>Pending Shades &amp; Quantities</th>
                  <th>Total Pending</th>
                  <th>Pending Age (hrs)</th>
                </tr>
              </thead>
              <tbody className={dense ? 'dense' : ''}>
                {filteredData.map((challan, i) => {
                  const isOpen = expandedLots.has(challan.lot);
                  const ageHrs = challan.lotAgeHours;
                  const isOverdue = ageHrs != null && ageHrs >= OVERDUE_HOURS;

                  return (
                    <tr key={challan.lot + '_' + i}>
                      <td data-label="Lot Number">
                        <span className="ppc-lot-pill">{challan.lot}</span>
                      </td>
                      <td data-label="Party" style={{ fontWeight: 600 }}>{challan.party}</td>
                      <td data-label="Style">{challan.style}</td>
                      <td data-label="Printing">{challan.emb}</td>
                      <td data-label="Pending Shades & Quantities">
                        <button
                          className="ppc-shade-btn"
                          aria-expanded={isOpen}
                          aria-controls={`shades-${challan.lot}`}
                          onClick={() =>
                            setExpandedLots((prev) => {
                              const next = new Set(prev);
                              if (next.has(challan.lot)) next.delete(challan.lot);
                              else next.add(challan.lot);
                              return next;
                            })
                          }
                        >
                          {isOpen ? `▲ Hide shades (${challan.pendingItems.length})` : `▼ View shades (${challan.pendingItems.length})`}
                        </button>

                        {isOpen && (
                          <div id={`shades-${challan.lot}`} className="ppc-shade-drawer">
                            {challan.pendingItems.map((item, idx) => {
                              const shOverdue = item.ageHours != null && item.ageHours >= OVERDUE_HOURS;
                              return (
                                <div key={idx} className="ppc-shade-item">
                                  <div>
                                    <div>{item.shade}</div>
                                    <div className="ppc-shade-meta">Qty: {numberFormatIN(item.qty)}</div>
                                  </div>
                                  <div className={`ppc-shade-age ${shOverdue ? 'overdue' : ''}`}>
                                    {item.ageHours != null ? `${item.ageHours} h` : '—'}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </td>
                      <td data-label="Total Pending">
                        <span className="ppc-pending-pill">{numberFormatIN(challan.totalPending)}</span>
                      </td>
                      <td data-label="Pending Age (hrs)">
                        <span className={`ppc-age-badge ${isOverdue ? 'overdue' : ''}`}>
                          {ageHrs != null ? `${ageHrs} h` : '—'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default PrintingPendingChallans;
