/* =========================================================================
 * background.js — service worker
 *   - Giữ OAuth token (chrome.identity)
 *   - Gọi Gmail API đọc thư trong cửa sổ thời gian gần nhất
 *   - Tách mã OTP bằng thuật toán chấm điểm (không lấy số đầu tiên gặp được)
 * Không gửi dữ liệu đi đâu ngoài gmail.googleapis.com.
 * ========================================================================= */
importScripts("shared.js");

const GMAIL_BASE = "https://gmail.googleapis.com/gmail/v1/users/me";
const MAX_LISTED = 30;       // số thư tối đa lấy từ Gmail
const FETCH_CHUNK = 5;       // số thư tải song song mỗi lượt

const DEFAULT_SETTINGS = {
  lookbackMinutes: 5,
  inboxOnly: false,
  extraQuery: ""
};

/* ---------------------------------------------------------------- settings */
async function getSettings() {
  const stored = await chrome.storage.local.get("settings");
  return Object.assign({}, DEFAULT_SETTINGS, (stored && stored.settings) || {});
}

chrome.runtime.onInstalled.addListener(async (details) => {
  const stored = await chrome.storage.local.get("settings");
  if (!stored || !stored.settings) {
    await chrome.storage.local.set({ settings: DEFAULT_SETTINGS });
  }
  if (details.reason === "install") {
    const clientId = chrome.runtime.getManifest().oauth2 && chrome.runtime.getManifest().oauth2.client_id;
    if (!clientId || clientId.indexOf("REPLACE_WITH_YOUR_CLIENT_ID") === 0) {
      chrome.runtime.openOptionsPage();
    }
  }
});

/* ---------------------------------------------------------------- messages */
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  handleMessage(msg)
    .then(sendResponse)
    .catch((err) => sendResponse({ ok: false, error: normalizeError(err) }));
  return true; // giữ kênh mở cho phản hồi bất đồng bộ
});

async function handleMessage(msg) {
  switch (msg && msg.type) {
    case "auth:status":
      return authStatus();
    case "auth:signout":
      await chrome.storage.local.remove("profile");
      return OtpAuth.signOut();
    case "otp:fetch":
      return fetchOtp(msg || {});
    default:
      return { ok: false, error: { code: "unknown", message: "Yêu cầu không hợp lệ" } };
  }
}

async function authStatus() {
  try {
    await OtpAuth.getToken(false);
  } catch (err) {
    return { ok: true, authorized: false };
  }
  const profile = await chrome.storage.local.get("profile");
  return {
    ok: true,
    authorized: true,
    email: (profile && profile.profile && profile.profile.email) || ""
  };
}

/* ------------------------------------------------------------------- Gmail */
async function gmailGet(pathAndQuery, retryOn401) {
  const token = await OtpAuth.getToken(false);
  const res = await fetch(GMAIL_BASE + pathAndQuery, {
    method: "GET",
    cache: "no-store",
    headers: { Authorization: "Bearer " + token }
  });

  if (res.status === 401 && retryOn401 !== false) {
    await OtpAuth.dropToken(token);
    return gmailGet(pathAndQuery, false);
  }

  const raw = await res.text();
  let data = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch (e) {
    /* để bên dưới báo lỗi HTTP */
  }

  if (!res.ok) {
    const detail =
      (data && data.error && (data.error.message || data.error.status)) || "HTTP " + res.status;
    const err = new Error(detail);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data || {};
}

function buildQuery(settings) {
  const terms =
    '(otp OR code OR verification OR passcode OR "security code" OR "mã xác thực" OR "mã xác nhận" OR "xác thực")';
  let query = "newer_than:1d " + terms;
  if (settings.inboxOnly) query = "in:inbox " + query;
  if (settings.extraQuery) query += " " + settings.extraQuery;
  return query;
}

async function fetchOtp(msg) {
  const settings = await getSettings();
  if (typeof msg.lookbackMinutes === "number") {
    settings.lookbackMinutes = msg.lookbackMinutes;
  }
  const lookbackMs = Math.min(Math.max(settings.lookbackMinutes || 5, 1), 60) * 60 * 1000;
  const now = Date.now();

  const email = await cachedProfileEmail();
  const query = buildQuery(settings);
  const list = await gmailGet(
    "/messages?maxResults=" + MAX_LISTED + "&q=" + encodeURIComponent(query)
  );
  const ids = (list.messages || []).map((m) => m.id).filter(Boolean);

  let scanned = 0;
  for (let i = 0; i < ids.length; i += FETCH_CHUNK) {
    const chunk = ids.slice(i, i + FETCH_CHUNK);
    const messages = await Promise.all(
      chunk.map((id) => gmailGet("/messages/" + id + "?format=full").catch(() => null))
    );

    const parsed = messages
      .filter(Boolean)
      .map(parseMessage)
      .sort((a, b) => b.receivedMs - a.receivedMs);

    if (parsed.length === 0) continue;

    // Danh sách của Gmail đã sắp mới → cũ. Nếu thư mới nhất của lô đã quá cũ
    // thì các lô sau chắc chắn cũ hơn nữa → dừng.
    if (now - parsed[0].receivedMs > lookbackMs) break;

    for (const mail of parsed) {
      if (now - mail.receivedMs > lookbackMs) continue;
      scanned++;
      const code = extractOtp(mail.text);
      if (code) {
        return {
          ok: true,
          email: email,
          code: code,
          subject: mail.subject,
          sender: mail.sender,
          receivedAt: new Date(mail.receivedMs).toISOString(),
          ageSeconds: Math.max(0, Math.round((now - mail.receivedMs) / 1000)),
          scannedMessages: scanned,
          lookbackMinutes: Math.round(lookbackMs / 60000)
        };
      }
    }
  }

  return {
    ok: true,
    email: email,
    code: null,
    scannedMessages: scanned,
    lookbackMinutes: Math.round(lookbackMs / 60000)
  };
}

/** Lấy email tài khoản qua Gmail profile, cache lại để popup hiển thị. */
async function cachedProfileEmail() {
  const stored = await chrome.storage.local.get("profile");
  if (stored && stored.profile && stored.profile.email) return stored.profile.email;
  try {
    const profile = await gmailGet("/profile");
    const email = (profile && profile.emailAddress) || "";
    if (email) await chrome.storage.local.set({ profile: { email: email } });
    return email;
  } catch (e) {
    return "";
  }
}

/* ------------------------------------------------------------ parse message */
function headerMap(payload) {
  const map = {};
  const headers = (payload && payload.headers) || [];
  for (const h of headers) {
    const name = String(h.name || "").toLowerCase();
    if (name && !(name in map)) map[name] = String(h.value || "");
  }
  return map;
}

function collectBody(payload, acc) {
  if (!payload) return acc;
  const mime = String(payload.mimeType || "").toLowerCase();
  const data = payload.body && payload.body.data;
  if (data) {
    if (mime === "text/plain") acc.plain.push(data);
    else if (mime === "text/html") acc.html.push(data);
    else if (!mime) acc.plain.push(data);
  }
  const parts = payload.parts || [];
  for (const part of parts) collectBody(part, acc);
  return acc;
}

function decodeBase64Url(value) {
  const normalized = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder("utf-8").decode(bytes);
  } catch (e) {
    return "";
  }
}

function htmlToText(html) {
  return String(html)
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/[ \t\u00a0]+/g, " ");
}

function parseMessage(msg) {
  const headers = headerMap(msg.payload);
  const body = collectBody(msg.payload, { plain: [], html: [] });
  let text = body.plain.map(decodeBase64Url).join("\n\n").trim();
  if (!text && body.html.length) {
    text = htmlToText(body.html.map(decodeBase64Url).join("\n\n"));
  }
  const subject = headers.subject || "";
  const snippet = msg.snippet || "";
  return {
    id: msg.id,
    receivedMs: Number(msg.internalDate || 0),
    subject: subject,
    sender: headers.from || "",
    text: subject + "\n" + text + "\n" + snippet
  };
}

/* --------------------------------------------------------------- OTP parser */
/**
 * Tách mã OTP dạng số (4–8 chữ số) hoặc chữ-số (6–8 ký tự, có cả chữ và số).
 * Chấm điểm từng ứng viên để không bắt nhầm năm, giá tiền, mã đơn hàng, email.
 */
function extractOtp(text) {
  const body = String(text || "");
  if (!body) return null;

  const otpKeyword =
    /(otp|one[-\s]?time|verification|verify|security\s*code|passcode|\bcode\b|mã\s*xác|xác\s*thực|xác\s*nhận|authentication)/i;
  if (!otpKeyword.test(body)) return null;

  const numeric = bestNumericCandidate(body, otpKeyword);
  const alpha = bestAlphanumericCandidate(body, otpKeyword);

  // Mã chữ-số cần điểm cao hơn hẳn vì dễ trùng tên sản phẩm / mã đơn hàng.
  if (alpha && alpha.score >= 6 && (!numeric || alpha.score > numeric.score)) return alpha.value;
  if (numeric && numeric.score >= 2) return numeric.value;
  if (alpha && alpha.score >= 6) return alpha.value;
  return null;
}

function bestNumericCandidate(body, otpKeyword) {
  const noisyContext =
    /(giảm\s*giá|discount|promo|coupon|voucher|mã\s*giảm|đơn\s*hàng|order\s*(id|no)|invoice|hóa\s*đơn|tổng\s*tiền|total)/i;
  const nearKeyword = /(code|otp|mã|xác\s*thực|verification|passcode)\s*[:=\-–—]?\s*$/i;
  const re = /\b(\d{4,8})\b/g;

  let best = null;
  let match;
  while ((match = re.exec(body)) !== null) {
    const value = match[1];
    const before = body.slice(Math.max(0, match.index - 50), match.index);
    const after = body.slice(match.index + value.length, match.index + value.length + 20);

    let score = 0;
    if (value.length === 6) score += 6;
    else if (value.length === 4 || value.length === 5) score += 2;
    else score += 1;

    if (otpKeyword.test(before.slice(-40))) score += 4;
    if (nearKeyword.test(before)) score += 5;
    if (/^(19|20)\d{2}$/.test(value)) score -= 4;                  // năm
    if (/^\s*[.,]\s*\d/.test(after)) score -= 3;                   // giá tiền
    if (noisyContext.test(before.slice(-45))) score -= 6;          // khuyến mãi
    if (/(tháng|năm|ngày|giờ|month|year|date|hour|điện\s*thoại|phone)/i.test(before.slice(-25))) score -= 4;

    if (!best || score > best.score) best = { value: value, score: score };
  }
  return best;
}

function bestAlphanumericCandidate(body, otpKeyword) {
  const noisyContext =
    /(giảm\s*giá|discount|promo|coupon|voucher|mã\s*giảm|đơn\s*hàng|order|invoice|hóa\s*đơn|tổng\s*tiền|total|receipt|tracking|booking)/i;
  const nearKeyword = /(code|otp|mã|pin|passcode|verification)\s*[:=\-–—]?\s*$/i;
  // Tiền tố hay gặp ở mã sản phẩm / thuật ngữ, không phải OTP.
  const noisePrefix = /^(covid|http|https|sha|iso|utf|smtp|imap|oauth|html|json|xml|sku|inv|ref|ord|txn|api|www)/i;
  const re = /[A-Za-z0-9]{6,8}/g;

  let best = null;
  let match;
  while ((match = re.exec(body)) !== null) {
    const value = match[0];
    const start = match.index;
    const end = start + value.length;
    const prev = start > 0 ? body.charAt(start - 1) : "";
    const next = end < body.length ? body.charAt(end) : "";

    // Phải là một token độc lập, không nằm trong chuỗi dài / email / URL / hashtag.
    if (/[A-Za-z0-9]/.test(prev) || /[A-Za-z0-9]/.test(next)) continue;
    if (prev === "#" || prev === "@" || prev === "/" || prev === ".") continue;
    if (next === "@" || next === "/") continue;
    if (next === "." && /[A-Za-z]/.test(body.charAt(end + 1))) continue;

    if (!/\d/.test(value) || !/[A-Za-z]/.test(value)) continue;

    const before = body.slice(Math.max(0, start - 50), start);

    let score = 0;
    if (value.length === 6) score += 5;
    else if (value.length === 7) score += 3;
    else score += 2;

    const digits = (value.match(/\d/g) || []).length;
    if (digits >= 2) score += 2;
    if (digits >= 3) score += 1;

    if (/^[A-Z0-9]+$/.test(value)) score += 2;        // toàn chữ hoa + số: giống mã OTP
    else if (/^[a-z0-9]+$/.test(value)) score -= 1;    // toàn chữ thường + số: dễ là username

    if (nearKeyword.test(before)) score += 5;
    if (otpKeyword.test(before.slice(-40))) score += 4;
    if (noisePrefix.test(value)) score -= 8;
    if (/^[a-z]{3,}\d+$/.test(value)) score -= 5;      // user123, order456 (chữ thường)
    if (noisyContext.test(before.slice(-45))) score -= 6;
    if (/(tháng|năm|ngày|giờ|month|year|date|hour|điện\s*thoại|phone)/i.test(before.slice(-25))) score -= 4;

    if (!best || score > best.score) best = { value: value, score: score };
  }
  return best;
}

/* ------------------------------------------------------------------- errors */
function normalizeError(err) {
  if (!err) return { code: "unknown", message: "Lỗi không xác định" };
  if (err.code === "auth-required") {
    return { code: "auth-required", message: "Chưa đăng nhập Google." };
  }
  const status = err.status || 0;
  const raw = String(err.message || err);

  if (status === 401) return { code: "auth-required", message: "Phiên đăng nhập đã hết hạn." };
  if (/ACCESS_TOKEN_SCOPE_INSUFFICIENT/i.test(raw)) {
    return {
      code: "scope-denied",
      message: "Tài khoản chưa cấp quyền đọc Gmail cho extension này."
    };
  }
  if (/has not been used in project|is disabled|SERVICE_DISABLED/i.test(raw)) {
    return {
      code: "api-disabled",
      message: "Gmail API chưa được bật cho OAuth client (Google Cloud Console → APIs & Services)."
    };
  }
  if (status === 403) return { code: "forbidden", message: raw };
  if (status === 429) return { code: "rate-limited", message: "Gmail API tạm giới hạn tần suất, thử lại sau." };
  if (/Failed to fetch|NetworkError|network/i.test(raw)) {
    return { code: "network", message: "Không kết nối được Gmail API (kiểm tra mạng)." };
  }
  return { code: "unknown", message: raw };
}
