import React, { useEffect, useMemo, useState, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  FiArrowLeft,
  FiSearch,
  FiZap,
  FiCheckCircle,
  FiAlertCircle,
  FiRefreshCw,
  FiActivity,
  FiArrowRight,
  FiUser,
  FiFileText,
  FiClock,
} from "react-icons/fi";
import { BACKEND_API_URL, CUTTING_SPREADSHEET_ID } from "./config/api";
import { useAuth } from "./auth/AuthContext";

const API_KEY = "AIzaSyAomDFBkOySlIxKWSKGHe6ATv9gvaBr7uk";
const JOB_ORDER_SHEET_ID = "1fKSwGBIpzWEFk566WRQ4bzQ0anJlmasoY8TwrTLQHXI";
const JOB_ORDER_RANGE = "JobOrder!A1:ZZZ";

const GAS_WEB_APP_URL =
  "https://script.google.com/macros/s/AKfycbzR4FKoU2RIxSGb9gOZhOUUEFIbfwDVPpPYdvcwEMOYQUn0glG2ccyFhfobg_hSgoFeYQ/exec";

const RUNNING_STAGES = [
  "CUTTING",
  "EMBROIDERY",
  "PRINTING",
  "STITCHING",
  "OVELOCK",
  "KAJBUTTON",
  "CHECKING",
  "WASHING",
  "PRESS",
  "PACKING",
  "READY TO DISPATCH",
];

function extractDriveFileId(url) {
  try {
    const u = new URL(url);
    const m = u.pathname.match(/\/file\/d\/([^/]+)/) || u.search.match(/[?&]id=([^&]+)/);
    return m ? m[1] : "";
  } catch {
    return "";
  }
}

function getEmbeddableImageSrc(raw) {
  const s = String(raw || "").trim();
  if (!s || s === "—") return "";
  const id = extractDriveFileId(s);
  if (id) return `https://drive.google.com/file/d/${id}/preview`;
  return s;
}

export default function MidProcessUrgentLot() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlLotParam = String(searchParams.get("lot") || "").trim().toUpperCase();
  const { user } = useAuth();
  const loggedInUser = (
    user?.name ||
    user?.username ||
    localStorage.getItem("loggedInUser") ||
    "ADMIN"
  )
    .toString()
    .toUpperCase();

  const [jobOrders, setJobOrders] = useState([]);
  const [cuttingDoneLots, setCuttingDoneLots] = useState(() => new Set());
  const [stitchingDoneLots, setStitchingDoneLots] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState(() => urlLotParam);
  const [selectedLotKey, setSelectedLotKey] = useState("");

  useEffect(() => {
    if (urlLotParam) {
      setSearchTerm(urlLotParam);
    }
  }, [urlLotParam]);

  // Form fields (all uppercase)
  const [currentStage, setCurrentStage] = useState("STITCHING");
  const [urgentReason, setUrgentReason] = useState("");
  const [requestedBy, setRequestedBy] = useState("DEEPAK JI / PINTU");
  const [approvedBy, setApprovedBy] = useState("MOHIT SIR");
  const [extraRemarks, setExtraRemarks] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successInfo, setSuccessInfo] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const [joRes, indexRes] = await Promise.all([
        fetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${JOB_ORDER_SHEET_ID}/values/${encodeURIComponent(
            JOB_ORDER_RANGE
          )}?key=${API_KEY}`
        ),
        fetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${CUTTING_SPREADSHEET_ID}/values/${encodeURIComponent(
            "Index!A1:Z"
          )}?key=${API_KEY}`
        ).catch(() => null),
      ]);

      const joJson = await joRes.json();
      const joRows = joJson.values || [];
      if (joRows.length > 1) {
        const headers = joRows[0].map((h) => String(h || "").trim());
        const parsed = joRows
          .slice(1)
          .map((row, idx) => {
            const obj = { _rowIndex: idx + 2 };
            headers.forEach((h, i) => {
              if (h) obj[h] = row[i] !== undefined ? String(row[i]) : "";
            });
            return obj;
          })
          .filter(
            (r) =>
              (r["Lot Number"] || "").trim() !== "" ||
              (r["Job Order No"] || "").trim() !== ""
          );
        setJobOrders(parsed.reverse());
      } else {
        setJobOrders([]);
      }

      if (indexRes && indexRes.ok) {
        const idxJson = await indexRes.json();
        const idxRows = idxJson.values || [];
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
              const compVal = String(r?.[compCol] || "").trim();
              if (compVal) completedSet.add(lotVal);
            }
          });
        }
        setCuttingDoneLots(doneSet);
        setStitchingDoneLots(completedSet);
      }
    } catch (err) {
      console.error("Failed to load lots:", err);
      setErrorMessage("Failed to load Job Orders from JobOrder Sheet.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Filter eligible running lots (not already SUPER URGENT LOT)
  const filteredLots = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return jobOrders
      .filter((r) => {
        const prio = String(r["Priority"] || "").toUpperCase().trim();
        const lotUpper = String(r["Lot Number"] || "").trim().toUpperCase();
        const isUrlTargetLot = Boolean(urlLotParam && lotUpper === urlLotParam);
        if (prio.includes("SUPER URGENT") && !isUrlTargetLot) return false;
        if (!q) return true;
        return (
          String(r["Lot Number"] || "").toLowerCase().includes(q) ||
          String(r["Job Order No"] || "").toLowerCase().includes(q) ||
          String(r["Party Name"] || "").toLowerCase().includes(q) ||
          String(r["Brand"] || "").toLowerCase().includes(q) ||
          String(r["Fabric"] || "").toLowerCase().includes(q)
        );
      })
      .slice(0, 80);
  }, [jobOrders, searchTerm, urlLotParam]);

  // Auto-select matching lot as soon as the user types a Lot Number / JO No
  useEffect(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return;

    const exactMatch = filteredLots.find(
      (r) =>
        String(r["Lot Number"] || "").trim().toLowerCase() === q ||
        String(r["Job Order No"] || "").trim().toLowerCase() === q
    );
    const target = exactMatch || (filteredLots.length === 1 ? filteredLots[0] : null);
    if (target) {
      setSelectedLotKey(`${target["Job Order No"] || ""}__${target["Lot Number"] || ""}`);
    } else if (filteredLots.length === 0) {
      setSelectedLotKey("");
    }
  }, [searchTerm, filteredLots]);

  const selectedOrder = useMemo(() => {
    if (!selectedLotKey) return null;
    return (
      jobOrders.find(
        (r) => `${r["Job Order No"] || ""}__${r["Lot Number"] || ""}` === selectedLotKey
      ) || null
    );
  }, [jobOrders, selectedLotKey]);

  // Compute departments already completed or not applicable for the selected lot
  const blockedStages = useMemo(() => {
    const blocked = {};
    if (!selectedOrder) return blocked;

    const lotUpper = String(selectedOrder["Lot Number"] || "").trim().toUpperCase();
    if (lotUpper && cuttingDoneLots.has(lotUpper)) {
      blocked.CUTTING = "DONE — IN CUTTING INDEX";
    }
    if (lotUpper && stitchingDoneLots.has(lotUpper)) {
      blocked.STITCHING = "DONE — COMPLETED STATUS";
      blocked.OVELOCK = "DONE — COMPLETED STATUS";
      blocked.KAJBUTTON = "DONE — COMPLETED STATUS";
    }

    const isDirectStitching =
      String(selectedOrder["Direct Stitching"] || "").trim().toLowerCase() === "yes";
    const embVal = String(selectedOrder["Emb"] || "").trim().toUpperCase();
    const printVal = String(selectedOrder["Printing"] || "").trim().toUpperCase();
    if (isDirectStitching) {
      blocked.EMBROIDERY = "N/A — DIRECT STITCHING";
      blocked.PRINTING = "N/A — DIRECT STITCHING";
    } else {
      if (!embVal || embVal === "NA" || embVal === "NO" || embVal === "-") {
        blocked.EMBROIDERY = "N/A";
      }
      if (!printVal || printVal === "NA" || printVal === "NO" || printVal === "-") {
        blocked.PRINTING = "N/A";
      }
    }

    try {
      const hist = JSON.parse(selectedOrder["Challan History JSON"] || "[]");
      if (Array.isArray(hist)) {
        if (hist.some((h) => h?.embCompleted === true)) {
          blocked.EMBROIDERY = "DONE — EMB COMPLETED";
        }
        if (hist.some((h) => h?.printCompleted === true)) {
          blocked.PRINTING = "DONE — PRINTING COMPLETED";
        }
      }
    } catch {
      // ignore malformed Challan History JSON
    }

    return blocked;
  }, [selectedOrder, cuttingDoneLots, stitchingDoneLots]);

  // Auto-select the first available (non-blocked) stage when lot changes
  useEffect(() => {
    if (!selectedOrder) return;
    if (blockedStages[currentStage]) {
      const firstOpen = RUNNING_STAGES.find((st) => !blockedStages[st]);
      if (firstOpen) setCurrentStage(firstOpen);
    }
  }, [selectedOrder, blockedStages, currentStage]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessInfo(null);

    if (!selectedOrder) {
      setErrorMessage("Please select a running Lot first.");
      return;
    }
    if (!urgentReason.trim()) {
      setErrorMessage("Please enter the reason for Mid-Process Urgent conversion.");
      return;
    }

    const lotNumber = String(selectedOrder["Lot Number"] || "").trim();
    const jobOrderNo = String(selectedOrder["Job Order No"] || "").trim();
    const oldPriority = String(selectedOrder["Priority"] || "MEDIUM").trim();
    const timestamp = new Date().toISOString();

    const payload = {
      action: "amendJobOrder",
      lotNumber,
      jobOrderNo,
      amendedBy: loggedInUser,
      amendmentReason: `TYPE 2 MID-PROCESS URGENT (${currentStage})`,
      timestamp,
      updatedData: {
        Priority: "SUPER URGENT LOT",
        priority: "SUPER URGENT LOT",
      },
      changes: [
        {
          fieldKey: "priority",
          label: "Priority",
          oldValue: oldPriority || "MEDIUM",
          newValue: "SUPER URGENT LOT",
        },
      ],
    };

    setSubmitting(true);
    try {
      // 1) Update Priority directly in Google Sheets via Apps Script and await confirmation
      let sheetUpdated = false;
      let sheetError = "";
      try {
        const gasRes = await fetch(GAS_WEB_APP_URL, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: `payload=${encodeURIComponent(JSON.stringify(payload))}`,
        });
        const gasJson = await gasRes.json().catch(() => ({}));
        if (gasRes.ok && gasJson.success !== false) {
          sheetUpdated = true;
        } else {
          sheetError = gasJson.error || gasJson.message || `HTTP ${gasRes.status}`;
        }
      } catch (gasErr) {
        sheetError = gasErr.message || "Google Apps Script request failed";
      }

      // 2) Also update backend in-memory cache (local 5002 first on localhost, then BACKEND_API_URL)
      const actionCandidates =
        typeof window !== "undefined" &&
        (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
          ? ["http://localhost:5002/api/action", `${BACKEND_API_URL}/action`]
          : [`${BACKEND_API_URL}/action`];

      for (const actionUrl of actionCandidates) {
        try {
          const res = await fetch(actionUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          if (res.ok) {
            const j = await res.json().catch(() => ({}));
            if (j && j.success !== false && !sheetUpdated) {
              sheetUpdated = true;
            }
            break;
          }
        } catch {
          // ignore cache sync errors if GAS already succeeded
        }
      }

      if (!sheetUpdated) {
        throw new Error(sheetError || "Could not update Priority in JobOrder sheet. Please try again.");
      }

      // Store complete Mid-Process Urgent Lot data in MySQL
      const sqlPayload = {
        lotNumber,
        jobOrderNo,
        partyName: String(selectedOrder["Party Name"] || "").trim(),
        brand: String(selectedOrder["Brand"] || "").trim(),
        fabric: String(selectedOrder["Fabric"] || "").trim(),
        garmentType: String(selectedOrder["Garment Type"] || "").trim(),
        oldPriority,
        newPriority: "SUPER URGENT LOT",
        currentStage,
        urgentReason: urgentReason.trim(),
        requestedBy: requestedBy.trim() || loggedInUser,
        approvedBy: approvedBy.trim() || "MOHIT SIR",
        specialInstructions: extraRemarks.trim(),
        imageUrl: String(selectedOrder["Image URL"] || "").trim(),
        jobOrderData: selectedOrder,
        createdBy: loggedInUser,
      };

      const sqlCandidates =
        typeof window !== "undefined" &&
        (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
          ? [
              "http://localhost:5002/api/timeline/mid-process-urgent",
              "http://localhost:5000/api/timeline/mid-process-urgent",
              `${BACKEND_API_URL}/timeline/mid-process-urgent`,
            ]
          : [`${BACKEND_API_URL}/timeline/mid-process-urgent`];

      let sqlSaved = false;
      let lastSqlError = "";
      for (const sqlUrl of sqlCandidates) {
        try {
          const sqlRes = await fetch(sqlUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(sqlPayload),
          });
          const sqlJson = await sqlRes.json().catch(() => ({}));
          if (sqlRes.ok && sqlJson.ok) {
            sqlSaved = true;
            break;
          }
          lastSqlError = sqlJson.error || `HTTP ${sqlRes.status}`;
        } catch (sqlErr) {
          lastSqlError = sqlErr.message || "Network error";
        }
      }

      if (!sqlSaved) {
        throw new Error(
          lastSqlError ||
            "Priority updated in sheet, but failed to save Mid-Process Urgent data in SQL. Ensure backend server (port 5002) is running."
        );
      }

      setSuccessInfo({
        lotNumber,
        jobOrderNo,
        oldPriority,
        stage: currentStage,
      });
      setUrgentReason("");
      setExtraRemarks("");
      setSelectedLotKey("");
      fetchData();
    } catch (err) {
      console.error("Mid-process urgent upgrade error:", err);
      setErrorMessage(err.message || "Failed to upgrade lot priority.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={styles.page}>
      {/* Top Executive Header */}
      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            style={styles.backBtn}
          >
            <FiArrowLeft /> Dashboard
          </button>
          <div>
            <div style={styles.titleRow}>
              <FiZap style={{ color: "#fbbf24", fontSize: 22 }} />
              <h1 style={styles.title}>Mid-Process Urgent Lot (Type 2)</h1>
              <span style={styles.sopBadge}>SOP TYPE 2</span>
            </div>
            <p style={styles.subtitle}>
              Convert an already-running production lot into a SUPER URGENT Ambulance Lot without creating duplicate Job Orders.
            </p>
          </div>
        </div>
        <div style={styles.headerActions}>
          <button
            type="button"
            onClick={() => navigate("/ambulance-lots")}
            style={styles.ambulanceBtn}
          >
            <FiActivity /> View Ambulance Lots
          </button>
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            style={styles.refreshBtn}
          >
            <FiRefreshCw className={loading ? "spin" : ""} /> Refresh
          </button>
        </div>
      </div>

      {/* Main Content Container */}
      <div style={styles.container}>
        {errorMessage && (
          <div style={styles.errorBanner}>
            <FiAlertCircle style={{ fontSize: 18, flexShrink: 0 }} />
            <span>{errorMessage}</span>
          </div>
        )}

        {successInfo && (
          <div style={styles.successBanner}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <FiCheckCircle style={{ fontSize: 20, color: "#15803d", flexShrink: 0 }} />
              <div>
                <strong>
                  LOT {successInfo.lotNumber} ({successInfo.jobOrderNo}) upgraded from{" "}
                  {successInfo.oldPriority} → SUPER URGENT LOT!
                </strong>
                <div style={{ fontSize: 13, color: "#166534", marginTop: 2 }}>
                  Current stage recorded: {successInfo.stage}. It is now visible in Ambulance Lots for remaining Timeline &amp; Supervisor PDF planning.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate("/ambulance-lots")}
              style={styles.goAmbulanceBtn}
            >
              Open Ambulance Lots <FiArrowRight />
            </button>
          </div>
        )}

        {/* Step 1: Select Running Lot */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={styles.stepPill}>STEP 1</div>
            <div>
              <h2 style={styles.cardTitle}>Select Running Lot to Upgrade</h2>
              <p style={styles.cardSub}>
                Search by Lot Number, Job Order No, Party Name, Brand, or Fabric (already Super Urgent lots are excluded).
              </p>
            </div>
          </div>

          <div style={styles.searchGrid}>
            <div style={styles.searchInputWrap}>
              <FiSearch style={styles.searchIcon} />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value.toUpperCase())}
                placeholder="TYPE LOT NO, JO NO, PARTY, OR BRAND..."
                style={styles.searchInput}
              />
            </div>
            <select
              value={selectedLotKey}
              onChange={(e) => setSelectedLotKey(e.target.value)}
              style={styles.selectInput}
              disabled={loading}
            >
              <option value="">
                {loading
                  ? "Loading running lots..."
                  : `-- Select Running Lot (${filteredLots.length} matching) --`}
              </option>
              {filteredLots.map((r) => {
                const key = `${r["Job Order No"] || ""}__${r["Lot Number"] || ""}`;
                return (
                  <option key={`${key}_${r._rowIndex}`} value={key}>
                    LOT {r["Lot Number"]} | {r["Job Order No"]} | {r["Party Name"]} |{" "}
                    {r["Fabric"]} ({r["Priority"] || "MEDIUM"})
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {/* Step 2: Lot Passport (Direct from JobOrder Sheet) */}
        {selectedOrder && (
          <div style={styles.card}>
            <div style={styles.cardHeader}>
              <div style={styles.stepPill}>STEP 2</div>
              <div>
                <h2 style={styles.cardTitle}>Lot Passport (From JobOrder Sheet)</h2>
                <p style={styles.cardSub}>
                  Complete lot specifications and reference image fetched directly from the JobOrder sheet.
                </p>
              </div>
            </div>

            <div style={styles.passportSplit}>
              <div style={styles.passportLeftCol}>
                {/* Top Executive Summary Strip */}
                <div style={styles.passportHeroBar}>
                  <div style={styles.heroStat}>
                    <span style={styles.heroLabel}>JOB ORDER NO</span>
                    <span style={styles.heroVal}>{selectedOrder["Job Order No"] || "—"}</span>
                  </div>
                  <div style={styles.heroStat}>
                    <span style={styles.heroLabel}>LOT NUMBER</span>
                    <span style={{ ...styles.heroVal, color: "#1d4ed8" }}>
                      {selectedOrder["Lot Number"] || "—"}
                    </span>
                  </div>
                  <div style={styles.heroStat}>
                    <span style={styles.heroLabel}>PARTY NAME</span>
                    <span style={styles.heroVal}>{selectedOrder["Party Name"] || "—"}</span>
                  </div>
                  <div style={styles.heroStat}>
                    <span style={styles.heroLabel}>BRAND</span>
                    <span style={styles.heroVal}>{selectedOrder["Brand"] || "—"}</span>
                  </div>
                  <div style={styles.heroStat}>
                    <span style={styles.heroLabel}>QUANTITY</span>
                    <span style={styles.heroVal}>
                      {`${selectedOrder["Quantity"] || "—"} ${selectedOrder["Unit"] || ""}`.trim()}
                    </span>
                  </div>
                  <div style={styles.heroStat}>
                    <span style={styles.heroLabel}>CURRENT PRIORITY</span>
                    <span style={styles.priorityBadge}>
                      {selectedOrder["Priority"] || "MEDIUM"}
                    </span>
                  </div>
                </div>

                {/* Compact Technical Specs Grid */}
                <div style={styles.passportGrid}>
                  {[
                    ["ORDER DATE", selectedOrder["Date"]],
                    ["FABRIC", selectedOrder["Fabric"]],
                    ["GARMENT TYPE", selectedOrder["Garment Type"]],
                    ["STYLE", selectedOrder["Style"]],
                    ["SIZE", selectedOrder["Size"]],
                    ["PATTERN", selectedOrder["Pattern"]],
                    [
                      "EMBROIDERY",
                      selectedOrder["Emb"]
                        ? `${selectedOrder["Emb"]}${
                            selectedOrder["Emb Details"] ? ` (${selectedOrder["Emb Details"]})` : ""
                          }`
                        : "—",
                    ],
                    [
                      "PRINTING",
                      selectedOrder["Printing"]
                        ? `${selectedOrder["Printing"]}${
                            selectedOrder["Printing Details"] ? ` (${selectedOrder["Printing Details"]})` : ""
                          }`
                        : "—",
                    ],
                    ["DIRECT STITCHING", selectedOrder["Direct Stitching"]],
                    ["FABRIC SUPERVISOR", selectedOrder["FABRIC_SUPERVISOR"]],
                  ].map(([label, val]) => (
                    <div key={label} style={styles.passportItem}>
                      <span style={styles.passportLabel}>{label}</span>
                      <span style={styles.passportValue}>{val || "—"}</span>
                    </div>
                  ))}
                </div>

                {/* Wide Bottom Row for Shade & Existing Remarks */}
                <div style={styles.passportWideRow}>
                  <div style={styles.passportWideCard}>
                    <span style={styles.passportLabel}>SHADE</span>
                    <span style={styles.passportValue}>{selectedOrder["Shade"] || "—"}</span>
                  </div>
                  <div style={{ ...styles.passportWideCard, backgroundColor: "#fffbeb", borderColor: "#fde68a" }}>
                    <span style={{ ...styles.passportLabel, color: "#92400e" }}>EXISTING REMARKS</span>
                    <span style={styles.passportValue}>{selectedOrder["Remarks"] || "—"}</span>
                  </div>
                </div>
              </div>

              {/* Reference Image from JobOrder Sheet */}
              {(() => {
                const rawImgUrl = String(selectedOrder["Image URL"] || "").trim();
                const driveId = rawImgUrl && rawImgUrl !== "—" ? extractDriveFileId(rawImgUrl) : "";
                const embedSrc = getEmbeddableImageSrc(rawImgUrl);
                return (
                  <div style={styles.imageBox}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                      <span style={styles.passportLabel}>REFERENCE IMAGE</span>
                      {rawImgUrl && rawImgUrl !== "—" && (
                        <a
                          href={rawImgUrl}
                          target="_blank"
                          rel="noreferrer"
                          style={{ fontSize: 11, fontWeight: 700, color: "#1d4ed8", textDecoration: "none" }}
                        >
                          Open ↗
                        </a>
                      )}
                    </div>
                    {driveId ? (
                      <iframe
                        src={embedSrc}
                        title={`Lot ${selectedOrder["Lot Number"] || ""} reference`}
                        style={styles.lotIframe}
                        allow="fullscreen"
                      />
                    ) : embedSrc ? (
                      <a
                        href={rawImgUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={styles.imageLink}
                        title="Open full image"
                      >
                        <img
                          src={embedSrc}
                          alt={`Lot ${selectedOrder["Lot Number"]}`}
                          style={styles.lotImage}
                        />
                      </a>
                    ) : (
                      <div style={styles.noImageBox}>No Image Attached</div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* Step 3: Type 2 Conversion Form */}
        <form onSubmit={handleSubmit} style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={styles.stepPill}>STEP 3</div>
            <div>
              <h2 style={styles.cardTitle}>Mid-Process Urgent Conversion Details</h2>
              <p style={styles.cardSub}>
                All fields are automatically formatted in UPPERCASE and logged to the JobOrder sheet.
              </p>
            </div>
          </div>

          <div style={styles.formGrid}>
            <div style={styles.field}>
              <label style={styles.label}>
                <FiActivity /> CURRENT RUNNING STAGE *
              </label>
              <select
                value={currentStage}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase();
                  if (!blockedStages[val]) setCurrentStage(val);
                }}
                style={styles.input}
                required
              >
                {RUNNING_STAGES.map((st) => {
                  const blockReason = blockedStages[st];
                  return (
                    <option key={st} value={st} disabled={Boolean(blockReason)}>
                      {blockReason ? `${st} (${blockReason} — BLOCKED)` : st}
                    </option>
                  );
                })}
              </select>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                <FiZap /> TARGET PRIORITY
              </label>
              <div style={styles.lockedPriority}>⚡ SUPER URGENT LOT</div>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                <FiUser /> REQUESTED BY (FOLLOW-UP LEAD) *
              </label>
              <input
                type="text"
                value={requestedBy}
                onChange={(e) => setRequestedBy(e.target.value.toUpperCase())}
                placeholder="E.G. DEEPAK JI / PINTU"
                style={styles.input}
                required
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                <FiUser /> APPROVED BY (MANDATORY SOP SIGN-OFF) *
              </label>
              <input
                type="text"
                value={approvedBy}
                onChange={(e) => setApprovedBy(e.target.value.toUpperCase())}
                placeholder="MOHIT SIR"
                style={styles.input}
                required
              />
            </div>

            {selectedOrder && Object.keys(blockedStages).length > 0 && (
              <div style={styles.blockedStrip}>
                <span style={{ fontWeight: 800, color: "#92400e", fontSize: 11, whiteSpace: "nowrap" }}>
                  🔒 COMPLETED / BLOCKED STAGES:
                </span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {Object.entries(blockedStages).map(([k, v]) => (
                    <span key={k} style={styles.blockedChip}>
                      {k}: {v}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div style={{ ...styles.field, gridColumn: "1 / -1" }}>
              <label style={styles.label}>
                <FiFileText /> REASON FOR MID-PROCESS URGENT UPGRADE *
              </label>
              <input
                type="text"
                value={urgentReason}
                onChange={(e) => setUrgentReason(e.target.value.toUpperCase())}
                placeholder="E.G. PARTY DEADLINE PREPONED / URGENT DISPATCH REQUIRED BY FRIDAY"
                style={styles.input}
                required
              />
            </div>

            <div style={{ ...styles.field, gridColumn: "1 / -1" }}>
              <label style={styles.label}>
                <FiClock /> SPECIAL INSTRUCTIONS FOR REMAINING DEPARTMENTS (OPTIONAL)
              </label>
              <textarea
                rows={3}
                value={extraRemarks}
                onChange={(e) => setExtraRemarks(e.target.value.toUpperCase())}
                placeholder="E.G. PRIORITY IN STITCHING & PACKING, INFORM POOJA FOR ACCESSORY BUNCHING"
                style={{ ...styles.input, resize: "vertical" }}
              />
            </div>
          </div>

          <div style={styles.formFooter}>
            <div style={styles.sopNote}>
              Submitting updates only this Lot&apos;s <strong>Priority</strong> to <strong>SUPER URGENT LOT</strong> in the JobOrder sheet and stores all Mid-Process Urgent details in <strong>SQL</strong>.
            </div>
            <button
              type="submit"
              disabled={submitting || !selectedOrder}
              style={{
                ...styles.submitBtn,
                opacity: submitting || !selectedOrder ? 0.6 : 1,
                cursor: submitting || !selectedOrder ? "not-allowed" : "pointer",
              }}
            >
              <FiZap />
              {submitting ? "UPGRADING LOT..." : "UPGRADE TO SUPER URGENT LOT"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    backgroundColor: "#f1f5f9",
    paddingBottom: 48,
    fontFamily: "Inter, system-ui, -apple-system, sans-serif",
  },
  header: {
    background: "linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)",
    color: "#ffffff",
    padding: "20px 28px",
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    boxShadow: "0 4px 16px rgba(15, 23, 42, 0.18)",
  },
  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: 18,
    flexWrap: "wrap",
  },
  backBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    padding: "8px 14px",
    borderRadius: 8,
    border: "1px solid rgba(255,255,255,0.25)",
    backgroundColor: "rgba(255,255,255,0.1)",
    color: "#ffffff",
    fontWeight: 600,
    fontSize: 13,
    cursor: "pointer",
  },
  titleRow: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
  },
  title: {
    margin: 0,
    fontSize: 22,
    fontWeight: 800,
    letterSpacing: "-0.01em",
  },
  sopBadge: {
    backgroundColor: "#f59e0b",
    color: "#0f172a",
    fontSize: 11,
    fontWeight: 800,
    padding: "3px 9px",
    borderRadius: 999,
    letterSpacing: "0.04em",
  },
  subtitle: {
    margin: "4px 0 0",
    fontSize: 13,
    color: "#cbd5e1",
  },
  headerActions: {
    display: "flex",
    alignItems: "center",
    gap: 10,
  },
  ambulanceBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: 7,
    padding: "9px 15px",
    borderRadius: 8,
    border: "none",
    backgroundColor: "#dc2626",
    color: "#ffffff",
    fontWeight: 700,
    fontSize: 13,
    cursor: "pointer",
  },
  refreshBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    padding: "9px 14px",
    borderRadius: 8,
    border: "1px solid rgba(255,255,255,0.28)",
    backgroundColor: "rgba(255,255,255,0.12)",
    color: "#ffffff",
    fontWeight: 600,
    fontSize: 13,
    cursor: "pointer",
  },
  container: {
    width: "100%",
    maxWidth: "100%",
    boxSizing: "border-box",
    margin: "20px 0 0",
    padding: "0 24px",
    display: "flex",
    flexDirection: "column",
    gap: 18,
  },
  errorBanner: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    padding: "12px 16px",
    borderRadius: 10,
    fontWeight: 600,
    fontSize: 14,
  },
  successBanner: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    backgroundColor: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#14532d",
    padding: "14px 18px",
    borderRadius: 10,
    fontSize: 14,
  },
  goAmbulanceBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    padding: "9px 16px",
    borderRadius: 8,
    border: "none",
    backgroundColor: "#15803d",
    color: "#ffffff",
    fontWeight: 700,
    fontSize: 13,
    cursor: "pointer",
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    border: "1px solid #e2e8f0",
    padding: "20px 22px",
    boxShadow: "0 2px 8px rgba(15, 23, 42, 0.04)",
  },
  cardHeader: {
    display: "flex",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 16,
  },
  stepPill: {
    backgroundColor: "#1e3a8a",
    color: "#ffffff",
    fontSize: 11,
    fontWeight: 800,
    padding: "4px 10px",
    borderRadius: 999,
    marginTop: 2,
    flexShrink: 0,
  },
  cardTitle: {
    margin: 0,
    fontSize: 16,
    fontWeight: 800,
    color: "#0f172a",
  },
  cardSub: {
    margin: "2px 0 0",
    fontSize: 13,
    color: "#64748b",
  },
  searchGrid: {
    display: "grid",
    gridTemplateColumns: "minmax(240px, 1fr) minmax(300px, 1.6fr)",
    gap: 12,
  },
  searchInputWrap: {
    position: "relative",
    display: "flex",
    alignItems: "center",
  },
  searchIcon: {
    position: "absolute",
    left: 12,
    color: "#64748b",
    fontSize: 16,
  },
  searchInput: {
    width: "100%",
    padding: "10px 12px 10px 36px",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    fontSize: 13,
    fontWeight: 600,
    color: "#0f172a",
    textTransform: "uppercase",
    outline: "none",
  },
  selectInput: {
    width: "100%",
    padding: "10px 12px",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    fontSize: 13,
    fontWeight: 600,
    color: "#0f172a",
    backgroundColor: "#ffffff",
    outline: "none",
  },
  passportSplit: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) 270px",
    gap: 16,
    alignItems: "stretch",
  },
  passportLeftCol: {
    display: "flex",
    flexDirection: "column",
    gap: 12,
    minWidth: 0,
  },
  passportHeroBar: {
    display: "grid",
    gridTemplateColumns: "repeat(6, minmax(0, 1fr))",
    gap: 10,
    backgroundColor: "#eff6ff",
    border: "1px solid #bfdbfe",
    borderRadius: 10,
    padding: "10px 14px",
  },
  heroStat: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
    minWidth: 0,
  },
  heroLabel: {
    fontSize: 10,
    fontWeight: 800,
    color: "#1e40af",
    letterSpacing: "0.04em",
  },
  heroVal: {
    fontSize: 13.5,
    fontWeight: 800,
    color: "#0f172a",
    wordBreak: "break-word",
  },
  priorityBadge: {
    display: "inline-flex",
    alignSelf: "flex-start",
    padding: "2px 9px",
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 800,
    backgroundColor: "#fef3c7",
    color: "#92400e",
    border: "1px solid #fcd34d",
  },
  passportGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
    gap: 10,
  },
  passportWideRow: {
    display: "grid",
    gridTemplateColumns: "1fr 1.4fr",
    gap: 10,
  },
  passportWideCard: {
    backgroundColor: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: 8,
    padding: "10px 12px",
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
  imageBox: {
    backgroundColor: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: 10,
    padding: 12,
    display: "flex",
    flexDirection: "column",
    gap: 8,
    alignItems: "center",
    justifyContent: "flex-start",
  },
  imageLink: {
    display: "flex",
    width: "100%",
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  lotImage: {
    width: "100%",
    maxHeight: 230,
    objectFit: "contain",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    backgroundColor: "#ffffff",
  },
  lotIframe: {
    width: "100%",
    height: 245,
    border: "1px solid #cbd5e1",
    borderRadius: 8,
    backgroundColor: "#ffffff",
  },
  noImageBox: {
    width: "100%",
    flex: 1,
    minHeight: 160,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#94a3b8",
    fontSize: 12,
    fontWeight: 600,
    border: "1px dashed #cbd5e1",
    borderRadius: 8,
  },
  passportItem: {
    backgroundColor: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: 8,
    padding: "8px 12px",
    display: "flex",
    flexDirection: "column",
    gap: 2,
  },
  passportLabel: {
    fontSize: 10,
    fontWeight: 700,
    color: "#64748b",
    letterSpacing: "0.04em",
  },
  passportValue: {
    fontSize: 13,
    fontWeight: 700,
    color: "#0f172a",
  },
  stageTrackWrap: {
    marginTop: 14,
    paddingTop: 14,
    borderTop: "1px dashed #cbd5e1",
  },
  stageTrackTitle: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    fontSize: 12,
    fontWeight: 700,
    color: "#334155",
    marginBottom: 8,
  },
  stagePillsRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
  },
  stagePill: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    padding: "6px 12px",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    fontSize: 12,
    minWidth: 110,
  },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(220px, 1fr))",
    gap: 16,
    alignItems: "start",
  },
  blockedStrip: {
    gridColumn: "1 / -1",
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    padding: "8px 12px",
    borderRadius: 8,
    backgroundColor: "#fffbeb",
    border: "1px solid #fde68a",
  },
  blockedChip: {
    fontSize: 11,
    fontWeight: 700,
    color: "#92400e",
    backgroundColor: "#fef3c7",
    border: "1px solid #fcd34d",
    padding: "2px 8px",
    borderRadius: 999,
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
  },
  label: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    fontSize: 11,
    fontWeight: 800,
    color: "#334155",
    letterSpacing: "0.03em",
    whiteSpace: "nowrap",
  },
  input: {
    padding: "10px 12px",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    fontSize: 13,
    fontWeight: 600,
    color: "#0f172a",
    textTransform: "uppercase",
    outline: "none",
    backgroundColor: "#ffffff",
  },
  lockedPriority: {
    padding: "10px 12px",
    borderRadius: 8,
    border: "1px solid #fecaca",
    backgroundColor: "#fef2f2",
    color: "#dc2626",
    fontWeight: 800,
    fontSize: 13,
  },
  formFooter: {
    marginTop: 18,
    paddingTop: 16,
    borderTop: "1px solid #e2e8f0",
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  sopNote: {
    fontSize: 12,
    color: "#475569",
    maxWidth: 680,
  },
  submitBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    padding: "11px 22px",
    borderRadius: 10,
    border: "none",
    background: "linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)",
    color: "#ffffff",
    fontWeight: 800,
    fontSize: 13,
    letterSpacing: "0.02em",
    boxShadow: "0 4px 12px rgba(220, 38, 38, 0.28)",
  },
};
