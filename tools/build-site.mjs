/**
 * Chép chính sách quyền riêng tư sang site tĩnh để deploy Vercel.
 *
 * Nguồn duy nhất: store/privacy-policy.html
 * Đích:          site/index.html
 *
 * Chạy: node tools/build-site.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "store", "privacy-policy.html");
const outDir = path.join(root, "site");

if (!fs.existsSync(src)) {
  console.error("Không thấy " + src);
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
fs.copyFileSync(src, path.join(outDir, "index.html"));
console.log("site/index.html <- store/privacy-policy.html");
