/* ===== Hàm này được chèn vào TRANG WEB (không được tham chiếu biến ngoài) ===== */
function fillOtpOnPage(code, allowActiveFallback) {
  const text = String(code == null ? "" : code);
  if (!text) return { filled: false };

  const active = document.activeElement;

  const isVisible = (el) => {
    if (!el || !el.isConnected) return false;
    const cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
    return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  };

  const NON_TEXT = ["hidden", "submit", "button", "checkbox", "radio", "file", "image", "reset", "range", "color"];
  const isTextInput = (el) =>
    !!el && el.tagName === "INPUT" && NON_TEXT.indexOf(String(el.type || "text").toLowerCase()) === -1;
  const isBlockedType = (el) => {
    const t = String(el.type || "text").toLowerCase();
    return t === "email" || t === "password";
  };

  const setValue = (el, value) => {
    const desc = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value");
    if (desc && desc.set) desc.set.call(el, value);
    else el.value = value;
    let evt;
    try {
      evt = new InputEvent("input", { bubbles: true, data: value, inputType: "insertText" });
    } catch (e) {
      evt = new Event("input", { bubbles: true });
    }
    el.dispatchEvent(evt);
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };

  const fillSingle = (el, mode) => {
    if (!isTextInput(el) || !isVisible(el) || isBlockedType(el)) return { filled: false };
    if (el.maxLength === 1 && text.length !== 1) return { filled: false };
    try {
      el.focus();
      if (el.scrollIntoView) el.scrollIntoView({ block: "center", behavior: "auto" });
      setValue(el, text);
      return { filled: true, mode: mode };
    } catch (e) {
      return { filled: false };
    }
  };

  const OTP_HINT = /(otp|one[-_\s]?time[-_\s]?code|verification|verify|passcode|totp|2fa|xác\s*thực|mã\s*xác|xác\s*mã)/i;
  const BLOCK_HINT = /(cvv|cvc|csc|zip|postal|billing|promo|coupon|voucher|giảm\s*giá)/i;
  const CODE_HINT = /(code|mã)/i;

  const looksLikeOtp = (el, strict) => {
    if (!isTextInput(el) || !isVisible(el) || isBlockedType(el)) return false;
    const ac = String(el.getAttribute("autocomplete") || "").toLowerCase();
    if (ac === "one-time-code") return true;
    if (ac && /^(cc-|email|tel)/.test(ac)) return false;
    const hay = [
      el.name, el.id, el.placeholder,
      el.getAttribute("aria-label"), el.className,
      el.getAttribute("inputmode")
    ].filter(Boolean).join(" ");
    if (BLOCK_HINT.test(hay)) return false;
    if (OTP_HINT.test(hay)) return true;
    if (strict) return false;
    const ml = el.maxLength;
    const im = String(el.getAttribute("inputmode") || "").toLowerCase();
    const numeric = im === "numeric" || im === "decimal";
    if (CODE_HINT.test(hay) && (numeric || (ml >= 4 && ml <= 8))) return true;
    if (numeric && ml >= 4 && ml <= 8) return true;
    return false;
  };

  /* 1) Nhiều ô nhập 1 ký tự */
  const singles = Array.from(document.querySelectorAll("input")).filter(
    (el) => isTextInput(el) && isVisible(el) && el.maxLength === 1
  );
  if (singles.length > 0) {
    const groups = [];
    singles.forEach((el) => {
      const last = groups[groups.length - 1];
      if (last && last.parent === el.parentElement) last.items.push(el);
      else groups.push({ parent: el.parentElement, items: [el] });
    });
    let group = groups.find((g) => g.items.indexOf(active) !== -1);
    if (!group) group = groups.length === 1 ? groups[0] : groups.find((g) => g.items.length >= text.length);
    if (group) {
      let start = group.items.indexOf(active);
      if (start < 0 || start + text.length > group.items.length) start = 0;
      if (start + text.length <= group.items.length) {
        for (let i = 0; i < text.length; i++) {
          const box = group.items[start + i];
          try { box.focus(); } catch (e) {}
          setValue(box, text[i]);
        }
        const next = group.items[start + text.length];
        if (next) { try { next.focus(); } catch (e) {} }
        return { filled: true, mode: "boxes" };
      }
    }
  }

  /* 2) Ô đang focus có dấu hiệu OTP */
  if (isTextInput(active) && isVisible(active) && looksLikeOtp(active, false)) {
    const r = fillSingle(active, "active-otp");
    if (r.filled) return r;
  }

  /* 3) Ứng viên chắc chắn: autocomplete=one-time-code, tên ô chứa otp/verification... */
  const strong = Array.from(document.querySelectorAll("input")).filter((el) => looksLikeOtp(el, true));
  if (strong.length > 0) {
    const target = strong.indexOf(active) !== -1 ? active : strong[0];
    const r = fillSingle(target, "otp-field");
    if (r.filled) return r;
  }

  /* 4) Lượt bổ sung: ô người dùng vừa bấm, rồi tới ứng viên yếu */
  if (allowActiveFallback) {
    if (isTextInput(active) && isVisible(active) && !isBlockedType(active)) {
      const r = fillSingle(active, "clicked-input");
      if (r.filled) return r;
    }
    const weak = Array.from(document.querySelectorAll("input")).filter((el) => looksLikeOtp(el, false));
    if (weak.length > 0) {
      const r = fillSingle(weak[0], "otp-weak");
      if (r.filled) return r;
    }
  }

  return { filled: false };
}

/* ============================== Phần chạy trong popup ============================== */
const statusEl = document.getElementById("status");
const btnEl = document.getElementById("fetchBtn");
const accountEl = document.getElementById("account");
const signOutBtn = document.getElementById("signOutBtn");
const codeEl = document.getElementById("code");
const optionsLink = document.getElementById("optionsLink");

let authorized = false;
let running = false;

function setStatus(msg, kind) {
  statusEl.textContent = msg;
  statusEl.className = kind || "";
}

function send(msg) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(msg, (res) => {
      const err = chrome.runtime.lastError;
      if (err) reject(new Error(err.message));
      else resolve(res);
    });
  });
}

function showCode(code) {
  codeEl.textContent = code;
  codeEl.hidden = false;
}

function setSignedOut() {
  authorized = false;
  accountEl.textContent = "Chưa đăng nhập";
  signOutBtn.hidden = true;
  btnEl.textContent = "Đăng nhập bằng Google";
}

function setSignedIn(email) {
  authorized = true;
  accountEl.textContent = email || "Đã kết nối Gmail";
  signOutBtn.hidden = false;
  btnEl.textContent = "Lấy & điền mã OTP";
}

/* ------------------------------- đăng nhập ------------------------------- */
async function signIn() {
  btnEl.disabled = true;
  setStatus("Đang mở trang đăng nhập Google...");
  try {
    await OtpAuth.getToken(true);
  } catch (err) {
    const msg = String((err && err.message) || err);
    if (/client id|invalid_client|bad client/i.test(msg)) {
      setStatus(
        "Chưa cấu hình OAuth client ID trong manifest.json — xem hướng dẫn trong README.",
        "error"
      );
    } else {
      setStatus("Không đăng nhập được: " + msg, "error");
    }
    btnEl.disabled = false;
    return;
  }
  const st = await send({ type: "auth:status" }).catch(() => null);
  setSignedIn(st && st.email);
  btnEl.disabled = false;
  runAutofill();
}

async function signOut() {
  await send({ type: "auth:signout" }).catch(() => null);
  setSignedOut();
  codeEl.hidden = true;
  setStatus("Đã đăng xuất. Bấm để đăng nhập lại bằng tài khoản khác.");
}

/* ------------------------------- điền mã -------------------------------- */
async function tryFillIntoTab(tabId, code) {
  let ran = false;
  let lastError = null;

  const runOnce = async (allFrames, allowFallback) => {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tabId, allFrames: allFrames },
      func: fillOtpOnPage,
      args: [code, allowFallback]
    });
    ran = true;
    const list = (results || []).map((r) => r && r.result);
    return list.find((r) => r && r.filled) || null;
  };

  for (const allowFallback of [false, true]) {
    try {
      const hit = await runOnce(true, allowFallback);
      if (hit) return { filled: true, mode: hit.mode };
    } catch (e) {
      lastError = e;
    }
  }

  if (!ran) {
    for (const allowFallback of [false, true]) {
      try {
        const hit = await runOnce(false, allowFallback);
        if (hit) return { filled: true, mode: hit.mode };
      } catch (e) {
        lastError = e;
      }
    }
  }

  return { filled: false, error: lastError ? lastError.message : null };
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (e2) {
      return false;
    }
  }
}

const ERROR_TEXT = {
  "auth-required": "Phiên đăng nhập đã hết hạn — bấm đăng nhập lại.",
  "api-disabled": "Gmail API chưa bật cho OAuth client. Bật tại Google Cloud Console → APIs & Services → Library → Gmail API.",
  "scope-denied": "Tài khoản chưa cấp quyền đọc Gmail. Bấm đăng xuất rồi đăng nhập lại và chọn Cho phép.",
  "rate-limited": "Gmail API đang giới hạn tần suất — chờ vài giây rồi thử lại.",
  network: "Không kết nối được Gmail API — kiểm tra mạng rồi thử lại."
};

async function runAutofill() {
  if (running || !authorized) return;
  running = true;
  btnEl.disabled = true;
  setStatus("Đang tìm mã OTP trong Gmail...");

  try {
    const data = await send({ type: "otp:fetch" });

    if (!data || data.ok === false) {
      const err = (data && data.error) || { code: "unknown", message: "Không rõ lỗi" };
      if (err.code === "auth-required") setSignedOut();
      setStatus(ERROR_TEXT[err.code] || "Lỗi: " + err.message, "error");
      return;
    }

    if (data.email) setSignedIn(data.email);

    if (!data.code) {
      setStatus(
        "Không có mã OTP mới trong " + data.lookbackMinutes + " phút qua" +
          (data.scannedMessages ? " (đã quét " + data.scannedMessages + " thư)." : ".") +
          " Tăng thời gian tìm trong Cài đặt nếu cần.",
        "error"
      );
      return;
    }

    showCode(data.code);

    let fillResult = { filled: false, error: null };
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const tab = tabs && tabs[0];
      if (tab && typeof tab.id === "number") {
        fillResult = await tryFillIntoTab(tab.id, data.code);
      } else {
        fillResult = { filled: false, error: "no-active-tab" };
      }
    } catch (err) {
      fillResult = { filled: false, error: err.message };
    }

    const copied = await copyToClipboard(data.code);
    const age = typeof data.ageSeconds === "number" ? " (cách đây " + data.ageSeconds + "s)" : "";

    if (fillResult.filled) {
      setStatus("Đã điền mã" + age + (copied ? " và đã copy." : "."), "ok");
      setTimeout(() => { try { window.close(); } catch (e) {} }, 900);
    } else if (fillResult.error) {
      setStatus(
        (copied ? "Đã copy mã. " : "") +
          "Trang này không cho extension điền (trang hệ thống Chrome/Edge, PDF, store) — bấm Ctrl+V để dán.",
        "error"
      );
    } else if (copied) {
      setStatus("Đã copy mã — bấm Ctrl+V vào ô nhập mã.", "ok");
    } else {
      setStatus("Đã lấy mã — copy thủ công vào ô nhập.", "ok");
    }
  } catch (err) {
    setStatus("Lỗi: " + ((err && err.message) || err), "error");
  } finally {
    running = false;
    btnEl.disabled = false;
  }
}

/* ------------------------------- sự kiện -------------------------------- */
btnEl.addEventListener("click", () => {
  if (authorized) runAutofill();
  else signIn();
});

signOutBtn.addEventListener("click", signOut);

codeEl.addEventListener("click", async () => {
  if (!codeEl.textContent) return;
  const ok = await copyToClipboard(codeEl.textContent);
  setStatus(ok ? "Đã copy mã." : "Không copy được — chọn mã và Ctrl+C.", ok ? "ok" : "error");
});

optionsLink.addEventListener("click", (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

async function init() {
  const manifest = chrome.runtime.getManifest();
  const clientId = (manifest.oauth2 && manifest.oauth2.client_id) || "";
  if (!clientId || clientId.indexOf("REPLACE_WITH_YOUR_CLIENT_ID") === 0) {
    setSignedOut();
    setStatus(
      "Chưa cấu hình OAuth client ID. Mở manifest.json, thay oauth2.client_id bằng client ID của bạn (xem README, Phần 1), rồi reload extension.",
      "error"
    );
    return;
  }

  const st = await send({ type: "auth:status" }).catch(() => null);
  if (st && st.authorized) {
    setSignedIn(st.email);
    runAutofill();
  } else {
    setSignedOut();
    setStatus("Đăng nhập Google để extension đọc mã OTP trong hộp thư của chính bạn.");
  }
}

init();
