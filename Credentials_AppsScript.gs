// Standalone Google Apps Script for "ID PASSWORD" Spreadsheet
// Sheet ID: 1iBDfsxA9XEC9nhQE-ALBYlyGRZWOaCYvWsnGfYYbr1I
// Tab Name: JobOrder Credentials

const CREDENTIALS_SHEET_ID = '1iBDfsxA9XEC9nhQE-ALBYlyGRZWOaCYvWsnGfYYbr1I';
const CREDENTIALS_TAB_NAME = 'JobOrder Credentials';

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getCredentialsList_() {
  const ss =
    SpreadsheetApp.getActiveSpreadsheet() ||
    SpreadsheetApp.openById(CREDENTIALS_SHEET_ID);

  const sh =
    ss.getSheetByName(CREDENTIALS_TAB_NAME) ||
    ss.getSheetByName('JobOrderCredentials') ||
    ss.getSheets()[0];

  const data = sh.getDataRange().getValues();
  if (!data || data.length < 2) return [];

  const headers = data[0].map((h) => String(h || '').toLowerCase().trim());
  const userIdx = headers.findIndex((h) => h.includes('user'));
  const passIdx = headers.findIndex((h) => h.includes('pass'));
  const deptIdx = headers.findIndex((h) => h.includes('dept') || h.includes('department') || h.includes('role'));

  const list = [];
  for (let i = 1; i < data.length; i++) {
    const u = String(data[i][userIdx !== -1 ? userIdx : 0] || '').trim();
    const p = String(data[i][passIdx !== -1 ? passIdx : 1] || '').trim();
    const d = String(data[i][deptIdx !== -1 ? deptIdx : 2] || '').trim();
    if (!u) continue;

    const normD = d.toLowerCase();
    const role = normD.includes('admin')
      ? 'admin'
      : normD.includes('sale')
      ? 'sales'
      : normD.includes('prod')
      ? 'production'
      : 'viewer';

    list.push({
      username: u,
      password: p,
      department: d || 'Viewer',
      role: role,
    });
  }
  return list;
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : 'getCredentials';
    if (action === 'getCredentials') {
      const credentials = getCredentialsList_();
      return jsonOut_({ success: true, count: credentials.length, credentials: credentials });
    }
    return jsonOut_({ success: true, method: 'GET' });
  } catch (err) {
    return jsonOut_({ success: false, error: err.message || String(err) });
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const action = String(body.action || 'getCredentials');

    if (action === 'getCredentials') {
      const credentials = getCredentialsList_();
      return jsonOut_({ success: true, count: credentials.length, credentials: credentials });
    }

    if (action === 'verifyLogin') {
      const uIn = String(body.username || '').trim().toLowerCase();
      const pIn = String(body.password || '').trim();
      const credentials = getCredentialsList_();
      const match = credentials.find(
        (c) => c.username.toLowerCase() === uIn && String(c.password) === pIn
      );
      if (!match) {
        return jsonOut_({ success: false, error: 'Invalid username or password' });
      }
      return jsonOut_({
        success: true,
        user: { username: match.username, department: match.department, role: match.role },
      });
    }

    return jsonOut_({ success: false, error: 'Unknown action' });
  } catch (err) {
    return jsonOut_({ success: false, error: err.message || String(err) });
  }
}
