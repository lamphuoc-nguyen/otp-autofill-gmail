/**
 * Bỏ trường `key` khỏi manifest đã stage.
 *
 * Microsoft Edge Add-ons từ chối package có trường `key`:
 *   "The manifest shouldn't contain the key field."
 *
 * Hệ quả: Edge sẽ tự sinh extension ID (ngẫu nhiên) → redirect URI của OAuth đổi theo:
 *   https://<edge-extension-id>.chromiumapp.org/
 * (Chrome thì giữ `key` nên ID cố định: odkafeindiambcbpjgjclphcaipfdoen)
 *
 * Chạy: node tools/strip-key.mjs <đường dẫn manifest.json>
 */
import fs from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("Thiếu đường dẫn manifest.json");
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(file, "utf8"));
if (!("key" in manifest)) {
  console.log("manifest khong co truong 'key' — giu nguyen.");
  process.exit(0);
}

delete manifest.key;
fs.writeFileSync(file, JSON.stringify(manifest, null, 2) + "\n", "utf8");
console.log("Da bo truong 'key' khoi " + file);
