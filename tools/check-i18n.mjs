/**
 * Kiểm tra manifest + các tệp _locales trước khi đóng gói.
 *
 *   node tools/check-i18n.mjs
 *
 * Bắt lỗi thường gặp:
 *   - manifest trỏ tới __MSG_xxx__ mà locale nào thiếu key đó
 *   - messages.json sai định dạng (phải là { key: { message: "..." } })
 *   - thiếu default_locale
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const extDir = path.join(root, "extension");
const manifest = JSON.parse(fs.readFileSync(path.join(extDir, "manifest.json"), "utf8"));

const errors = [];
const refs = new Set();
for (const value of [manifest.name, manifest.description]) {
  const m = /^__MSG_(.+)__$/.exec(String(value || ""));
  if (m) refs.add(m[1]);
}

if (refs.size === 0) {
  console.log("Manifest khong dung __MSG__ — can goc tieng, bo qua.");
  process.exit(0);
}

if (!manifest.default_locale) {
  errors.push("manifest thieu 'default_locale'");
}

const localesDir = path.join(extDir, "_locales");
const locales = fs.existsSync(localesDir)
  ? fs.readdirSync(localesDir).filter((d) => fs.statSync(path.join(localesDir, d)).isDirectory())
  : [];

if (locales.length === 0) errors.push("Khong co thu muc _locales/ nao");

for (const locale of locales) {
  const file = path.join(localesDir, locale, "messages.json");
  if (!fs.existsSync(file)) {
    errors.push("_locales/" + locale + "/messages.json khong ton tai");
    continue;
  }
  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    errors.push("_locales/" + locale + "/messages.json sai JSON: " + e.message);
    continue;
  }
  for (const key of refs) {
    if (!data[key] || typeof data[key].message !== "string" || !data[key].message) {
      errors.push("_locales/" + locale + "/messages.json thieu key '" + key + "'");
    }
  }
  console.log("_locales/" + locale + ": " + Object.keys(data).join(", "));
}

if (manifest.default_locale && !locales.includes(manifest.default_locale)) {
  errors.push("default_locale '" + manifest.default_locale + "' khong co trong _locales/");
}

if (errors.length) {
  console.error("\nLOI:");
  for (const e of errors) console.error(" - " + e);
  process.exit(1);
}
console.log("\nOK: " + locales.length + " locale(s), " + refs.size + " key duoc tham chieu.");
