import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from "react";
import { GOOGLE_API_KEY } from "../config/api";

const APPSCRIPT_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbx526hrtkVukVL6e2jU8iaYsZa-eHhT4zIh5LPIx_X0WCP7wPDKahnCdYzb2v6etM5f5g/exec";
const CREDENTIALS_SHEET_ID = "1iBDfsxA9XEC9nhQE-ALBYlyGRZWOaCYvWsnGfYYbr1I";
const CREDENTIALS_TAB = "JobOrder Credentials";

// Mapped directly from JobOrder Credentials tab in sheet 1iBDfsxA9XEC9nhQE-ALBYlyGRZWOaCYvWsnGfYYbr1I
const INITIAL_CREDENTIALS = [
  { username: "Paras", password: "1125", department: "Admin", role: "admin" },
  { username: "Aman", password: "626526", department: "Sales", role: "sales" },
  { username: "Monu", password: "651", department: "Production", role: "production" },
];

const parseSheetCredentials = (rows = []) => {
  if (!Array.isArray(rows) || rows.length < 2) return [];
  const headers = rows[0].map((h) => String(h || "").toLowerCase().trim());
  const userIdx = headers.findIndex((h) => h.includes("user"));
  const passIdx = headers.findIndex((h) => h.includes("pass"));
  const deptIdx = headers.findIndex((h) => h.includes("dept") || h.includes("department") || h.includes("role"));

  const list = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i] || [];
    const u = String(r[userIdx !== -1 ? userIdx : 0] || "").trim();
    const p = String(r[passIdx !== -1 ? passIdx : 1] || "").trim();
    const d = String(r[deptIdx !== -1 ? deptIdx : 2] || "").trim();
    if (!u) continue;
    const normD = d.toLowerCase();
    const role = normD.includes("admin")
      ? "admin"
      : normD.includes("sale")
      ? "sales"
      : normD.includes("prod")
      ? "production"
      : "viewer";
    list.push({ username: u, password: p, department: d || "Viewer", role });
  }
  return list;
};

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem("auth_user");
    return raw ? JSON.parse(raw) : null;
  });

  const [credentials, setCredentials] = useState(INITIAL_CREDENTIALS);
  const [loadingCreds, setLoadingCreds] = useState(false);
  const [credsSynced, setCredsSynced] = useState(false);

  const loadLiveCredentials = useCallback(async () => {
    // 1. Primary: Direct Google Sheets v4 API with API Key
    try {
      const range = encodeURIComponent(`${CREDENTIALS_TAB}!A1:Z`);
      const sheetUrl = `https://sheets.googleapis.com/v4/spreadsheets/${CREDENTIALS_SHEET_ID}/values/${range}?key=${GOOGLE_API_KEY}`;
      const sheetRes = await fetch(sheetUrl).then((r) => (r.ok ? r.json() : null));
      const parsed = parseSheetCredentials(sheetRes?.values || []);
      if (parsed.length > 0) return parsed;
    } catch (_) {}

    // 2. Fallback: Apps Script POST
    try {
      const postRes = await fetch(APPSCRIPT_WEB_APP_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ action: "getCredentials" }),
      }).then((r) => r.json());
      if (postRes?.credentials && Array.isArray(postRes.credentials) && postRes.credentials.length > 0) {
        return postRes.credentials;
      }
    } catch (_) {}

    // 3. Fallback: Apps Script GET
    try {
      const getRes = await fetch(`${APPSCRIPT_WEB_APP_URL}?action=getCredentials`).then((r) => r.json());
      if (getRes?.credentials && Array.isArray(getRes.credentials) && getRes.credentials.length > 0) {
        return getRes.credentials;
      }
    } catch (_) {}

    return null;
  }, []);

  const fetchCredentials = useCallback(async () => {
    try {
      setLoadingCreds(true);
      const live = await loadLiveCredentials();
      if (live && live.length > 0) {
        setCredentials(live);
        setCredsSynced(true);
        return live;
      }
      setCredsSynced(false);
    } catch (err) {
      console.warn("Using cached credentials sheet mapping:", err);
      setCredsSynced(false);
    } finally {
      setLoadingCreds(false);
    }
    return null;
  }, [loadLiveCredentials]);

  useEffect(() => {
    fetchCredentials();
  }, [fetchCredentials]);

  useEffect(() => {
    if (user) {
      localStorage.setItem("auth_user", JSON.stringify(user));
      localStorage.setItem("mh-user-name", user.username);
    } else {
      localStorage.removeItem("auth_user");
    }
  }, [user]);

  const login = async (username, password) => {
    let list = credentials;
    const live = await loadLiveCredentials();
    if (live && live.length > 0) {
      list = live;
      setCredentials(list);
      setCredsSynced(true);
    }

    const normInputUser = String(username || "").trim().toLowerCase();
    const normInputPass = String(password || "").trim();

    const found = list.find(
      (u) =>
        String(u.username || "").trim().toLowerCase() === normInputUser &&
        String(u.password || "").trim() === normInputPass
    );

    if (!found) {
      throw new Error("Invalid username or password");
    }

    const role =
      found.role ||
      (String(found.department || "").toLowerCase().includes("admin")
        ? "admin"
        : String(found.department || "").toLowerCase().includes("sale")
        ? "sales"
        : String(found.department || "").toLowerCase().includes("prod")
        ? "production"
        : "viewer");

    const loggedUser = { username: found.username, department: found.department, role };
    setUser(loggedUser);
    localStorage.setItem("mh-user-name", found.username);
    return loggedUser;
  };

  const logout = () => setUser(null);

  const value = useMemo(
    () => ({ user, login, logout, credentials, fetchCredentials, loadingCreds, credsSynced }),
    [user, credentials, loadingCreds, credsSynced, fetchCredentials]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
