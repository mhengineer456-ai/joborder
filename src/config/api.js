// Centralized API & Environment Configuration for SalesMH React Frontend

export const BACKEND_API_URL =
  process.env.REACT_APP_BACKEND_URL ||
  'https://joborder-app-backend-production.up.railway.app/api';

export const GOOGLE_API_KEY =
  process.env.REACT_APP_GOOGLE_API_KEY || 'AIzaSyAomDFBkOySlIxKWSKGHe6ATv9gvaBr7uk';

export const JOB_ORDER_SPREADSHEET_ID =
  process.env.REACT_APP_JOB_ORDER_SPREADSHEET_ID || '1fKSwGBIpzWEFk566WRQ4bzQ0anJlmasoY8TwrTLQHXI';

export const CUTTING_SPREADSHEET_ID =
  process.env.REACT_APP_CUTTING_SPREADSHEET_ID || '1Hj3JeJEKB43aYYWv8gk2UhdU6BWuEQfCg5pBlTdBMNA';

export const TRACKING_SPREADSHEET_ID =
  process.env.REACT_APP_TRACKING_SPREADSHEET_ID || '1jTju43L6-M1_f-zl67IMsI-sj7RMiLXOXN6z0vzSyck';

export const APPSCRIPT_CHALLAN_URL =
  process.env.REACT_APP_APPSCRIPT_CHALLAN_URL ||
  'https://script.google.com/macros/s/AKfycbz1k9jfPQ7sbBqJggliaUTcyqSHThkPHSjrP7dfD0nLHXDozD-gIKSad3A9Yp6M1jTJlw/exec';

export const APPSCRIPT_JOB_ORDER_URL =
  process.env.REACT_APP_APPSCRIPT_JOB_ORDER_URL ||
  'https://script.google.com/macros/s/AKfycbxCARYdZJL_BNnZhDHT41Cl_gRQVvIEPlSOFARnLymIKlFvy8k52CCx-RsMtdtTLdvdYw/exec';

export const APPSCRIPT_SALES_ORDER_URL =
  process.env.REACT_APP_APPSCRIPT_SALES_ORDER_URL ||
  'https://script.google.com/macros/s/AKfycbwh24O_HFs9ihShK5ArOOvJOXfPkveX9Tx6VFyaKSNhK0WMT_-TSZoo5p5q_k8ZlDbR/exec';

export const APPSCRIPT_TRACKING_URL =
  process.env.REACT_APP_APPSCRIPT_TRACKING_URL ||
  'https://script.google.com/macros/s/AKfycbzV1WU0QyYN1brvsX1GNttlehah1eQMsgpnBshjRXpf7GxW2KfFJyYNqPGJiclE0NRX/exec';

export const APPSCRIPT_QR_SCAN_URL =
  process.env.REACT_APP_APPSCRIPT_QR_SCAN_URL ||
  'https://script.google.com/macros/s/AKfycbzFNn-bwuxvmGt7tu5SZnBtxRNLlpMa056e5Awi09TBrZkoMJICq6aVEMrILBGfb08uMQ/exec';

export const APPS_SCRIPT_FALLBACK_URL =
  process.env.REACT_APP_APPSCRIPT_PARTA_URL ||
  'https://script.google.com/macros/s/AKfycbxTvtHG8PvIO7joStX6htOoyeQ8l0V1ItzZEEWhNFLxbXyU22KEUCD3rE8Q2TtW7verzQ/exec';

/**
 * Helper to fetch Google Sheets API data with automatic retry, exponential backoff, 
 * and sessionStorage caching to survive 429 Rate Limit (Quota Exceeded) errors.
 */
export const fetchSheetsWithRetry = async (url, cacheKey = null, retries = 4, initialDelayMs = 1500) => {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url);
      const json = await res.json();

      const isQuotaError =
        res.status === 429 ||
        res.status === 503 ||
        json?.error?.code === 429 ||
        json?.error?.code === 503 ||
        (json?.error?.message && String(json.error.message).toLowerCase().includes('quota'));

      if (isQuotaError) {
        if (attempt < retries) {
          const backoff = initialDelayMs * Math.pow(2, attempt - 1) + Math.random() * 500;
          console.warn(
            `⚠️ Google Sheets Rate Limit (429/503) on attempt ${attempt}/${retries}. Waiting ${Math.round(
              backoff
            )}ms before retry...`
          );
          await new Promise((resolve) => setTimeout(resolve, backoff));
          continue;
        }
      }

      if (json && Array.isArray(json.values)) {
        if (cacheKey) {
          try {
            sessionStorage.setItem(cacheKey, JSON.stringify({ values: json.values, timestamp: Date.now() }));
          } catch (_) {}
        }
        return json;
      }

      if (json?.error) {
        if (attempt < retries && isQuotaError) {
          const backoff = initialDelayMs * Math.pow(2, attempt - 1) + Math.random() * 500;
          await new Promise((resolve) => setTimeout(resolve, backoff));
          continue;
        }
        // If retries exhausted and quota error, try cache before throwing
        if (cacheKey) {
          try {
            const cached = sessionStorage.getItem(cacheKey);
            if (cached) {
              const parsed = JSON.parse(cached);
              if (parsed && Array.isArray(parsed.values)) {
                console.warn(`⚠️ Google Sheets API 429 Quota Error. Falling back to cached data for key "${cacheKey}".`);
                return { values: parsed.values, isFromCache: true };
              }
            }
          } catch (_) {}
        }
        throw new Error(json.error.message || `Google Sheets API Error (${json.error.code || res.status})`);
      }

      return json;
    } catch (err) {
      const isQuotaOrNetwork =
        err.message.includes('429') ||
        err.message.includes('Quota') ||
        err.message.includes('Failed to fetch');

      if (attempt < retries && isQuotaOrNetwork) {
        const backoff = initialDelayMs * Math.pow(2, attempt - 1) + Math.random() * 500;
        await new Promise((resolve) => setTimeout(resolve, backoff));
        continue;
      }

      // Check sessionStorage fallback on error
      if (cacheKey) {
        try {
          const cached = sessionStorage.getItem(cacheKey);
          if (cached) {
            const parsed = JSON.parse(cached);
            if (parsed && Array.isArray(parsed.values)) {
              console.warn(`⚠️ Fetch error (${err.message}). Falling back to cached data for "${cacheKey}".`);
              return { values: parsed.values, isFromCache: true };
            }
          }
        } catch (_) {}
      }
      throw err;
    }
  }
};

