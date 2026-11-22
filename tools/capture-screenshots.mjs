/**
 * Chụp ảnh màn hình 1280×800 cho hồ sơ cửa hàng (Edge/Chrome) bằng trình duyệt headless.
 *
 *   npm run shots
 *
 * Cần server demo đang chạy (npm run demo). Ảnh ra:
 *   store/assets/screenshots/screenshot-1-single.png
 *   store/assets/screenshots/screenshot-2-boxes.png
 *   store/assets/screenshots/screenshot-3-editable.png
 *   store/assets/screenshots/screenshot-4-shadow.png
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "store", "assets", "screenshots");
const base = process.env.DEMO_URL || "http://localhost:5173";

const BROWSERS = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe"
];

const browser = BROWSERS.find((p) => existsSync(p));
if (!browser) {
  console.error("Không tìm thấy Edge/Chrome để chụp ảnh.");
  process.exit(1);
}

// Kiểm tra server demo có chạy không.
try {
  const res = await fetch(base + "/");
  if (!res.ok) throw new Error("HTTP " + res.status);
} catch (err) {
  console.error("Server demo chưa chạy. Chạy `npm run demo` trước rồi thử lại.");
  process.exit(1);
}

const shots = [
  { file: "screenshot-1-single.png", query: "mode=single&code=A1B2C3&clean=1" },
  { file: "screenshot-2-boxes.png", query: "mode=boxes&code=123456&clean=1" },
  { file: "screenshot-3-editable.png", query: "mode=editable&code=123456&clean=1" },
  { file: "screenshot-4-shadow.png", query: "mode=shadow&code=A1B2C3&clean=1" }
];

mkdirSync(outDir, { recursive: true });
const profile = path.join(os.tmpdir(), "otp-shots-profile");
rmSync(profile, { recursive: true, force: true });

for (const shot of shots) {
  const out = path.join(outDir, shot.file);
  const args = [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--no-first-run",
    "--disable-extensions",
    "--user-data-dir=" + profile,
    "--window-size=1280,800",
    "--virtual-time-budget=3000",
    "--screenshot=" + out,
    base + "/?" + shot.query
  ];
  const res = spawnSync(browser, args, { encoding: "utf8", timeout: 60000 });
  if (res.status !== 0 || !existsSync(out)) {
    console.error("Chụp lỗi: " + shot.file);
    console.error((res.stderr || res.stdout || "").slice(0, 800));
    process.exit(1);
  }
  console.log("wrote", path.relative(root, out));
}

rmSync(profile, { recursive: true, force: true });
console.log("\nXong. Kiểm tra lại ảnh trước khi nộp (không được lộ mã thật của bạn).");
