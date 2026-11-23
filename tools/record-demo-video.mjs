/**
 * Quay video walkthrough cho extension (không cần thao tác tay).
 *
 *   node tools/record-demo-video.mjs
 *
 * Kết quả:
 *   store/assets/demo/otp-autofill-demo.mp4   (video sản phẩm: popup + tự động điền mã)
 *
 * Cách hoạt động:
 *   - Tự bật server demo (tools/serve-demo.mjs) trên cổng 5174
 *   - Mở Edge/Chrome headless có nạp extension (--load-extension)
 *   - Điều khiển qua Chrome DevTools Protocol (WebSocket tích hợp của Node 22)
 *   - Chụp từng khung hình bằng Page.captureScreenshot -> ffmpeg ghép thành MP4
 *
 * Yêu cầu: ffmpeg trong PATH (winget install --id Gyan.FFmpeg -e)
 *
 * LƯU Ý: video này là video SẢN PHẨM (dùng cho trang chủ / cửa hàng).
 * Video nộp cho Google OAuth verification phải có màn hình consent Google THẬT,
 * nên vẫn phải tự quay bằng tay (xem store/demo-video-script.md).
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync, copyFileSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const extDir = path.join(root, "extension");
const demoDir = path.join(root, "store", "demo");
const outDir = path.join(root, "store", "assets", "demo");
const tmpDir = path.join(os.tmpdir(), "otp-video-frames");
const PORT = 5174;
const CDP_PORT = 9334;
const EXT_ID = "odkafeindiambcbpjgjclphcaipfdoen"; // suy ra từ `key` trong manifest.json
const FPS = 12;

const BROWSERS = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe"
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------- CDP client -------------------------------- */
class CDP {
  constructor(url) {
    this.url = url;
    this.id = 0;
    this.pending = new Map();
    this.listeners = new Map();
  }
  async connect() {
    this.ws = new WebSocket(this.url);
    await new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.method + ": " + JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        for (const fn of this.listeners.get(msg.method) || []) fn(msg.params, msg.sessionId);
      }
    };
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(payload));
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error("timeout: " + method));
        }
      }, 30000);
    });
  }
  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

/* --------------------------------- helpers --------------------------------- */
let frameIndex = 0;

async function capture(cdp, sessionId) {
  const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 82 }, sessionId);
  const name = String(frameIndex++).padStart(6, "0") + ".jpg";
  writeFileSync(path.join(tmpDir, name), Buffer.from(data, "base64"));
}

/** Quay một cảnh: `act(frame, total)` chạy trước mỗi khung hình. */
async function scene(cdp, sessionId, seconds, act) {
  const total = Math.round(seconds * FPS);
  const start = Date.now();
  for (let i = 0; i < total; i++) {
    if (act) await act(i, total);
    await capture(cdp, sessionId);
    const target = start + (i + 1) * (1000 / FPS);
    await sleep(Math.max(0, target - Date.now()));
  }
}

async function newTarget(cdp, url) {
  const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
  await cdp.send("Page.enable", {}, sessionId);
  await cdp.send("Runtime.enable", {}, sessionId);
  const loaded = new Promise((resolve) => {
    const fn = (_p, sid) => { if (sid === sessionId) resolve(); };
    cdp.on("Page.loadEventFired", fn);
  });
  await cdp.send("Page.navigate", { url }, sessionId);
  await Promise.race([loaded, sleep(8000)]);
  await sleep(600);
  return { targetId, sessionId };
}

async function evaluate(cdp, sessionId, expression) {
  const res = await cdp.send(
    "Runtime.evaluate",
    { expression, returnByValue: true, awaitPromise: true },
    sessionId
  );
  return res && res.result ? res.result.value : undefined;
}

async function viewport(cdp, sessionId, width, height) {
  await cdp.send(
    "Emulation.setDeviceMetricsOverride",
    { width, height, deviceScaleFactor: 1, mobile: false },
    sessionId
  );
}

/* ---------------------------------- main ----------------------------------- */
function ffmpegPath() {
  const found = spawnSync("where", ["ffmpeg"], { encoding: "utf8", shell: true });
  if (found.status === 0) {
    const first = (found.stdout || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean)[0];
    if (first && existsSync(first)) return first;
  }
  // winget cài vào thư mục Links, thường chưa có trong PATH của shell đang chạy
  const links = path.join(os.homedir(), "AppData", "Local", "Microsoft", "WinGet", "Links", "ffmpeg.exe");
  if (existsSync(links)) return links;
  return null;
}

const ffmpeg = ffmpegPath();
if (!ffmpeg) {
  console.error("Thiếu ffmpeg. Cài bằng: winget install --id Gyan.FFmpeg -e");
  process.exit(1);
}
console.log("ffmpeg: " + ffmpeg);

const browser = BROWSERS.find((p) => existsSync(p));
if (!browser) {
  console.error("Không tìm thấy Edge/Chrome.");
  process.exit(1);
}

// logo cho thẻ tiêu đề
const demoLogo = path.join(demoDir, "logo.png");
if (!existsSync(demoLogo)) {
  copyFileSync(path.join(root, "store", "assets", "logo-300x300.png"), demoLogo);
}

rmSync(tmpDir, { recursive: true, force: true });
mkdirSync(tmpDir, { recursive: true });
mkdirSync(outDir, { recursive: true });

const server = spawn(process.execPath, [path.join(root, "tools", "serve-demo.mjs")], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: "ignore"
});
await sleep(1200);

const profile = path.join(os.tmpdir(), "otp-video-profile");
rmSync(profile, { recursive: true, force: true });

const browserProc = spawn(
  browser,
  [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-features=Translate,MediaRouter",
    "--user-data-dir=" + profile,
    "--load-extension=" + extDir,
    "--remote-debugging-port=" + CDP_PORT,
    "--window-size=1280,800",
    "about:blank"
  ],
  { stdio: "ignore" }
);

let cdp;
let exitCode = 0;
try {
  // đợi DevTools endpoint sẵn sàng
  let version = null;
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch("http://127.0.0.1:" + CDP_PORT + "/json/version");
      version = await res.json();
      break;
    } catch {
      await sleep(500);
    }
  }
  if (!version) throw new Error("Không kết nối được DevTools port " + CDP_PORT);

  cdp = new CDP(version.webSocketDebuggerUrl);
  await cdp.connect();

  /* ------------------------------ CẢNH 1: thẻ tiêu đề ------------------------------ */
  const title = await newTarget(cdp, "http://localhost:" + PORT + "/video-title.html");
  await viewport(cdp, title.sessionId, 1280, 800);
  await scene(cdp, title.sessionId, 3.2);
  console.log("cảnh 1 (thẻ tiêu đề) xong");

  /* ----------------------- CẢNH 2: popup - chưa đăng nhập ------------------------ */
  const popup = await newTarget(cdp, "chrome-extension://" + EXT_ID + "/popup.html");
  await viewport(cdp, popup.sessionId, 1280, 800);
  // trang popup rộng 300px: phóng to + căn giữa cho dễ đọc
  await evaluate(
    cdp,
    popup.sessionId,
    `document.documentElement.style.background='#e8edf5';
     document.documentElement.style.height='100%';
     document.documentElement.style.display='flex';
     document.documentElement.style.alignItems='center';
     document.documentElement.style.justifyContent='center';
     const st=document.createElement('style');
     st.textContent='body{margin:0;zoom:2.05;box-shadow:0 22px 70px rgba(15,23,42,.28);border-radius:10px;overflow:hidden}';
     document.head.appendChild(st); true`
  );
  await scene(cdp, popup.sessionId, 3.4);
  console.log("cảnh 2 (popup chưa đăng nhập) xong");

  /* ----------------------- CẢNH 3: popup - đã điền mã ---------------------------- */
  await evaluate(
    cdp,
    popup.sessionId,
    `(() => {
       document.getElementById('account').textContent='p***85@gmail.com';
       document.getElementById('signOutBtn').hidden=false;
       const si=document.getElementById('signInBtn'); if(si){si.hidden=true;si.style.display='none';}
       const f=document.getElementById('fetchBtn'); f.hidden=false; f.textContent='Lấy & điền mã OTP';
       const c=document.getElementById('code'); c.hidden=false; c.textContent='123456';
       const s=document.getElementById('status'); s.textContent='Đã điền mã 123456 và sao chép.'; s.className='ok';
       return true;
     })()`
  );
  await scene(cdp, popup.sessionId, 3.2);
  console.log("cảnh 3 (popup đã điền mã) xong");

  /* --------------------- CẢNH 4: tự động điền mã vào trang ----------------------- */
  const page = await newTarget(cdp, "http://localhost:" + PORT + "/otp-field.html");
  await viewport(cdp, page.sessionId, 1280, 800);
  // phóng to thẻ để dễ đọc khi xem video (1.5x vừa đủ, không bị cắt khung)
  await evaluate(cdp, page.sessionId, `document.body.style.zoom='1.35'; document.getElementById('otp').focus(); true`);
  await scene(cdp, page.sessionId, 3.2);

  const code = "123456";
  let typed = 0;
  await scene(cdp, page.sessionId, 2.6, async (i) => {
    if (i > 8 && typed < code.length) {
      await cdp.send("Input.insertText", { text: code[typed++] }, page.sessionId);
    }
  });
  // bấm nút "Xác nhận"
  await evaluate(
    cdp,
    page.sessionId,
    `document.querySelector('button').click(); true`
  );
  await scene(cdp, page.sessionId, 2.6);
  console.log("cảnh 4 (tự điền mã) xong");

  /* ------------------------- CẢNH 5: thẻ kết thúc ------------------------------ */
  const end = await newTarget(cdp, "http://localhost:" + PORT + "/video-end.html");
  await viewport(cdp, end.sessionId, 1280, 800);
  await scene(cdp, end.sessionId, 3.2);
  console.log("cảnh 5 (thẻ kết thúc) xong");
} catch (err) {
  console.error("LỖI:", err.message);
  exitCode = 1;
} finally {
  if (cdp) cdp.close();
  try { browserProc.kill(); } catch {}
  try { server.kill(); } catch {}
  await sleep(1200);
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 6, retryDelay: 400 });
  } catch {
    // trình duyệt có thể còn giữ file lock (CrashpadMetrics) - không ảnh hưởng kết quả
  }
}

if (exitCode === 0) {
  const out = path.join(outDir, "otp-autofill-demo.mp4");
  const res = spawnSync(
    ffmpeg,
    [
      "-y", "-framerate", String(FPS), "-i", path.join(tmpDir, "%06d.jpg"),
      "-c:v", "libx264", "-preset", "medium", "-crf", "22", "-pix_fmt", "yuv420p",
      "-movflags", "+faststart", out
    ],
    { encoding: "utf8" }
  );
  if (res.status !== 0) {
    console.error("ffmpeg lỗi:\n" + (res.stderr || "").slice(-1500));
    process.exit(1);
  }
  const size = existsSync(out) ? statSync(out).size : 0;
  console.log("\nĐã tạo: " + path.relative(root, out) + " (" + (size / 1024).toFixed(0) + " KB)");
}
