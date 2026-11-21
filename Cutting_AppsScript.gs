/**
 * Google Apps Script for "Cutting and karigar Details of Stitching" Spreadsheet
 * Spreadsheet ID: 1Hj3JeJEKB43aYYWv8gk2UhdU6BWuEQfCg5pBlTdBMNA
 * 
 * Handles:
 * 1. Saving 2D matrix blocks in the "Cutting" sheet.
 * 2. Creating & updating records in the "Index" sheet.
 * 3. Automatically populating and updating "Cutting Qty" (Column Z) whenever a lot is saved or updated.
 */

const SHEET_NAME_CUTTING = "Cutting";
const SHEET_NAME_INDEX   = "Index";

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    let raw = "";
    if (e && e.parameter && e.parameter.payload) {
      raw = e.parameter.payload;
    } else if (e && e.postData && e.postData.contents) {
      raw = e.postData.contents;
    }

    if (!raw) {
      return jsonOut_({ ok: false, error: "Empty payload received" });
    }

    const data = JSON.parse(raw);
    const meta = data.meta || {};
    const lotNumber = String(meta.lotNumber || data.lotNumber || "").trim();

    if (!lotNumber) {
      return jsonOut_({ ok: false, error: "Lot Number is required" });
    }

    const sizes = data.sizes || [];
    const shades = data.shades || [];
    const cutting = data.cutting || {};
    const cells = data.cells || {};

    // Calculate Total Pieces (Cutting Qty)
    let totalPcs = data.totalPcs ?? data.cuttingQty ?? data.cutQty ?? meta.totalPcs ?? meta.cuttingQty ?? null;
    if (totalPcs == null || isNaN(Number(totalPcs))) {
      totalPcs = 0;
      for (const k in cells) {
        const val = Number(cells[k]);
        if (!isNaN(val) && val > 0) {
          totalPcs += val;
        }
      }
    } else {
      totalPcs = Number(totalPcs);
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let cuttingSheet = ss.getSheetByName(SHEET_NAME_CUTTING);
    if (!cuttingSheet) cuttingSheet = ss.insertSheet(SHEET_NAME_CUTTING);

    let indexSheet = ss.getSheetByName(SHEET_NAME_INDEX);
    if (!indexSheet) indexSheet = ss.insertSheet(SHEET_NAME_INDEX);

    // 1) Write/Update 2D Matrix Block in "Cutting" Sheet
    const matrixInfo = writeCuttingMatrixBlock_(cuttingSheet, lotNumber, meta, sizes, shades, cutting, cells);

    // 2) Write/Update Pointer & Metadata in "Index" Sheet (including "Cutting Qty")
    updateIndexSheet_(indexSheet, lotNumber, meta, sizes, shades, totalPcs, matrixInfo);

    return jsonOut_({
      ok: true,
      lotNumber: lotNumber,
      totalPcs: totalPcs,
      cuttingQty: totalPcs,
      startRow: matrixInfo.startRow,
      numRows: matrixInfo.numRows,
      savedAt: new Date().toString()
    });

  } catch (err) {
    return jsonOut_({ ok: false, error: err.toString() });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function doGet(e) {
  try {
    const lot = String(e && e.parameter && e.parameter.lot || "").trim();
    if (!lot) {
      return jsonOut_({ ok: false, error: "Lot parameter required" });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const indexSheet = ss.getSheetByName(SHEET_NAME_INDEX);
    const cuttingSheet = ss.getSheetByName(SHEET_NAME_CUTTING);

    if (!indexSheet || !cuttingSheet) {
      return jsonOut_({ ok: false, error: "Required sheets missing" });
    }

    const indexInfo = findLotInIndex_(indexSheet, lot);
    if (!indexInfo) {
      return jsonOut_({ ok: true, found: false });
    }

    const matrixData = readCuttingMatrixBlock_(cuttingSheet, indexInfo);
    return jsonOut_({
      ok: true,
      found: true,
      meta: indexInfo.meta,
      sizes: matrixData.sizes,
      shades: matrixData.shades,
      cutting: matrixData.cutting,
      cells: matrixData.cells,
      cuttingQty: indexInfo.cuttingQty
    });

  } catch (err) {
    return jsonOut_({ ok: false, error: err.toString() });
  }
}

/**
 * Updates or creates the record in the "Index" sheet.
 * Always ensures "Cutting Qty" (Column Z) is updated with totalPcs.
 */
function updateIndexSheet_(indexSheet, lotNumber, meta, sizes, shades, totalPcs, matrixInfo) {
  const lastRow = indexSheet.getLastRow();
  const lastCol = Math.max(indexSheet.getLastColumn(), 30);
  const headers = indexSheet.getRange(1, 1, 1, lastCol).getValues()[0];

  // Helper to find column index (1-based)
  const findCol = (names, fallbackCol) => {
    for (let c = 0; c < headers.length; c++) {
      const h = String(headers[c] || "").trim().toLowerCase();
      if (names.includes(h)) return c + 1;
    }
    return fallbackCol;
  };

  const colLotNumber  = findCol(["lot number", "lot no", "lot"], 1);       // Col A
  const colStartRow   = findCol(["startrow", "start row"], 2);             // Col B
  const colNumRows    = findCol(["numrows", "num rows"], 3);               // Col C
  const colHeaderCols = findCol(["headercols", "header cols"], 4);         // Col D
  const colFabric     = findCol(["fabric"], 5);                            // Col E
  const colGarment    = findCol(["garment type", "garment"], 6);           // Col F
  const colStyle      = findCol(["style"], 7);                             // Col G
  const colSizes      = findCol(["sizes", "size"], 8);                     // Col H
  const colShades     = findCol(["shades", "shade", "colors"], 9);         // Col I
  const colSavedAt    = findCol(["saved at"], 10);                         // Col J
  const colCuttingQty = findCol(["cutting qty", "cut qty", "cut qty."], 26);// Col Z

  // Search if lot already exists in Index sheet
  let targetRow = -1;
  if (lastRow > 1) {
    const lotVals = indexSheet.getRange(2, colLotNumber, lastRow - 1, 1).getValues();
    const query = lotNumber.toLowerCase();
    for (let i = 0; i < lotVals.length; i++) {
      if (String(lotVals[i][0] || "").trim().toLowerCase() === query) {
        targetRow = i + 2; // 1-based index
        break;
      }
    }
  }

  const savedAtStr = new Date().toString();
  const sizesStr = sizes.join(", ");
  const shadesStr = shades.join(", ");

  if (targetRow > 1) {
    // === UPDATE EXISTING LOT ===
    indexSheet.getRange(targetRow, colStartRow).setValue(matrixInfo.startRow);
    indexSheet.getRange(targetRow, colNumRows).setValue(matrixInfo.numRows);
    indexSheet.getRange(targetRow, colHeaderCols).setValue(matrixInfo.headerCols);
    if (meta.fabric) indexSheet.getRange(targetRow, colFabric).setValue(meta.fabric);
    if (meta.garmentType) indexSheet.getRange(targetRow, colGarment).setValue(meta.garmentType);
    if (meta.style) indexSheet.getRange(targetRow, colStyle).setValue(meta.style);
    indexSheet.getRange(targetRow, colSizes).setValue(sizesStr);
    indexSheet.getRange(targetRow, colShades).setValue(shadesStr);
    indexSheet.getRange(targetRow, colSavedAt).setValue(savedAtStr);
    
    // ⭐ ALWAYS UPDATE CUTTING QTY FOR EXISTING LOT
    indexSheet.getRange(targetRow, colCuttingQty).setValue(totalPcs);

  } else {
    // === INSERT NEW LOT ===
    targetRow = lastRow + 1;
    const newRow = new Array(lastCol).fill("");
    newRow[colLotNumber - 1]  = lotNumber;
    newRow[colStartRow - 1]   = matrixInfo.startRow;
    newRow[colNumRows - 1]    = matrixInfo.numRows;
    newRow[colHeaderCols - 1] = matrixInfo.headerCols;
    newRow[colFabric - 1]     = meta.fabric || "";
    newRow[colGarment - 1]    = meta.garmentType || "";
    newRow[colStyle - 1]      = meta.style || "";
    newRow[colSizes - 1]      = sizesStr;
    newRow[colShades - 1]     = shadesStr;
    newRow[colSavedAt - 1]    = savedAtStr;

    // ⭐ POPULATE CUTTING QTY FOR NEW LOT
    newRow[colCuttingQty - 1] = totalPcs;

    indexSheet.getRange(targetRow, 1, 1, newRow.length).setValues([newRow]);
  }
}

/**
 * Writes or overwrites the 2D matrix block in the "Cutting" sheet.
 */
function writeCuttingMatrixBlock_(cuttingSheet, lotNumber, meta, sizes, shades, cutting, cells) {
  const numRows = shades.length + 3; // header row + shade rows + total row + padding
  const headerCols = sizes.length + 3; // Color, Cutting Table, sizes..., Total Pcs

  const lastRow = cuttingSheet.getLastRow();
  const startRow = Math.max(1, lastRow + 2); // append after existing blocks

  const headerRow = ["Color", "Cutting Table", ...sizes, "Total Pcs"];
  const matrix2D = [headerRow];

  for (let i = 0; i < shades.length; i++) {
    const sh = shades[i];
    const tableNo = cutting[sh] || "";
    let rowSum = 0;
    const sizeVals = sizes.map(sz => {
      const v = Number(cells[`${sh}|${sz}`]) || 0;
      rowSum += v;
      return v > 0 ? v : "";
    });
    matrix2D.push([sh, tableNo, ...sizeVals, rowSum > 0 ? rowSum : ""]);
  }

  // Column totals row
  const colTotals = ["Total", ""];
  let grand = 0;
  for (let s = 0; s < sizes.length; s++) {
    const sz = sizes[s];
    let sum = 0;
    for (let i = 0; i < shades.length; i++) {
      sum += Number(cells[`${shades[i]}|${sz}`]) || 0;
    }
    grand += sum;
    colTotals.push(sum > 0 ? sum : "");
  }
  colTotals.push(grand);
  matrix2D.push(colTotals);

  // Write block to Cutting sheet
  cuttingSheet.getRange(startRow, 1, matrix2D.length, headerCols).setValues(matrix2D);

  return {
    startRow: startRow,
    numRows: matrix2D.length,
    headerCols: headerCols
  };
}

/**
 * Reads Index record by lot
 */
function findLotInIndex_(indexSheet, lotNumber) {
  const lastRow = indexSheet.getLastRow();
  if (lastRow < 2) return null;

  const data = indexSheet.getRange(1, 1, lastRow, Math.max(indexSheet.getLastColumn(), 30)).getValues();
  const headers = data[0].map(h => String(h || "").trim().toLowerCase());

  const lotIdx = headers.indexOf("lot number");
  const cutQtyIdx = headers.indexOf("cutting qty");
  const startRowIdx = headers.indexOf("startrow");
  const numRowsIdx = headers.indexOf("numrows");
  const headerColsIdx = headers.indexOf("headercols");

  const query = lotNumber.toLowerCase();
  for (let r = 1; r < data.length; r++) {
    const row = data[r];
    if (String(row[lotIdx] || "").trim().toLowerCase() === query) {
      return {
        row: r + 1,
        lotNumber: String(row[lotIdx] || ""),
        startRow: Number(row[startRowIdx] || 1),
        numRows: Number(row[numRowsIdx] || 20),
        headerCols: Number(row[headerColsIdx] || 7),
        cuttingQty: cutQtyIdx !== -1 ? Number(row[cutQtyIdx] || 0) : 0,
        meta: {
          lotNumber: String(row[lotIdx] || ""),
          fabric: headers.includes("fabric") ? String(row[headers.indexOf("fabric")] || "") : "",
          garmentType: headers.includes("garment type") ? String(row[headers.indexOf("garment type")] || "") : "",
          style: headers.includes("style") ? String(row[headers.indexOf("style")] || "") : ""
        }
      };
    }
  }
  return null;
}

/**
 * Reads 2D block from Cutting sheet
 */
function readCuttingMatrixBlock_(cuttingSheet, indexInfo) {
  const range = cuttingSheet.getRange(indexInfo.startRow, 1, indexInfo.numRows, indexInfo.headerCols);
  const vals = range.getValues();
  if (!vals || !vals.length) return { sizes: [], shades: [], cutting: {}, cells: {} };

  const header = vals[0].map(String);
  const sizes = header.slice(2, header.length - 1);
  const body = vals.slice(1, vals.length - 1);

  const shades = [];
  const cutting = {};
  const cells = {};

  for (let i = 0; i < body.length; i++) {
    const r = body[i];
    const shade = String(r[0] || "").trim();
    if (!shade || shade.toLowerCase() === "total") continue;
    shades.push(shade);
    cutting[shade] = String(r[1] || "");
    for (let s = 0; s < sizes.length; s++) {
      const sz = sizes[s];
      const val = String(r[2 + s] ?? "");
      cells[`${shade}|${sz}`] = val;
    }
  }

  return { sizes, shades, cutting, cells };
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
