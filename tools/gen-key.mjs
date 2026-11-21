/**
 * Tạo cặp khoá RSA dùng cho trường "key" trong manifest.json.
 *
 * Vì sao cần: Chrome và Edge suy ra extension ID từ public key trong manifest.
 * Khi có "key" cố định, extension giữ nguyên ID trên máy dev, trên Chrome Web
 * Store và trên Edge Add-ons → chỉ cần MỘT OAuth client ID cho cả hai store.
 *
 * Chạy:  node tools/gen-key.mjs
 * Kết quả: keys/extension-key.pem, keys/public-key.txt, keys/extension-id.txt
 * Không chạy lại nếu đã publish (ID sẽ đổi).
 */
import { generateKeyPairSync, createHash } from "node:crypto";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const keyDir = path.join(root, "keys");
const privatePath = path.join(keyDir, "extension-key.pem");

if (existsSync(privatePath)) {
  console.error("Đã có keys/extension-key.pem — không tạo lại để giữ nguyên extension ID.");
  console.error("Muốn tạo mới: xoá thư mục keys/ rồi chạy lại (chỉ khi chưa publish).");
  process.exit(1);
}

const { publicKey, privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "der" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" }
});

const base64Key = publicKey.toString("base64");
const digest = createHash("sha256").update(publicKey).digest();
const extensionId = Array.from(digest.subarray(0, 16))
  .map((byte) => byte.toString(16).padStart(2, "0"))
  .join("")
  .split("")
  .map((hex) => String.fromCharCode(97 + parseInt(hex, 16)))
  .join("");

mkdirSync(keyDir, { recursive: true });
writeFileSync(privatePath, privateKey, "utf8");
writeFileSync(path.join(keyDir, "public-key.txt"), base64Key + "\n", "utf8");
writeFileSync(path.join(keyDir, "extension-id.txt"), extensionId + "\n", "utf8");

console.log("Extension ID :", extensionId);
console.log("Public key   : keys/public-key.txt");
console.log("Private key  : keys/extension-key.pem  (GIỮ KÍN, dùng để ký .crx)");
console.log("");
console.log('Dán chuỗi trong keys/public-key.txt vào trường "key" của manifest.json.');
console.log("Khai báo OAuth client (Chrome Extension) với Application ID =", extensionId);
