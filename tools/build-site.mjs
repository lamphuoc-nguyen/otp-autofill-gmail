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
  ["home.html", "home.html"],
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

const logo = path.join(root, "store", "assets", "logo-300x300.png");
if (fs.existsSync(logo)) {
  fs.copyFileSync(logo, path.join(outDir, "logo.png"));
  console.log("site/logo.png <- store/assets/logo-300x300.png");
} else {
  console.warn("Bỏ qua logo (không thấy store/assets/logo-300x300.png)");
}
