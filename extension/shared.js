/* =========================================================================
 * shared.js — đăng nhập / đăng xuất / lấy access token.
 *
 * Dùng chrome.identity.launchWebAuthFlow + PKCE (S256) thay cho getAuthToken,
 * vì Microsoft Edge không hỗ trợ chrome.identity.getAuthToken.
 *
 * Token được lưu cục bộ trong chrome.storage.local:
 *   { accessToken, expiresAt, refreshToken }
 * Refresh token cho phép lấy access token mới mà không mở cửa sổ đăng nhập.
 * ========================================================================= */
(function (root) {
  const CONFIG = root.OTP_CONFIG || {};
  const AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
  const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
  const REVOKE_ENDPOINT = "https://oauth2.googleapis.com/revoke";
  const SCOPE = "openid email https://www.googleapis.com/auth/gmail.readonly";
  const STORAGE_KEY = "auth.token";
  const EXPIRY_MARGIN_MS = 60 * 1000;

  function authError(message) {
    const err = new Error(message || "AUTH_REQUIRED");
    err.code = "auth-required";
    return err;
  }

  function isConfigured() {
    return !!(
      CONFIG.clientId &&
      CONFIG.clientId.indexOf("REPLACE_WITH") !== 0 &&
      CONFIG.clientSecret &&
      CONFIG.clientSecret.indexOf("REPLACE_WITH") !== 0
    );
  }

  function base64UrlEncode(bytes) {
    const view = new Uint8Array(bytes);
    let binary = "";
    for (let i = 0; i < view.length; i++) binary += String.fromCharCode(view[i]);
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function randomString(byteLength) {
    const bytes = new Uint8Array(byteLength);
    crypto.getRandomValues(bytes);
    return base64UrlEncode(bytes);
  }

  async function sha256Base64Url(text) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return base64UrlEncode(digest);
  }

  async function readStored() {
    const stored = await chrome.storage.local.get(STORAGE_KEY);
    return (stored && stored[STORAGE_KEY]) || {};
  }

  async function writeStored(value) {
    if (value) await chrome.storage.local.set({ [STORAGE_KEY]: value });
    else await chrome.storage.local.remove(STORAGE_KEY);
  }

  async function tokenRequest(params) {
    const res = await fetch(TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(params).toString()
    });
    const raw = await res.text();
    let data = null;
    try {
      data = raw ? JSON.parse(raw) : null;
    } catch (e) {
      /* rơi xuống báo lỗi HTTP */
    }
    if (!res.ok || !data || !data.access_token) {
      const detail = (data && (data.error_description || data.error)) || "HTTP " + res.status;
      const err = new Error(detail);
      err.status = res.status;
      err.oauthError = data && data.error;
      throw err;
    }
    return data;
  }

  function toStored(data, previousRefreshToken) {
    return {
      accessToken: data.access_token,
      expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000,
      refreshToken: data.refresh_token || previousRefreshToken || ""
    };
  }

  function launchWebAuth(url) {
    return new Promise((resolve, reject) => {
      chrome.identity.launchWebAuthFlow({ url: url, interactive: true }, (redirectUrl) => {
        const err = chrome.runtime.lastError;
        if (err || !redirectUrl) {
          reject(authError(err ? err.message : "Đăng nhập bị huỷ."));
          return;
        }
        resolve(redirectUrl);
      });
    });
  }

  async function interactiveSignIn() {
    if (!isConfigured()) {
      throw new Error("OAuth client chưa được cấu hình — mở extension/config.js.");
    }

    const redirectUri = chrome.identity.getRedirectURL();
    const verifier = randomString(48);
    const challenge = await sha256Base64Url(verifier);
    const state = randomString(16);

    const url =
      AUTH_ENDPOINT +
      "?" +
      new URLSearchParams({
        client_id: CONFIG.clientId,
        response_type: "code",
        redirect_uri: redirectUri,
        scope: SCOPE,
        access_type: "offline",
        prompt: "consent",
        include_granted_scopes: "true",
        state: state,
        code_challenge: challenge,
        code_challenge_method: "S256"
      }).toString();

    const redirectUrl = await launchWebAuth(url);
    const params = new URL(redirectUrl).searchParams;

    const oauthError = params.get("error");
    if (oauthError) {
      throw authError(oauthError === "access_denied" ? "Bạn đã huỷ cấp quyền." : oauthError);
    }
    if (params.get("state") !== state) {
      throw authError("Phản hồi OAuth không hợp lệ (state không khớp).");
    }
    const code = params.get("code");
    if (!code) throw authError("Không nhận được mã uỷ quyền từ Google.");

    const data = await tokenRequest({
      client_id: CONFIG.clientId,
      client_secret: CONFIG.clientSecret,
      code: code,
      code_verifier: verifier,
      grant_type: "authorization_code",
      redirect_uri: redirectUri
    });

    const stored = toStored(data, "");
    await writeStored(stored);
    return stored.accessToken;
  }

  async function refreshAccessToken(stored) {
    if (!stored.refreshToken) throw authError();
    try {
      const data = await tokenRequest({
        client_id: CONFIG.clientId,
        client_secret: CONFIG.clientSecret,
        refresh_token: stored.refreshToken,
        grant_type: "refresh_token"
      });
      const next = toStored(data, stored.refreshToken);
      await writeStored(next);
      return next.accessToken;
    } catch (err) {
      if (err && (err.oauthError === "invalid_grant" || err.status === 400 || err.status === 401)) {
        await writeStored(null);
        throw authError("Phiên đăng nhập đã hết hạn, hãy đăng nhập lại.");
      }
      throw err;
    }
  }

  /** interactive=false: chỉ dùng token/refresh sẵn có, không mở cửa sổ. */
  async function getToken(interactive) {
    const stored = await readStored();
    if (stored.accessToken && stored.expiresAt && stored.expiresAt - EXPIRY_MARGIN_MS > Date.now()) {
      return stored.accessToken;
    }
    if (stored.refreshToken) return refreshAccessToken(stored);
    if (!interactive) throw authError();
    return interactiveSignIn();
  }

  /** Bỏ access token đã hỏng nhưng giữ refresh token để thử lại. */
  async function dropToken(token) {
    const stored = await readStored();
    if (stored.accessToken && stored.accessToken !== token) return;
    const next = Object.assign({}, stored);
    delete next.accessToken;
    delete next.expiresAt;
    await writeStored(next.refreshToken ? next : null);
  }

  async function signOut() {
    const stored = await readStored();
    const token = stored.accessToken || stored.refreshToken;
    await writeStored(null);
    if (token) {
      try {
        await fetch(REVOKE_ENDPOINT + "?token=" + encodeURIComponent(token), { method: "POST" });
      } catch (e) {
        /* offline vẫn coi như đã đăng xuất cục bộ */
      }
    }
    return { ok: true, signedOut: true };
  }

  root.OtpAuth = { getToken, dropToken, signOut, isConfigured };
})(typeof self !== "undefined" ? self : window);
