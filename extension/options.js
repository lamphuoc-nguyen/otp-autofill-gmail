const DEFAULT_SETTINGS = { lookbackMinutes: 5, inboxOnly: false, extraQuery: "" };

const lookbackEl = document.getElementById("lookback");
const inboxOnlyEl = document.getElementById("inboxOnly");
const extraQueryEl = document.getElementById("extraQuery");
const saveBtn = document.getElementById("saveBtn");
const testBtn = document.getElementById("testBtn");
const saveStatus = document.getElementById("saveStatus");
const testResult = document.getElementById("testResult");
const accountEmail = document.getElementById("accountEmail");
const accountNote = document.getElementById("accountNote");
const signOutBtn = document.getElementById("signOutBtn");

function send(msg) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(msg, (res) => {
      const err = chrome.runtime.lastError;
      if (err) reject(new Error(err.message));
      else resolve(res);
    });
  });
}

function flash(message, isError) {
  saveStatus.textContent = message;
  saveStatus.className = isError ? "error" : "";
  if (!isError) setTimeout(() => { saveStatus.textContent = ""; }, 2500);
}

async function loadSettings() {
  const stored = await chrome.storage.local.get("settings");
  const s = Object.assign({}, DEFAULT_SETTINGS, (stored && stored.settings) || {});
  lookbackEl.value = String(s.lookbackMinutes);
  inboxOnlyEl.checked = !!s.inboxOnly;
  extraQueryEl.value = s.extraQuery || "";
}

function readForm() {
  const minutes = Math.min(Math.max(parseInt(lookbackEl.value, 10) || 5, 1), 60);
  lookbackEl.value = String(minutes);
  return {
    lookbackMinutes: minutes,
    inboxOnly: !!inboxOnlyEl.checked,
    extraQuery: extraQueryEl.value.trim()
  };
}

async function save() {
  saveBtn.disabled = true;
  try {
    await chrome.storage.local.set({ settings: readForm() });
    flash("Đã lưu.");
  } catch (err) {
    flash("Không lưu được: " + err.message, true);
  } finally {
    saveBtn.disabled = false;
  }
}

async function testFetch() {
  testBtn.disabled = true;
  testResult.className = "";
  testResult.textContent = "Đang gọi Gmail API...";
  try {
    await chrome.storage.local.set({ settings: readForm() });
    const data = await send({ type: "otp:fetch" });
    if (!data || data.ok === false) {
      const err = (data && data.error) || {};
      if (err.code === "auth-required") {
        testResult.textContent = "Chưa đăng nhập — mở popup extension để đăng nhập Google.";
      } else {
        testResult.textContent = "Lỗi: " + (err.message || "không rõ");
      }
      testResult.className = "error";
      return;
    }
    if (data.code) {
      testResult.textContent =
        "Thấy mã " + data.code + " trong thư của " + (data.sender || "?") +
        " (cách đây " + data.ageSeconds + "s).";
      testResult.className = "ok";
    } else {
      testResult.textContent =
        "Kết nối OK, nhưng không có mã trong " + data.lookbackMinutes + " phút qua" +
        (data.scannedMessages ? " (đã quét " + data.scannedMessages + " thư)." : ".");
    }
  } catch (err) {
    testResult.textContent = "Lỗi: " + err.message;
    testResult.className = "error";
  } finally {
    testBtn.disabled = false;
  }
}

async function refreshAccount() {
  const st = await send({ type: "auth:status" }).catch(() => null);
  if (st && st.authorized) {
    accountEmail.textContent = st.email || "Đã kết nối Gmail";
    accountNote.textContent = "Đang dùng quyền đọc Gmail của tài khoản này.";
    signOutBtn.hidden = false;
  } else {
    accountEmail.textContent = "Chưa đăng nhập";
    accountNote.textContent = "Bấm vào icon extension để đăng nhập.";
    signOutBtn.hidden = true;
  }
}

saveBtn.addEventListener("click", save);
testBtn.addEventListener("click", testFetch);
signOutBtn.addEventListener("click", async () => {
  await send({ type: "auth:signout" }).catch(() => null);
  await refreshAccount();
  testResult.textContent = "Đã đăng xuất.";
  testResult.className = "";
});

loadSettings();
refreshAccount();
