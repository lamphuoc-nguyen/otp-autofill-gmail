/**
 * Test DOM cho extension/autofill.js bằng jsdom.
 * Chạy: npm test  (hoặc node tools/test-dom.mjs sau khi npm install)
 *
 * Kiểm tra: ô 1 ký tự, autocomplete=one-time-code, shadow DOM, contenteditable,
 * và việc loại trừ ô email / ô tìm kiếm / ô zip.
 */
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = fs.readFileSync(path.join(root, "extension", "autofill.js"), "utf8");

function makeDom(html) {
  const dom = new JSDOM(html, { runScripts: "outside-only", pretendToBeVisual: true });
  const { window } = dom;

  // jsdom không có layout → giả lập kích thước để isVisible() trả true.
  Object.defineProperty(window.HTMLElement.prototype, "offsetWidth", { get: () => 12, configurable: true });
  Object.defineProperty(window.HTMLElement.prototype, "offsetHeight", { get: () => 12, configurable: true });
  window.Element.prototype.getClientRects = () => [{ width: 12, height: 12 }];
  window.Element.prototype.scrollIntoView = () => {};

  // jsdom chưa hỗ trợ isContentEditable.
  Object.defineProperty(window.HTMLElement.prototype, "isContentEditable", {
    get() {
      let el = this;
      while (el && el.getAttribute) {
        const value = el.getAttribute("contenteditable");
        if (value !== null) return value !== "false";
        el = el.parentElement;
      }
      return false;
    },
    configurable: true
  });

  window.document.execCommand = () => false;
  window.eval(SRC);
  return window;
}

let passed = 0;
let failed = 0;
function check(name, fn) {
  try {
    fn();
    passed++;
    console.log("  ok   " + name);
  } catch (err) {
    failed++;
    console.log("  FAIL " + name);
    console.log("       " + (err && err.message ? err.message : err));
  }
}

console.log("fillOtpOnPage()");

check("6 ô 1 ký tự, mã chữ-số", () => {
  const html = `<body><div id="g">
    ${Array.from({ length: 6 }, () => '<input maxlength="1" inputmode="numeric">').join("")}
  </div></body>`;
  const window = makeDom(html);
  const result = window.fillOtpOnPage("A1B2C3", true);
  const values = Array.from(window.document.querySelectorAll("input")).map((i) => i.value);
  assert.equal(result.filled, true);
  assert.equal(result.mode, "boxes");
  assert.deepEqual(values, ["A", "1", "B", "2", "C", "3"]);
});

check("ô autocomplete=one-time-code", () => {
  const window = makeDom('<body><input id="x" autocomplete="one-time-code" maxlength="6"></body>');
  const result = window.fillOtpOnPage("X7K9P2", false);
  assert.equal(result.filled, true);
  assert.equal(window.document.getElementById("x").value, "X7K9P2");
});

check("input trong shadow DOM", () => {
  const window = makeDom("<body><div id=host></div></body>");
  const host = window.document.getElementById("host");
  const shadow = host.attachShadow({ mode: "open" });
  shadow.innerHTML = '<input id="s" aria-label="Verification code" maxlength="6">';
  const result = window.fillOtpOnPage("Q1W2E3", false);
  assert.equal(result.filled, true);
  assert.equal(shadow.getElementById("s").value, "Q1W2E3");
});

check("6 ô 1 ký tự trong shadow DOM", () => {
  const window = makeDom("<body><div id=host></div></body>");
  const shadow = window.document.getElementById("host").attachShadow({ mode: "open" });
  shadow.innerHTML =
    "<div>" + Array.from({ length: 6 }, () => '<input maxlength="1">').join("") + "</div>";
  const result = window.fillOtpOnPage("Z9Y8X7", false);
  assert.equal(result.filled, true);
  assert.equal(result.mode, "boxes");
  assert.deepEqual(
    Array.from(shadow.querySelectorAll("input")).map((i) => i.value),
    ["Z", "9", "Y", "8", "X", "7"]
  );
});

check("contenteditable có aria-label OTP", () => {
  const window = makeDom('<body><div id="c" contenteditable="true" aria-label="Verification code"></div></body>');
  const result = window.fillOtpOnPage("M4N5B6", false);
  assert.equal(result.filled, true);
  assert.equal(window.document.getElementById("c").textContent, "M4N5B6");
});

check("contenteditable trong shadow DOM", () => {
  const window = makeDom("<body><div id=host></div></body>");
  const shadow = window.document.getElementById("host").attachShadow({ mode: "open" });
  shadow.innerHTML = '<div contenteditable="true" aria-label="Mã xác thực"></div>';
  const result = window.fillOtpOnPage("778899", false);
  assert.equal(result.filled, true);
  assert.equal(shadow.querySelector("[contenteditable]").textContent, "778899");
});

check("không điền vào ô email", () => {
  const window = makeDom('<body><input id="e" type="email" autocomplete="one-time-code"></body>');
  const result = window.fillOtpOnPage("123456", true);
  assert.equal(result.filled, false);
  assert.equal(window.document.getElementById("e").value, "");
});

check("không điền vào ô tìm kiếm contenteditable", () => {
  const window = makeDom('<body><div id="s" contenteditable="true" aria-label="Tìm kiếm"></div></body>');
  const result = window.fillOtpOnPage("123456", true);
  assert.equal(result.filled, false);
  assert.equal(window.document.getElementById("s").textContent, "");
});

check("không điền vào ô zip", () => {
  const window = makeDom('<body><input id="z" name="zip" maxlength="6" inputmode="numeric"></body>');
  const result = window.fillOtpOnPage("123456", true);
  assert.equal(result.filled, false);
  assert.equal(window.document.getElementById("z").value, "");
});

check("không có ô nào → filled=false", () => {
  const window = makeDom("<body><p>nothing here</p></body>");
  const result = window.fillOtpOnPage("123456", true);
  assert.equal(result.filled, false);
});

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed === 0 ? 0 : 1);
