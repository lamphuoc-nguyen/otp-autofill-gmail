/**
 * Sinh ảnh dùng cho hồ sơ cửa hàng (Edge Add-ons / Chrome Web Store).
 *
 *   store/assets/logo-300x300.png   ← logo store của Edge (bắt buộc 300×300)
 *   store/assets/logo-120x120.png   ← logo cho trang Branding của Google (khuyến nghị 120×120)
 *   store/assets/promo-440x280.png  ← small promo tile (Chrome + Edge)
 *   store/assets/icon-128x128.png   ← icon cửa hàng Chrome (trong zip đã có, copy ra cho tiện)
 *
 * Chạy: node tools/gen-store-assets.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderIcon, renderPromo } from "./lib/render.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "store", "assets");

mkdirSync(outDir, { recursive: true });

const files = [
  ["logo-300x300.png", renderIcon(300)],
  ["logo-120x120.png", renderIcon(120)],
  ["promo-440x280.png", renderPromo(440, 280)],
  ["icon-128x128.png", renderIcon(128)]
];

for (const [name, data] of files) {
  const file = path.join(outDir, name);
  writeFileSync(file, data);
  console.log("wrote", path.relative(root, file));
}
