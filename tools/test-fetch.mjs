/**
 * Test luồng lấy OTP end-to-end trong background.js với Gmail API giả lập.
 * Chạy: node tools/test-fetch.mjs
 */
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = fs.readFileSync(path.join(root, "extension", "background.js"), "utf8");
const noop = () => {};

function b64url(text) {
  return Buffer.from(text, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function gmailMessage(id, ageMs, bodyText) {
  return {
    id,
    internalDate: String(Date.now() - ageMs),
    snippet: bodyText.slice(0, 80),
    payload: {
      mimeType: "text/plain",
      headers: [
        { name: "Subject", value: "Mã xác thực đăng nhập" },
        { name: "From", value: "Dịch vụ <no-reply@example.com>" }
      ],
      body: { data: b64url(bodyText) }
    }
  };
}

function makeContext(options) {
  const opts = Object.assign(
    { messages: [], profileEmail: "me@example.com", settings: null, failFirstList: false, seedAuth: true, expiredAccessToken: false, refreshFails: false },
    options || {}
  );

  const store = {};
  if (opts.settings) store.settings = opts.settings;
  if (opts.seedAuth) {
    store["auth.token"] = {
      accessToken: "test-token",
      expiresAt: Date.now() + (opts.expiredAccessToken ? -1000 : 3600 * 1000),
      refreshToken: "test-refresh"
    };
  }

  let listCalls = 0;
  const tokenCalls = [];

  const response = (status, body) => ({
    ok: status >= 200 && status < 300,
    status,
    text: async () => (typeof body === "string" ? body : JSON.stringify(body))
  });

  const fetch = async (rawUrl, init) => {
    const url = String(rawUrl);

    if (url.indexOf("oauth2.googleapis.com/token") !== -1) {
      tokenCalls.push(new URLSearchParams(init.body));
      if (opts.refreshFails) {
        return response(400, { error: "invalid_grant", error_description: "Token has been expired or revoked." });
      }
      return response(200, { access_token: "refreshed-token", expires_in: 3600 });
    }
    if (url.indexOf("/profile") !== -1) {
      return response(200, { emailAddress: opts.profileEmail });
    }
    if (url.indexOf("/messages?") !== -1) {
      listCalls++;
      if (opts.failFirstList && listCalls === 1) {
        return response(401, { error: { status: "UNAUTHENTICATED", message: "Invalid Credentials" } });
      }
      return response(200, { messages: opts.messages.map((m) => ({ id: m.id })) });
    }
    const match = url.match(/\/messages\/([^?]+)/);
    if (match) {
      const found = opts.messages.find((m) => m.id === match[1]);
      return found ? response(200, found) : response(404, { error: { message: "Not Found" } });
    }
    return response(404, { error: { message: "unexpected url " + url } });
  };

  const context = {
    console,
    TextDecoder,
    TextEncoder,
    URL,
    URLSearchParams,
    crypto: globalThis.crypto,
    btoa: (value) => Buffer.from(String(value), "binary").toString("base64"),
    atob: (value) => Buffer.from(String(value), "base64").toString("binary"),
    importScripts: noop,
    fetch,
    self: {},
    chrome: {
      runtime: {
        onMessage: { addListener: noop },
        onInstalled: { addListener: noop },
        getManifest: () => ({}),
        openOptionsPage: noop,
        lastError: undefined
      },
      identity: {
        getRedirectURL: () => "https://test.chromiumapp.org/",
        launchWebAuthFlow: (_opts, cb) => cb("https://test.chromiumapp.org/?code=x&state=y")
      },
      storage: {
        local: {
          get: async (key) => (key in store ? { [key]: store[key] } : {}),
          set: async (obj) => Object.assign(store, obj),
          remove: async (key) => {
            delete store[key];
          }
        }
      }
    }
  };

  context.self = context;
  context.importScripts = (...files) => {
    for (const file of files) {
      vm.runInContext(fs.readFileSync(path.join(root, "extension", file), "utf8"), context);
    }
  };

  vm.createContext(context);
  vm.runInContext(source, context);
  return { context, store, listCalls: () => listCalls, tokenCalls: () => tokenCalls };
}

const fetchOtp = async (context) => {
  const handle = vm.runInContext("handleMessage", context);
  const normalize = vm.runInContext("normalizeError", context);
  try {
    return await handle({ type: "otp:fetch" });
  } catch (err) {
    // Giống listener thật: lỗi được chuyển thành phản hồi { ok:false, error }.
    return { ok: false, error: normalize(err) };
  }
};

let passed = 0;
let failed = 0;
async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log("  ok   " + name);
  } catch (err) {
    failed++;
    console.log("  FAIL " + name);
    console.log("       " + (err && err.message ? err.message : err));
  }
}

console.log("background fetchOtp()");

await check("lấy được mã từ thư mới", async () => {
  const { context } = makeContext({
    messages: [gmailMessage("m1", 30 * 1000, "Mã xác thực của bạn là 123456")]
  });
  const data = await fetchOtp(context);
  assert.equal(data.ok, true);
  assert.equal(data.code, "123456");
  assert.equal(data.email, "me@example.com");
  assert.equal(data.scannedMessages, 1);
});

await check("bỏ qua thư cũ hơn cửa sổ thời gian", async () => {
  const { context } = makeContext({
    messages: [gmailMessage("m1", 10 * 60 * 1000, "Mã xác thực của bạn là 999111")]
  });
  const data = await fetchOtp(context);
  assert.equal(data.ok, true);
  assert.equal(data.code, null);
  assert.equal(data.scannedMessages, 0);
});

await check("tôn trọng lookbackMinutes trong settings", async () => {
  const { context } = makeContext({
    settings: { lookbackMinutes: 1, inboxOnly: false, extraQuery: "" },
    messages: [gmailMessage("m1", 3 * 60 * 1000, "Mã xác thực của bạn là 555666")]
  });
  const data = await fetchOtp(context);
  assert.equal(data.code, null);
  assert.equal(data.lookbackMinutes, 1);
});

await check("tự làm mới token khi gặp 401", async () => {
  const { context, listCalls, tokenCalls } = makeContext({
    failFirstList: true,
    messages: [gmailMessage("m1", 15 * 1000, "Your verification code is 424242")]
  });
  const data = await fetchOtp(context);
  assert.equal(data.ok, true);
  assert.equal(data.code, "424242");
  assert.ok(listCalls() >= 2, "phải gọi lại danh sách sau khi refresh token");
  assert.equal(tokenCalls()[0].get("grant_type"), "refresh_token");
});

await check("cache email tài khoản vào storage", async () => {
  const { context, store } = makeContext({
    messages: [gmailMessage("m1", 10 * 1000, "Mã xác thực: 101010")]
  });
  await fetchOtp(context);
  assert.equal(store.profile && store.profile.email, "me@example.com");
});

await check("không có thư nào → trả về code null", async () => {
  const { context } = makeContext({ messages: [] });
  const data = await fetchOtp(context);
  assert.equal(data.ok, true);
  assert.equal(data.code, null);
});

await check("chưa đăng nhập → báo auth-required", async () => {
  const { context } = makeContext({ seedAuth: false });
  const data = await fetchOtp(context);
  assert.equal(data.ok, false);
  assert.equal(data.error.code, "auth-required");
});

await check("refresh token bị thu hồi → auth-required và xoá token", async () => {
  const { context, store } = makeContext({ expiredAccessToken: true, refreshFails: true });
  const data = await fetchOtp(context);
  assert.equal(data.ok, false);
  assert.equal(data.error.code, "auth-required");
  assert.equal(store["auth.token"], undefined);
});

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed === 0 ? 0 : 1);
