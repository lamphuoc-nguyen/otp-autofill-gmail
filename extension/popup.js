/* ============================== Phần chạy trong popup ============================== */
const statusEl = document.getElementById("status");
const btnEl = document.getElementById("fetchBtn");
const signInBtn = document.getElementById("signInBtn");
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
  // Nút "Đăng nhập bằng Google" theo chuẩn Google Sign-in branding guidelines.
  if (signInBtn) {
    signInBtn.hidden = false;
    signInBtn.disabled = false;
  }
  btnEl.hidden = true;
}

function setSignedIn(email) {
  authorized = true;
  accountEl.textContent = email || "Đã kết nối Gmail";
  signOutBtn.hidden = false;
  if (signInBtn) signInBtn.hidden = true;
  btnEl.hidden = false;
  btnEl.textContent = "Lấy & điền mã OTP";
}

/* ------------------------------- đăng nhập ------------------------------- */
async function signIn() {
  btnEl.disabled = true;
  if (signInBtn) signInBtn.disabled = true;
  setStatus("Đang mở trang đăng nhập Google...");
  try {
    await OtpAuth.getToken(true);
  } catch (err) {
    const msg = String((err && err.message) || err);
    if (/chưa được cấu hình|invalid_client|client id|bad client/i.test(msg)) {
      setStatus(
        "OAuth client chưa đúng: kiểm tra clientId/clientSecret trong extension/config.js và redirect URI trong Google Cloud Console (xem README).",
        "error"
      );
    } else if (/huỷ|cancel/i.test(msg)) {
      setStatus("Bạn đã huỷ đăng nhập. Bấm lại để thử.", "error");
    } else {
      setStatus("Không đăng nhập được: " + msg, "error");
    }
    btnEl.disabled = false;
    if (signInBtn) signInBtn.disabled = false;
    return;
  }
  const st = await send({ type: "auth:status" }).catch(() => null);
  setSignedIn(st && st.email);
  btnEl.disabled = false;
  if (signInBtn) signInBtn.disabled = false;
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
});

if (signInBtn) {
  signInBtn.addEventListener("click", signIn);
}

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
  if (!OtpAuth.isConfigured()) {
    setSignedOut();
    setStatus(
      "Chưa cấu hình OAuth client. Mở extension/config.js, điền clientId + clientSecret (xem README, Phần 1), rồi reload extension.",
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
