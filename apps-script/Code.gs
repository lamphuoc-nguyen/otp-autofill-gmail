/**
 * Gmail OTP bridge cho extension "Gmail OTP Autofill (Personal)" — bản GET
 *
 * Deploy:
 *   1. script.google.com -> New project -> dán file này vào Code.gs
 *   2. Đổi SECRET_TOKEN thành chuỗi bí mật riêng (>= 24 ký tự)
 *   3. Deploy -> New deployment -> Web app
 *        Execute as     : Me
 *        Who has access : Anyone
 *   4. Copy URL ".../exec" dán vào API_URL trong popup.js
 *   5. Lần đầu bấm Review permissions -> cấp quyền đọc Gmail cho chính mình
 *
 * So với bản gốc:
 *   - Quét 30 thread thay vì 5, bỏ giới hạn in:inbox (bắt cả thư đã archive)
 *   - Quét mọi tin trong cửa sổ 5 phút, không chỉ tin cuối thread
 *   - Chấm điểm ứng viên mã: ưu tiên 6 chữ số, tránh năm / giá tiền / mã giảm giá
 *   - Token nằm trong query string (?key=) — đổi được tại script.google.com
 *     nếu lo lắng về log URL; dùng cá nhân thì chấp nhận được.
 */

const SECRET_TOKEN = "YOUR_SECRET_TOKEN";
const MAX_AGE_MS = 5 * 60 * 1000; // 5 phút
const MAX_THREADS = 30;

function doGet(e) {
  try {
    const key = e && e.parameter ? String(e.parameter.key || "") : "";
    if (!SECRET_TOKEN || SECRET_TOKEN === "YOUR_SECRET_TOKEN" || key !== SECRET_TOKEN) {
      return json_({ error: "Unauthorized" });
    }
    return json_(findLatestOtp_());
  } catch (err) {
    return json_({ error: String((err && err.message) || err) });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function findLatestOtp_() {
  const threads = GmailApp.search("newer_than:1d", 0, MAX_THREADS);
  const now = Date.now();
  let scanned = 0;

  for (let t = 0; t < threads.length; t++) {
    const messages = threads[t].getMessages(); // cũ -> mới
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i];
      const receivedMs = msg.getDate().getTime();
      if (now - receivedMs > MAX_AGE_MS) break; // tin cũ hơn cửa sổ 5 phút
      scanned++;

      let text = "";
      try {
        text = (msg.getSubject() || "") + "\n" + (msg.getPlainBody() || "");
      } catch (ignore) {
        continue;
      }

      const code = extractOtp_(text);
      if (code) {
        return {
          code: code,
          subject: msg.getSubject() || "",
          sender: msg.getFrom() || "",
          receivedAt: new Date(receivedMs).toISOString(),
          ageSeconds: Math.max(0, Math.round((now - receivedMs) / 1000)),
          scannedMessages: scanned
        };
      }
    }
  }
  return { code: null, scannedMessages: scanned };
}

function extractOtp_(text) {
  const otpKeyword = /(otp|one[-\s]?time|verification|verify|security\s*code|passcode|\bcode\b|mã\s*xác|xác\s*thực|xác\s*nhận|authentication)/i;
  if (!otpKeyword.test(text)) return null;

  const noisyContext = /(giảm\s*giá|discount|promo|coupon|voucher|mã\s*giảm|đơn\s*hàng|order\s*(id|no)|invoice|hóa\s*đơn|tổng\s*tiền|total)/i;
  const nearKeyword = /(code|otp|mã|xác\s*thực|verification|passcode)\s*[:=\-–—]?\s*$/i;
  const re = /\b(\d{4,8})\b/g;

  let best = null;
  let m;
  while ((m = re.exec(text)) !== null) {
    const value = m[1];
    const before = text.slice(Math.max(0, m.index - 50), m.index);
    const after = text.slice(m.index + value.length, m.index + value.length + 20);

    let score = 0;
    if (value.length === 6) score += 6;
    else if (value.length === 4 || value.length === 5) score += 2;
    else score += 1; // 7-8 chữ số

    if (otpKeyword.test(before.slice(-40))) score += 4;
    if (nearKeyword.test(before)) score += 5;
    if (/^(19|20)\d{2}$/.test(value)) score -= 4;            // năm
    if (/^\s*[.,]\s*\d/.test(after)) score -= 3;             // giá tiền thập phân
    if (noisyContext.test(before.slice(-45))) score -= 6;    // mã giảm giá / đơn hàng
    if (/(tháng|năm|ngày|giờ|month|year|date|hour|điện\s*thoại|phone)/i.test(before.slice(-25))) score -= 4;

    if (!best || score > best.score) best = { value: value, score: score };
  }

  return best && best.score >= 2 ? best.value : null;
}
