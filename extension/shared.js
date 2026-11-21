/* Dùng chung cho background.js (importScripts) và popup/options (thẻ script). */
(function (root) {
  const REVOKE_URL = "https://oauth2.googleapis.com/revoke";

  function getToken(interactive) {
    return new Promise((resolve, reject) => {
      chrome.identity.getAuthToken({ interactive: !!interactive }, (token) => {
        const err = chrome.runtime.lastError;
        if (err || !token) {
          const e = new Error((err && err.message) || "AUTH_REQUIRED");
          e.code = "auth-required";
          reject(e);
          return;
        }
        resolve(token);
      });
    });
  }

  function dropToken(token) {
    return new Promise((resolve) => {
      chrome.identity.removeCachedAuthToken({ token: token }, () => resolve());
    });
  }

  /** Thu hồi quyền: lần đăng nhập sau Google sẽ hỏi lại tài khoản. */
  async function signOut() {
    let token = null;
    try {
      token = await getToken(false);
    } catch (e) {
      return { ok: true, signedOut: true };
    }
    await dropToken(token);
    try {
      await fetch(REVOKE_URL + "?token=" + encodeURIComponent(token), { method: "POST" });
    } catch (e) {
      /* offline vẫn coi như đã đăng xuất cục bộ */
    }
    return { ok: true, signedOut: true };
  }

  root.OtpAuth = { getToken, dropToken, signOut };
})(typeof self !== "undefined" ? self : window);
