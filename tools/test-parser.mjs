/**
 * Test hồi quy cho bộ tách mã OTP trong background.js.
 * Chạy: node tools/test-parser.mjs
 *
 * background.js là service worker (dùng importScripts + chrome API) nên được nạp
 * vào một sandbox vm với API giả lập tối thiểu.
 */
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = fs.readFileSync(path.join(root, "extension", "background.js"), "utf8");

const noop = () => {};
const context = {
  console,
  importScripts: noop,
  TextDecoder,
  atob: (value) => Buffer.from(String(value), "base64").toString("binary"),
  self: {},
  fetch: async () => {
    throw new Error("network disabled in tests");
  },
  chrome: {
    runtime: {
      onMessage: { addListener: noop },
      onInstalled: { addListener: noop },
      getManifest: () => ({ oauth2: { client_id: "test" } }),
      openOptionsPage: noop
    },
    storage: {
      local: {
        get: async () => ({}),
        set: async () => {},
        remove: async () => {}
      }
    }
  }
};
vm.createContext(context);
vm.runInContext(source, context);

const extractOtp = (text) => vm.runInContext("extractOtp", context)(text);
const parseMessage = (msg) => vm.runInContext("parseMessage", context)(msg);

let passed = 0;
let failed = 0;

function check(name, actual, expected) {
  try {
    assert.deepEqual(actual, expected);
    passed++;
    console.log("  ok   " + name);
  } catch (err) {
    failed++;
    console.log("  FAIL " + name);
    console.log("       expected: " + JSON.stringify(expected));
    console.log("       actual:   " + JSON.stringify(actual));
  }
}

console.log("extractOtp()");

check("câu tiếng Việt", extractOtp("Mã xác thực của bạn là 123456"), "123456");
check(
  "câu tiếng Anh có dấu chấm",
  extractOtp("Your verification code is 483920. It expires in 10 minutes."),
  "483920"
);
check("mã 4 số", extractOtp("OTP: 4821"), "4821");
check("không có từ khoá OTP", extractOtp("Đơn hàng #123456 đã được giao"), null);
check("rỗng", extractOtp(""), null);
check(
  "ưu tiên mã xác thực hơn mã giảm giá",
  extractOtp("Mã giảm giá 500000. Mã xác thực OTP của bạn là 778899."),
  "778899"
);
check(
  "không bắt nhầm năm",
  extractOtp("Your login code 123456 is valid. Copyright 2026 Example Inc."),
  "123456"
);
check(
  "bỏ qua giá tiền",
  extractOtp("Verification code 90210. Total: 199.000 VND"),
  "90210"
);
check(
  "không lấy số điện thoại",
  extractOtp("Mã xác nhận 664422. Hotline 1900 1234."),
  "664422"
);

console.log("\nextractOtp() — mã chữ-số");

check("mã chữ-số sau dấu hai chấm", extractOtp("Mã xác thực: A1B2C3"), "A1B2C3");
check("mã chữ-số trong câu tiếng Anh", extractOtp("Your verification code is X7K9P2."), "X7K9P2");
check("mã chữ-số 8 ký tự", extractOtp("OTP: G7H8J9K2"), "G7H8J9K2");
check(
  "mã số thắng mã đơn hàng chữ-số",
  extractOtp("Mã OTP của bạn là 482913. Mã đơn hàng INV88231."),
  "482913"
);
check(
  "bỏ qua tiền tố sản phẩm",
  extractOtp("Mã xác thực: 112233. Sản phẩm SKU12345 đang giảm giá."),
  "112233"
);
check(
  "bỏ qua token trong URL",
  extractOtp("Mã xác thực 123456. Xem tại https://example.com/a1b2c3"),
  "123456"
);
check("toàn chữ, không có số → không phải OTP", extractOtp("Mã xác thực: ABCDEF"), null);
check(
  "không bắt nhầm COVID19",
  extractOtp("Mã xác thực: 554433. Tin tức COVID19 mới nhất."),
  "554433"
);
check("mã chữ-số toàn chữ thường vẫn nhận", extractOtp("Your login code: abc123"), "abc123");

console.log("\nparseMessage()");

const body = Buffer.from("Mã xác thực: 654321", "utf8")
  .toString("base64")
  .replace(/\+/g, "-")
  .replace(/\//g, "_");

const parsed = parseMessage({
  id: "abc",
  internalDate: "1732250000000",
  snippet: "Mã xác thực: 654321",
  payload: {
    mimeType: "multipart/alternative",
    headers: [
      { name: "Subject", value: "Mã xác thực đăng nhập" },
      { name: "From", value: "Bank <no-reply@bank.example>" }
    ],
    parts: [
      { mimeType: "text/plain", body: { data: body } },
      { mimeType: "text/html", body: { data: body } }
    ]
  }
});

check("tiêu đề", parsed.subject, "Mã xác thực đăng nhập");
check("người gửi", parsed.sender, "Bank <no-reply@bank.example>");
check("thời gian", parsed.receivedMs, 1732250000000);
check("giải mã base64url", parsed.text.includes("Mã xác thực: 654321"), true);
check("tách được mã từ thư đã parse", extractOtp(parsed.text), "654321");

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed === 0 ? 0 : 1);
