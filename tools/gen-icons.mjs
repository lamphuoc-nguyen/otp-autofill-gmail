/**
 * Sinh icon PNG cho extension (16/32/48/128) không cần thư viện ngoài.
 * Dùng bộ vẽ dùng chung trong tools/lib/render.mjs.
 *
 * Chạy: node tools/gen-icons.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderIcon } from "./lib/render.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "extension", "icons");

mkdirSync(outDir, { recursive: true });
for (const size of [16, 32, 48, 128]) {
  const file = path.join(outDir, `icon${size}.png`);
  writeFileSync(file, renderIcon(size));
  console.log("wrote", path.relative(root, file));
}
