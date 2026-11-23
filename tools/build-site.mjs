/**
 * Chép nội dung trang tĩnh sang site/ để deploy Vercel.
 *
 * Nguồn duy nhất: store/privacy-policy.html   → site/index.html   (privacy policy)
 *                  store/home.html             → site/home.html    (landing page / homepage
 *                                                               cho Google OAuth brand verification)
 *                  store/assets/logo-300x300.png → site/logo.png
 *
 * Chạy: node tools/build-site.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "site");

const copies = [
  ["privacy-policy.html", "index.html"],
];

for (const [srcName, outName] of copies) {
  const src = path.join(root, "store", srcName);
  if (!fs.existsSync(src)) {
    console.error("Không thấy " + src);
    process.exit(1);
  }
  fs.copyFileSync(src, path.join(outDir, outName));
  console.log("site/" + outName + " <- store/" + srcName);
}

// Landing page -> site/home/index.html  =>  https://otp-autofill-privacy.vercel.app/home/
// (Dùng thư mục thay vì file .html để URL /home/ luôn trả 200, không bị redirect)
const homeSrc = path.join(root, "store", "home.html");
if (!fs.existsSync(homeSrc)) {
  console.error("Không thấy " + homeSrc);
  process.exit(1);
}
fs.mkdirSync(path.join(outDir, "home"), { recursive: true });
fs.copyFileSync(homeSrc, path.join(outDir, "home", "index.html"));
console.log("site/home/index.html <- store/home.html");

const logo = path.join(root, "store", "assets", "logo-300x300.png");
if (fs.existsSync(logo)) {
  fs.copyFileSync(logo, path.join(outDir, "logo.png"));
  console.log("site/logo.png <- store/assets/logo-300x300.png");
} else {
  console.warn("Bỏ qua logo (không thấy store/assets/logo-300x300.png)");
}

const logo120 = path.join(root, "store", "assets", "logo-120x120.png");
if (fs.existsSync(logo120)) {
  fs.copyFileSync(logo120, path.join(outDir, "logo-120.png"));
  console.log("site/logo-120.png <- store/assets/logo-120x120.png");
}

// Video demo (tạo bằng: npm run video)
const video = path.join(root, "store", "assets", "demo", "otp-autofill-demo.mp4");
if (fs.existsSync(video)) {
  fs.copyFileSync(video, path.join(outDir, "demo.mp4"));
  console.log("site/demo.mp4 <- store/assets/demo/otp-autofill-demo.mp4");
} else {
  console.warn("Bỏ qua video demo (chạy `npm run video` để tạo)");
}
