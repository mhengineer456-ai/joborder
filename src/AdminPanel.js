import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiShield,
  FiArrowLeft,
  FiRefreshCw,
  FiUsers,
  FiDatabase,
  FiGrid,
  FiEdit3,
  FiScissors,
  FiPrinter,
  FiShoppingBag,
  FiList,
  FiSliders,
  FiAlertTriangle,
  FiCheckCircle,
  FiExternalLink,
  FiSearch,
  FiActivity,
  FiLayers,
  FiBell,
  FiTrash2,
  FiPauseCircle,
  FiPlayCircle,
  FiSend,
} from "react-icons/fi";
import { useAuth } from "./auth/AuthContext";
import { BACKEND_API_URL } from "./config/api";

const CREDENTIALS_URL =
  "https://script.google.com/macros/s/AKfycbx526hrtkVukVL6e2jU8iaYsZa-eHhT4zIh5LPIx_X0WCP7wPDKahnCdYzb2v6etM5f5g/exec";
const CREDENTIALS_SHEET_URL =
  "https://docs.google.com/spreadsheets/d/1iBDfsxA9XEC9nhQE-ALBYlyGRZWOaCYvWsnGfYYbr1I/edit";

const ADMIN_MODULES = [
  // Admin-Only & Control
  {
    group: "Admin Controls",
    title: "Job Order Amendment",
    desc: "Modify existing job order specs with full audit trail",
    path: "/job-order-amendment",
    badge: "ADMIN ONLY",
    color: "#4f46e5",
    icon: FiEdit3,
  },
  {
    group: "Admin Controls",
    title: "Cutting Budget Maker",
    desc: "Plan cutting matrix budgets & lay allocations",
    path: "/cutting-budget",
    badge: "ADMIN ONLY",
    color: "#7c3aed",
    icon: FiSliders,
  },
  {
    group: "Admin Controls",
    title: "Stitching Rate List",
    desc: "Manage stitching rates & cost calculations",
    path: "/stitching-rate-list",
    badge: "RATES",
    color: "#0284c7",
    icon: FiLayers,
  },
  {
    group: "Admin Controls",
    title: "Cancel Sales Order",
    desc: "Cancel or void sales orders with reason log",
    path: "/cancel-order/sales",
    badge: "CANCEL",
    color: "#dc2626",
    icon: FiAlertTriangle,
  },
  {
    group: "Admin Controls",
    title: "Cancel Job Order",
    desc: "Cancel cutting job orders & release lots",
    path: "/cancel-order/job",
    badge: "CANCEL",
    color: "#e11d48",
    icon: FiAlertTriangle,
  },
  // Orders & Cutting
  {
    group: "Orders & Cutting",
    title: "Sales Order Entry",
    desc: "Create new buyer sales orders",
    path: "/sales-order",
    badge: "SALES",
    color: "#0ea5e9",
    icon: FiShoppingBag,
  },
  {
    group: "Orders & Cutting",
    title: "All Sales Orders",
    desc: "View, filter, edit & convert sales orders",
    path: "/all-order-details",
    badge: "ORDERS",
    color: "#2563eb",
    icon: FiList,
  },
  {
    group: "Orders & Cutting",
    title: "Cutting Job Order",
    desc: "Create cutting job orders with MasterRegistries",
    path: "/job-order-form",
    badge: "CUTTING",
    color: "#0891b2",
    icon: FiScissors,
  },
  {
    group: "Orders & Cutting",
    title: "All Cutting Job Orders",
    desc: "Generate JobOrder PDFs & track lot status",
    path: "/all-job-orders",
    badge: "PDF",
    color: "#0d9488",
    icon: FiGrid,
  },
  {
    group: "Orders & Cutting",
    title: "Cutting Matrix Details",
    desc: "Inspect shade-wise & size-wise cutting totals",
    path: "/details",
    badge: "MATRIX",
    color: "#059669",
    icon: FiDatabase,
  },
  // Challans & Production
  {
    group: "Challans & Production",
    title: "Embroidery Challan",
    desc: "Generate & manage embroidery challans",
    path: "/embroidery-challan",
    badge: "EMB",
    color: "#6366f1",
    icon: FiScissors,
  },
  {
    group: "Challans & Production",
    title: "Pending Embroidery",
    desc: "Track pending embroidery shades & aging",
    path: "/emb-Pending-Challan",
    badge: "PENDING",
    color: "#f59e0b",
    icon: FiActivity,
  },
  {
    group: "Challans & Production",
    title: "Printing Challan",
    desc: "Generate & manage printing challans",
    path: "/printing-challan",
    badge: "PRINT",
    color: "#8b5cf6",
    icon: FiPrinter,
  },
  {
    group: "Challans & Production",
    title: "Pending Printing",
    desc: "Track pending printing shades & aging",
    path: "/printing-Pending-Challan",
    badge: "PENDING",
    color: "#d97706",
    icon: FiActivity,
  },
  {
    group: "Challans & Production",
    title: "Issue to Stitching",
    desc: "Assign cut lots to stitching lines",
    path: "/issue-to-stitching",
    badge: "STITCH",
    color: "#10b981",
    icon: FiLayers,
  },
  {
    group: "Challans & Production",
    title: "Material Requisition",
    desc: "Create & track material requisitions",
    path: "/material-requisition-form",
    badge: "MTRL",
    color: "#14b8a6",
    icon: FiList,
  },
];

async function fetchFromBackend(path, options = undefined) {
  const candidates =
    typeof window !== "undefined" && window.location.hostname === "localhost"
      ? [`http://localhost:5002/api${path}`, `http://localhost:5000/api${path}`, `${BACKEND_API_URL}${path}`]
      : [`${BACKEND_API_URL}${path}`];

  for (const url of candidates) {
    try {
      const res = await Promise.race([
        fetch(url, options),
        new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 5000)),
      ]);
      if (res && res.ok) {
        return await res.json();
      }
    } catch (_) {
      // try next candidate
    }
  }
  return null;
}

export default function AdminPanel() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState("modules"); // 'modules' | 'users' | 'masters'
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [syncingMasters, setSyncingMasters] = useState(false);

  const [users, setUsers] = useState([]);
  const [fabrics, setFabrics] = useState([]);
  const [shades, setShades] = useState([]);
  const [backendOnline, setBackendOnline] = useState(null);
  const [masterSearch, setMasterSearch] = useState("");
  const [announcements, setAnnouncements] = useState([]);
  const [annForm, setAnnForm] = useState({
    title: "",
    message: "",
    targetLimit: "",
    priority: "target",
    department: "ALL",
  });
  const [annBusy, setAnnBusy] = useState(false);

  const loadAdminData = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    try {
      const refreshSuffix = forceRefresh ? "&refresh=true" : "";
      const [credRes, fabRes, shadeRes, healthRes, annRes] = await Promise.all([
        fetch(CREDENTIALS_URL).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetchFromBackend(`/masters?type=fabric${refreshSuffix}`),
        fetchFromBackend(`/masters?type=shade${refreshSuffix}`),
        fetchFromBackend("/health"),
        fetchFromBackend("/announcements"),
      ]);

      if (credRes?.ok && Array.isArray(credRes.users)) {
        setUsers(credRes.users);
      }
      if (fabRes?.ok && Array.isArray(fabRes.values)) {
        setFabrics(fabRes.values);
      }
      if (shadeRes?.ok && Array.isArray(shadeRes.values)) {
        setShades(shadeRes.values);
      }
      if (annRes?.ok && Array.isArray(annRes.announcements)) {
        setAnnouncements(annRes.announcements);
      }
      setBackendOnline(!!healthRes);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData(false);
  }, [loadAdminData]);

  const handleSyncMasters = async () => {
    setSyncingMasters(true);
    try {
      const [fabRes, shadeRes] = await Promise.all([
        fetchFromBackend("/masters?type=fabric&refresh=true"),
        fetchFromBackend("/masters?type=shade&refresh=true"),
      ]);
      if (fabRes?.ok && Array.isArray(fabRes.values)) setFabrics(fabRes.values);
      if (shadeRes?.ok && Array.isArray(shadeRes.values)) setShades(shadeRes.values);
    } finally {
      setSyncingMasters(false);
    }
  };

  const notifyAnnouncementBanner = () => {
    window.dispatchEvent(new CustomEvent("mh-announcement-updated"));
  };

  const handleCreateAnnouncement = async (e) => {
    e.preventDefault();
    if (!annForm.title.trim() && !annForm.message.trim()) return;
    setAnnBusy(true);
    try {
      const res = await fetchFromBackend("/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...annForm,
          createdBy: user?.username || "Admin",
        }),
      });
      if (res?.ok && res.announcement) {
        setAnnouncements((prev) => [res.announcement, ...prev]);
        setAnnForm({ title: "", message: "", targetLimit: "", priority: "target", department: "ALL" });
        notifyAnnouncementBanner();
      }
    } finally {
      setAnnBusy(false);
    }
  };

  const handleToggleAnnouncement = async (item) => {
    const res = await fetchFromBackend(`/announcements/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: item.active === false }),
    });
    if (res?.ok && res.announcement) {
      setAnnouncements((prev) =>
        prev.map((a) => (a.id === item.id ? res.announcement : a))
      );
      notifyAnnouncementBanner();
    }
  };

  const handleDeleteAnnouncement = async (id) => {
    const res = await fetchFromBackend(`/announcements/${id}`, {
      method: "DELETE",
    });
    if (res?.ok) {
      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
      notifyAnnouncementBanner();
    }
  };

  const filteredModules = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ADMIN_MODULES;
    return ADMIN_MODULES.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.desc.toLowerCase().includes(q) ||
        m.group.toLowerCase().includes(q)
    );
  }, [search]);

  const groupedModules = useMemo(() => {
    const map = new Map();
    filteredModules.forEach((m) => {
      if (!map.has(m.group)) map.set(m.group, []);
      map.get(m.group).push(m);
    });
    return Array.from(map.entries());
  }, [filteredModules]);

  const filteredFabrics = useMemo(() => {
    const q = masterSearch.trim().toLowerCase();
    return q ? fabrics.filter((f) => f.toLowerCase().includes(q)) : fabrics;
  }, [fabrics, masterSearch]);

  const filteredShades = useMemo(() => {
    const q = masterSearch.trim().toLowerCase();
    return q ? shades.filter((s) => s.toLowerCase().includes(q)) : shades;
  }, [shades, masterSearch]);

  const adminUsersCount = useMemo(
    () => users.filter((u) => String(u.department || u.role || "").toLowerCase() === "admin").length,
    [users]
  );

  return (
    <div className="adm-wrap">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Outfit:wght@600;700;800&family=JetBrains+Mono:wght@600;700&display=swap');

        .adm-wrap {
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
        .adm-wrap * { box-sizing: border-box; }

        @keyframes admWave { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }
        @keyframes admWaveRev { 0% { transform: translateX(-50%); } 100% { transform: translateX(0); } }
        @keyframes admSpin { to { transform: rotate(360deg); } }

        .adm-hero {
          position: relative;
          overflow: hidden;
          border-radius: 22px;
          padding: 24px 28px 28px;
          background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #0f4c81 100%);
          color: #ffffff;
          box-shadow: 0 20px 44px -14px rgba(15, 23, 42, 0.45);
          border: 1px solid rgba(148, 163, 184, 0.22);
          margin-bottom: 22px;
        }
        .adm-waves { position: absolute; inset: auto 0 -1px 0; height: 54px; pointer-events: none; overflow: hidden; }
        .adm-wave { position: absolute; bottom: 0; left: 0; width: 200%; height: 100%; }
        .adm-wave-1 { animation: admWave 16s linear infinite; }
        .adm-wave-2 { animation: admWaveRev 22s linear infinite; }
        .adm-wave-1 path { fill: rgba(56, 189, 248, 0.14); }
        .adm-wave-2 path { fill: rgba(255, 255, 255, 0.08); }

        .adm-hero-top {
          position: relative;
          z-index: 2;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
        }
        .adm-hero-left { display: flex; align-items: center; gap: 14px; }
        .adm-back {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 9px 14px; border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.24);
          background: rgba(255, 255, 255, 0.12);
          backdrop-filter: blur(8px);
          color: #fff; font-size: 13px; font-weight: 700; cursor: pointer;
          transition: all 0.2s ease;
        }
        .adm-back:hover { background: rgba(255, 255, 255, 0.22); transform: translateX(-2px); }
        .adm-icon-box {
          width: 48px; height: 48px; border-radius: 14px;
          background: linear-gradient(135deg, #6366f1, #0ea5e9);
          display: flex; align-items: center; justify-content: center;
          font-size: 22px; color: #fff;
          box-shadow: 0 8px 20px rgba(14, 165, 233, 0.35);
        }
        .adm-title-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
        .adm-title { margin: 0; font-family: 'Outfit', sans-serif; font-size: 24px; font-weight: 800; color: #fff; }
        .adm-pill {
          padding: 3px 10px; border-radius: 9999px;
          background: rgba(56, 189, 248, 0.18); border: 1px solid rgba(125, 211, 252, 0.35);
          color: #bae6fd; font-size: 10.5px; font-weight: 800; letter-spacing: 0.08em;
        }
        .adm-sub { margin: 3px 0 0; font-size: 13px; color: #cbd5e1; }
        .adm-hero-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
        .adm-user-chip {
          display: inline-flex; align-items: center; gap: 8px;
          padding: 8px 14px; border-radius: 9999px;
          background: rgba(255, 255, 255, 0.12); border: 1px solid rgba(255, 255, 255, 0.22);
          color: #fff; font-size: 12.5px; font-weight: 700;
        }
        .adm-dot { width: 8px; height: 8px; border-radius: 50%; background: #34d399; box-shadow: 0 0 0 3px rgba(52, 211, 153, 0.25); }

        .adm-stats {
          position: relative; z-index: 2;
          display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px;
          margin-top: 18px;
        }
        @media (max-width: 1024px) { .adm-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        @media (max-width: 600px) { .adm-stats { grid-template-columns: 1fr; } }
        .adm-stat {
          background: rgba(255, 255, 255, 0.1);
          backdrop-filter: blur(10px);
          border: 1px solid rgba(255, 255, 255, 0.18);
          border-radius: 16px;
          padding: 14px 18px;
          display: flex; align-items: center; justify-content: space-between;
        }
        .adm-stat-lbl { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #cbd5e1; }
        .adm-stat-val { font-family: 'Outfit', sans-serif; font-size: 24px; font-weight: 800; color: #fff; margin-top: 2px; }
        .adm-stat-sub { font-size: 11.5px; color: #94a3b8; margin-top: 2px; }
        .adm-stat-ic {
          width: 40px; height: 40px; border-radius: 12px;
          background: rgba(255, 255, 255, 0.14);
          display: flex; align-items: center; justify-content: center;
          font-size: 18px; color: #7dd3fc;
        }

        /* Tabs & Search Bar */
        .adm-bar {
          display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap;
          background: #ffffff; border: 1px solid #dbe4f0; border-radius: 18px;
          padding: 12px 16px; margin-bottom: 20px;
          box-shadow: 0 8px 24px -8px rgba(15, 23, 42, 0.07);
        }
        .adm-tabs { display: flex; gap: 8px; flex-wrap: wrap; }
        .adm-tab {
          display: inline-flex; align-items: center; gap: 7px;
          padding: 9px 16px; border-radius: 11px; border: 1.5px solid transparent;
          background: #f8fafc; color: #475569; font-size: 13px; font-weight: 700;
          cursor: pointer; transition: all 0.18s ease;
        }
        .adm-tab:hover { background: #eef2ff; color: #4338ca; }
        .adm-tab.active {
          background: linear-gradient(135deg, #4f46e5, #0ea5e9);
          color: #ffffff;
          box-shadow: 0 6px 16px rgba(79, 70, 229, 0.28);
        }
        .adm-search-box {
          position: relative; flex: 1; min-width: 240px; max-width: 380px;
        }
        .adm-search-ic { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: #64748b; }
        .adm-search {
          width: 100%; padding: 9px 12px 9px 36px; border-radius: 11px;
          border: 1.5px solid #cbd5e1; background: #f8fafc; color: #0f172a;
          font-size: 13px; font-weight: 600; outline: none;
        }
        .adm-search:focus { background: #fff; border-color: #4f46e5; box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.12); }

        /* Module Groups */
        .adm-group { margin-bottom: 24px; }
        .adm-group-title {
          font-family: 'Outfit', sans-serif; font-size: 16px; font-weight: 800;
          color: #0f172a; margin: 0 0 12px; display: flex; align-items: center; gap: 8px;
        }
        .adm-grid {
          display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 14px;
        }
        .adm-card {
          background: #ffffff; border: 1px solid #dbe4f0; border-radius: 16px;
          padding: 18px; display: flex; flex-direction: column; gap: 10px;
          cursor: pointer; transition: all 0.2s ease;
          box-shadow: 0 6px 18px -6px rgba(15, 23, 42, 0.06);
        }
        .adm-card:hover {
          transform: translateY(-3px);
          border-color: #818cf8;
          box-shadow: 0 14px 28px -10px rgba(79, 70, 229, 0.18);
        }
        .adm-card-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
        .adm-card-ic {
          width: 40px; height: 40px; border-radius: 12px;
          display: flex; align-items: center; justify-content: center;
          color: #ffffff; font-size: 18px;
        }
        .adm-card-badge {
          font-size: 10px; font-weight: 800; letter-spacing: 0.06em;
          padding: 3px 8px; border-radius: 9999px;
          background: #eef2ff; color: #4338ca; border: 1px solid #c7d2fe;
        }
        .adm-card h4 { margin: 0; font-size: 15px; font-weight: 800; color: #0f172a; }
        .adm-card p { margin: 0; font-size: 12.5px; color: #64748b; line-height: 1.45; }

        /* Panels for Users & Masters */
        .adm-panel {
          background: #ffffff; border: 1px solid #dbe4f0; border-radius: 18px;
          padding: 20px; box-shadow: 0 10px 26px -10px rgba(15, 23, 42, 0.08);
        }
        .adm-panel-head {
          display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
          margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid #e2e8f0;
        }
        .adm-btn {
          display: inline-flex; align-items: center; gap: 7px;
          padding: 8px 14px; border-radius: 10px;
          border: 1.5px solid #cbd5e1; background: #ffffff; color: #1e293b;
          font-size: 13px; font-weight: 700; cursor: pointer; text-decoration: none;
          transition: all 0.18s ease;
        }
        .adm-btn:hover:not(:disabled) { background: #f1f5f9; border-color: #94a3b8; }
        .adm-btn-primary {
          background: linear-gradient(135deg, #4f46e5, #0ea5e9); border-color: transparent; color: #fff;
        }
        .adm-btn-primary:hover:not(:disabled) { opacity: 0.94; }
        .adm-spin { animation: admSpin 0.8s linear infinite; }

        .adm-table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
        .adm-table th {
          background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%);
          color: #fff; text-align: left; padding: 11px 14px;
          font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.05em;
        }
        .adm-table td { padding: 11px 14px; border-bottom: 1px solid #e2e8f0; }
        .adm-table tr:nth-child(even) td { background: #f8fafc; }

        .adm-masters-grid {
          display: grid; grid-template-columns: 1fr 1fr; gap: 18px;
        }
        @media (max-width: 900px) { .adm-masters-grid { grid-template-columns: 1fr; } }
        .adm-chip-list {
          display: flex; flex-wrap: wrap; gap: 6px; max-height: 380px; overflow-y: auto; padding-top: 8px;
        }
        .adm-chip {
          padding: 4px 10px; border-radius: 8px; background: #f8fafc;
          border: 1px solid #cbd5e1; font-size: 12px; font-weight: 600; color: #1e293b;
        }
      `}</style>

      {/* WAVY HERO */}
      <header className="adm-hero">
        <div className="adm-waves" aria-hidden="true">
          <svg className="adm-wave adm-wave-1" viewBox="0 0 1440 120" preserveAspectRatio="none">
            <path d="M0,64 C240,110 480,10 720,58 C960,106 1200,20 1440,64 L1440,120 L0,120 Z" />
          </svg>
          <svg className="adm-wave adm-wave-2" viewBox="0 0 1440 120" preserveAspectRatio="none">
            <path d="M0,78 C320,24 640,116 960,64 C1180,28 1320,86 1440,70 L1440,120 L0,120 Z" />
          </svg>
        </div>

        <div className="adm-hero-top">
          <div className="adm-hero-left">
            <button className="adm-back" onClick={() => navigate("/dashboard")}>
              <FiArrowLeft /> Dashboard
            </button>
            <div className="adm-icon-box">
              <FiShield />
            </div>
            <div>
              <div className="adm-title-row">
                <h1 className="adm-title">Admin Control Center</h1>
                <span className="adm-pill">MASTER ADMIN PANEL</span>
              </div>
              <p className="adm-sub">Centralized governance for Job Orders, Amendments, Users &amp; Master Registries</p>
            </div>
          </div>

          <div className="adm-hero-actions">
            <button className="adm-back" onClick={() => loadAdminData(true)} disabled={loading}>
              <FiRefreshCw className={loading ? "adm-spin" : ""} /> {loading ? "Syncing..." : "Refresh All"}
            </button>
            <div className="adm-user-chip">
              <span className="adm-dot" />
              <span>{user?.username || "Admin"} ({user?.department || "Admin"})</span>
            </div>
          </div>
        </div>

        <div className="adm-stats">
          <div className="adm-stat">
            <div>
              <div className="adm-stat-lbl">Authorized Users</div>
              <div className="adm-stat-val">{loading ? "…" : users.length}</div>
              <div className="adm-stat-sub">{adminUsersCount} Admin accounts</div>
            </div>
            <div className="adm-stat-ic"><FiUsers /></div>
          </div>
          <div className="adm-stat">
            <div>
              <div className="adm-stat-lbl">Master Fabrics</div>
              <div className="adm-stat-val">{loading ? "…" : fabrics.length}</div>
              <div className="adm-stat-sub">MySQL MasterRegistries</div>
            </div>
            <div className="adm-stat-ic"><FiDatabase /></div>
          </div>
          <div className="adm-stat">
            <div>
              <div className="adm-stat-lbl">Master Shades</div>
              <div className="adm-stat-val">{loading ? "…" : shades.length}</div>
              <div className="adm-stat-sub">MySQL MasterRegistries</div>
            </div>
            <div className="adm-stat-ic"><FiLayers /></div>
          </div>
          <div className="adm-stat">
            <div>
              <div className="adm-stat-lbl">Backend Status</div>
              <div className="adm-stat-val" style={{ fontSize: 18 }}>
                {backendOnline === null ? "Checking…" : backendOnline ? "Online" : "Offline"}
              </div>
              <div className="adm-stat-sub">{ADMIN_MODULES.length} ERP modules linked</div>
            </div>
            <div className="adm-stat-ic">
              <FiCheckCircle style={{ color: backendOnline ? "#34d399" : "#fbbf24" }} />
            </div>
          </div>
        </div>
      </header>

      {/* NAVIGATION TABS */}
      <div className="adm-bar">
        <div className="adm-tabs">
          <button
            className={`adm-tab ${activeTab === "modules" ? "active" : ""}`}
            onClick={() => setActiveTab("modules")}
          >
            <FiGrid /> All Modules ({ADMIN_MODULES.length})
          </button>
          <button
            className={`adm-tab ${activeTab === "users" ? "active" : ""}`}
            onClick={() => setActiveTab("users")}
          >
            <FiUsers /> Users &amp; Credentials ({users.length})
          </button>
          <button
            className={`adm-tab ${activeTab === "masters" ? "active" : ""}`}
            onClick={() => setActiveTab("masters")}
          >
            <FiDatabase /> Master Registries ({fabrics.length + shades.length})
          </button>
          <button
            className={`adm-tab ${activeTab === "announcements" ? "active" : ""}`}
            onClick={() => setActiveTab("announcements")}
          >
            <FiBell /> Announcements &amp; Targets ({announcements.filter((a) => a.active !== false).length})
          </button>
        </div>

        {activeTab === "modules" && (
          <div className="adm-search-box">
            <FiSearch className="adm-search-ic" />
            <input
              className="adm-search"
              placeholder="Search any admin or ERP module..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        )}
      </div>

      {/* TAB 1: ALL MODULES */}
      {activeTab === "modules" && (
        <div>
          {groupedModules.map(([group, items]) => (
            <section key={group} className="adm-group">
              <h3 className="adm-group-title">{group}</h3>
              <div className="adm-grid">
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.path + item.title}
                      className="adm-card"
                      onClick={() => navigate(item.path)}
                    >
                      <div className="adm-card-head">
                        <div className="adm-card-ic" style={{ background: item.color }}>
                          <Icon />
                        </div>
                        <span className="adm-card-badge">{item.badge}</span>
                      </div>
                      <h4>{item.title}</h4>
                      <p>{item.desc}</p>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* TAB 2: USERS & CREDENTIALS */}
      {activeTab === "users" && (
        <div className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>JobOrder Credentials Directory</h3>
              <p style={{ margin: "3px 0 0", fontSize: 12.5, color: "#64748b" }}>
                Live users synced from the JobOrder Credentials Google Sheet
              </p>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button className="adm-btn" onClick={() => loadAdminData(true)} disabled={loading}>
                <FiRefreshCw className={loading ? "adm-spin" : ""} /> Refresh Users
              </button>
              <a
                className="adm-btn adm-btn-primary"
                href={CREDENTIALS_SHEET_URL}
                target="_blank"
                rel="noreferrer"
              >
                <FiExternalLink /> Open Credentials Sheet
              </a>
            </div>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Username</th>
                  <th>Department</th>
                  <th>Access Role</th>
                </tr>
              </thead>
              <tbody>
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: "center", color: "#64748b", padding: 28 }}>
                      {loading ? "Loading users from Google Sheet..." : "No users loaded."}
                    </td>
                  </tr>
                ) : (
                  users.map((u, idx) => (
                    <tr key={idx}>
                      <td>{idx + 1}</td>
                      <td style={{ fontWeight: 700 }}>{u.username}</td>
                      <td>{u.department || "—"}</td>
                      <td>
                        <span className="adm-card-badge">
                          {String(u.role || u.department || "user").toUpperCase()}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: MASTER REGISTRIES */}
      {activeTab === "masters" && (
        <div className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Fabric &amp; Shade MasterRegistries</h3>
              <p style={{ margin: "3px 0 0", fontSize: 12.5, color: "#64748b" }}>
                Live values fetched from MySQL MasterRegistries table
              </p>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <input
                className="adm-search"
                style={{ width: 220 }}
                placeholder="Filter fabrics or shades..."
                value={masterSearch}
                onChange={(e) => setMasterSearch(e.target.value)}
              />
              <button className="adm-btn adm-btn-primary" onClick={handleSyncMasters} disabled={syncingMasters}>
                <FiRefreshCw className={syncingMasters ? "adm-spin" : ""} />
                {syncingMasters ? "Syncing MySQL..." : "Force Sync MySQL"}
              </button>
            </div>
          </div>

          <div className="adm-masters-grid">
            <div style={{ border: "1px solid #e2e8f0", borderRadius: 14, padding: 14 }}>
              <h4 style={{ margin: "0 0 8px", fontSize: 14, fontWeight: 800 }}>
                Fabrics ({filteredFabrics.length})
              </h4>
              <div className="adm-chip-list">
                {filteredFabrics.map((f, i) => (
                  <span key={i} className="adm-chip">{f}</span>
                ))}
              </div>
            </div>

            <div style={{ border: "1px solid #e2e8f0", borderRadius: 14, padding: 14 }}>
              <h4 style={{ margin: "0 0 8px", fontSize: 14, fontWeight: 800 }}>
                Shades ({filteredShades.length})
              </h4>
              <div className="adm-chip-list">
                {filteredShades.map((s, i) => (
                  <span key={i} className="adm-chip">{s}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ANNOUNCEMENTS & WORK TARGETS */}
      {activeTab === "announcements" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1.25fr", gap: 18 }}>
          <form className="adm-panel" onSubmit={handleCreateAnnouncement}>
            <div className="adm-panel-head">
              <div>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Broadcast Announcement / Target</h3>
                <p style={{ margin: "3px 0 0", fontSize: 12.5, color: "#64748b" }}>
                  Appears live across the entire system for all selected departments
                </p>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Title *</label>
                <input
                  className="adm-search"
                  placeholder="e.g. Today's Cutting Target / Urgent Dispatch"
                  value={annForm.title}
                  onChange={(e) => setAnnForm((p) => ({ ...p, title: e.target.value }))}
                  required
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Work Target Limit (Optional)</label>
                <input
                  className="adm-search"
                  placeholder="e.g. 500 Pcs / 15 Lots before 6 PM"
                  value={annForm.targetLimit}
                  onChange={(e) => setAnnForm((p) => ({ ...p, targetLimit: e.target.value }))}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Priority</label>
                  <select
                    className="adm-search"
                    value={annForm.priority}
                    onChange={(e) => setAnnForm((p) => ({ ...p, priority: e.target.value }))}
                  >
                    <option value="target">🎯 Work Target</option>
                    <option value="urgent">⚡ Urgent</option>
                    <option value="warning">⚠️ Notice</option>
                    <option value="info">📢 Info</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Department</label>
                  <select
                    className="adm-search"
                    value={annForm.department}
                    onChange={(e) => setAnnForm((p) => ({ ...p, department: e.target.value }))}
                  >
                    <option value="ALL">All Departments</option>
                    <option value="Production">Production</option>
                    <option value="Sales">Sales</option>
                    <option value="Design">Design</option>
                    <option value="Admin">Admin</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Message *</label>
                <textarea
                  className="adm-search"
                  rows={3}
                  placeholder="Enter instructions or target details..."
                  value={annForm.message}
                  onChange={(e) => setAnnForm((p) => ({ ...p, message: e.target.value }))}
                  required
                />
              </div>

              <button type="submit" className="adm-btn adm-btn-primary" style={{ justifyContent: "center", padding: "11px 16px" }} disabled={annBusy}>
                <FiSend /> {annBusy ? "Broadcasting..." : "Trigger System-Wide Announcement"}
              </button>
            </div>
          </form>

          <div className="adm-panel">
            <div className="adm-panel-head">
              <div>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Active &amp; Past Broadcasts ({announcements.length})</h3>
                <p style={{ margin: "3px 0 0", fontSize: 12.5, color: "#64748b" }}>
                  Pause or delete announcements anytime
                </p>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 420, overflowY: "auto" }}>
              {announcements.length === 0 ? (
                <div style={{ padding: 32, textAlign: "center", color: "#64748b" }}>
                  No announcements triggered yet.
                </div>
              ) : (
                announcements.map((a) => (
                  <div
                    key={a.id}
                    style={{
                      border: "1px solid #dbe4f0",
                      borderRadius: 12,
                      padding: 14,
                      background: a.active === false ? "#f8fafc" : "#ffffff",
                      opacity: a.active === false ? 0.65 : 1,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <span className="adm-card-badge">{String(a.priority || "info").toUpperCase()}</span>
                          {a.targetLimit && (
                            <span className="adm-card-badge" style={{ background: "#fef3c7", color: "#b45309", borderColor: "#fcd34d" }}>
                              🎯 {a.targetLimit}
                            </span>
                          )}
                          <span style={{ fontSize: 11, color: "#64748b", fontWeight: 700 }}>
                            Dept: {a.department || "ALL"}
                          </span>
                        </div>
                        <h4 style={{ margin: "6px 0 3px", fontSize: 14.5, fontWeight: 800 }}>{a.title}</h4>
                        <p style={{ margin: 0, fontSize: 13, color: "#334155" }}>{a.message}</p>
                      </div>

                      <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                        <button
                          type="button"
                          className="adm-btn"
                          style={{ padding: "6px 10px", fontSize: 12 }}
                          onClick={() => handleToggleAnnouncement(a)}
                          title={a.active === false ? "Activate" : "Pause"}
                        >
                          {a.active === false ? <FiPlayCircle /> : <FiPauseCircle />}
                          {a.active === false ? "Resume" : "Pause"}
                        </button>
                        <button
                          type="button"
                          className="adm-btn"
                          style={{ padding: "6px 10px", fontSize: 12, color: "#dc2626", borderColor: "#fecaca" }}
                          onClick={() => handleDeleteAnnouncement(a.id)}
                          title="Delete"
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
