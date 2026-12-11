import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FiAlertCircle, FiBell, FiTarget, FiX, FiZap } from "react-icons/fi";
import { useAuth } from "../auth/AuthContext";
import { BACKEND_API_URL } from "../config/api";

const LOCAL_CACHE_KEY = "mh_announcements_cache";

async function fetchActiveAnnouncements() {
  const candidates =
    typeof window !== "undefined" && window.location.hostname === "localhost"
      ? [
          "http://localhost:5002/api/announcements/active",
          "http://localhost:5000/api/announcements/active",
          `${BACKEND_API_URL}/announcements/active`,
        ]
      : [`${BACKEND_API_URL}/announcements/active`];

  for (const url of candidates) {
    try {
      const res = await Promise.race([
        fetch(url),
        new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 4000)),
      ]);
      if (res && res.ok) {
        const json = await res.json();
        if (json?.ok && Array.isArray(json.announcements)) {
          try {
            localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(json.announcements));
          } catch (_) {}
          return json.announcements;
        }
      }
    } catch (_) {
      // try next candidate
    }
  }

  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((a) => a.active !== false);
    }
  } catch (_) {}
  return [];
}

const PRIORITY_THEMES = {
  urgent: {
    bg: "linear-gradient(90deg, #991b1b 0%, #dc2626 55%, #b91c1c 100%)",
    border: "#fca5a5",
    badgeBg: "rgba(255,255,255,0.22)",
    label: "URGENT",
    Icon: FiZap,
  },
  target: {
    bg: "linear-gradient(90deg, #0f172a 0%, #1e1b4b 50%, #0f4c81 100%)",
    border: "#38bdf8",
    badgeBg: "rgba(56, 189, 248, 0.24)",
    label: "WORK TARGET",
    Icon: FiTarget,
  },
  warning: {
    bg: "linear-gradient(90deg, #92400e 0%, #d97706 60%, #b45309 100%)",
    border: "#fcd34d",
    badgeBg: "rgba(255,255,255,0.2)",
    label: "NOTICE",
    Icon: FiAlertCircle,
  },
  info: {
    bg: "linear-gradient(90deg, #312e81 0%, #4338ca 55%, #0284c7 100%)",
    border: "#a5b4fc",
    badgeBg: "rgba(255,255,255,0.2)",
    label: "ANNOUNCEMENT",
    Icon: FiBell,
  },
};

export default function GlobalAnnouncementBar() {
  const { user } = useAuth();
  const [announcements, setAnnouncements] = useState([]);
  const [dismissedIds, setDismissedIds] = useState(() => new Set());

  const load = useCallback(async () => {
    if (!user) return;
    const list = await fetchActiveAnnouncements();
    setAnnouncements(list);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    load();
    const timer = setInterval(load, 20000);
    const onUpdated = () => load();
    window.addEventListener("mh-announcement-updated", onUpdated);
    return () => {
      clearInterval(timer);
      window.removeEventListener("mh-announcement-updated", onUpdated);
    };
  }, [user, load]);

  const visibleAnnouncements = useMemo(() => {
    if (!user) return [];
    const userDept = String(user.department || "").trim().toLowerCase();
    const userRole = String(user.role || "").trim().toLowerCase();

    return announcements.filter((a) => {
      if (dismissedIds.has(a.id)) return false;
      const targetDept = String(a.department || "ALL").trim().toLowerCase();
      if (targetDept === "all" || !targetDept) return true;
      return targetDept === userDept || targetDept === userRole;
    });
  }, [announcements, dismissedIds, user]);

  if (!user || visibleAnnouncements.length === 0) return null;

  return (
    <div className="mh-ann-stack" role="region" aria-label="System Announcements">
      <style>{`
        .mh-ann-stack {
          display: flex;
          flex-direction: column;
          gap: 4px;
          padding: 6px 16px;
          background: #0f172a;
          border-bottom: 1px solid rgba(148, 163, 184, 0.25);
        }
        .mh-ann-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 9px 16px;
          border-radius: 10px;
          color: #ffffff;
          font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
          font-size: 13px;
          box-shadow: 0 4px 14px rgba(15, 23, 42, 0.25);
          flex-wrap: wrap;
        }
        .mh-ann-left {
          display: flex;
          align-items: center;
          gap: 10px;
          flex: 1;
          min-width: 240px;
          flex-wrap: wrap;
        }
        .mh-ann-badge {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 3px 9px;
          border-radius: 9999px;
          font-size: 10.5px;
          font-weight: 800;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          border: 1px solid rgba(255,255,255,0.28);
        }
        .mh-ann-target {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 3px 10px;
          border-radius: 9999px;
          background: #fbbf24;
          color: #0f172a;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.04em;
        }
        .mh-ann-title {
          font-weight: 800;
          font-size: 13.5px;
        }
        .mh-ann-msg {
          color: rgba(255, 255, 255, 0.92);
          font-weight: 500;
        }
        .mh-ann-right {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 11.5px;
          color: rgba(255,255,255,0.8);
        }
        .mh-ann-close {
          width: 26px;
          height: 26px;
          border-radius: 8px;
          border: 1px solid rgba(255,255,255,0.25);
          background: rgba(255,255,255,0.12);
          color: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }
        .mh-ann-close:hover {
          background: rgba(255,255,255,0.25);
        }
      `}</style>

      {visibleAnnouncements.map((item) => {
        const theme = PRIORITY_THEMES[item.priority] || PRIORITY_THEMES.info;
        const Icon = theme.Icon;
        return (
          <div
            key={item.id}
            className="mh-ann-bar"
            style={{
              background: theme.bg,
              borderLeft: `4px solid ${theme.border}`,
            }}
          >
            <div className="mh-ann-left">
              <span className="mh-ann-badge" style={{ background: theme.badgeBg }}>
                <Icon size={12} /> {theme.label}
              </span>
              {item.targetLimit && (
                <span className="mh-ann-target">🎯 TARGET: {item.targetLimit}</span>
              )}
              {item.title && <span className="mh-ann-title">{item.title}</span>}
              {item.message && <span className="mh-ann-msg">{item.message}</span>}
            </div>

            <div className="mh-ann-right">
              {item.department && item.department !== "ALL" && (
                <span>Dept: {item.department}</span>
              )}
              <span>By {item.createdBy || "Admin"}</span>
              <button
                type="button"
                className="mh-ann-close"
                title="Dismiss for this session"
                onClick={() =>
                  setDismissedIds((prev) => {
                    const next = new Set(prev);
                    next.add(item.id);
                    return next;
                  })
                }
              >
                <FiX size={14} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
