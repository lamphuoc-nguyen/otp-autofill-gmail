/**
 * fillOtpOnPage — được chèn vào TRANG WEB bằng chrome.scripting.executeScript.
 *
 * Quy tắc: hàm phải TỰ CHỨA, không tham chiếu biến/toàn cục bên ngoài file này.
 *
 * Hỗ trợ:
 *   - input thường
 *   - input nằm trong shadow DOM (open shadow root)
 *   - contenteditable (div/span role=textbox, khung soạn thảo của framework)
 *   - mã OTP dạng số và dạng chữ-số (A1B2C3)
 */
function fillOtpOnPage(code, allowActiveFallback) {
  const text = String(code == null ? "" : code);
  if (!text) return { filled: false };

  /* ------------------------------- tiện ích ------------------------------- */
  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    const cs = window.getComputedStyle(el);
    if (!cs || cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
    return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  }

  const NON_TEXT = ["hidden", "submit", "button", "checkbox", "radio", "file", "image", "reset", "range", "color"];

  function isTextInput(el) {
    return !!el && el.tagName === "INPUT" && NON_TEXT.indexOf(String(el.type || "text").toLowerCase()) === -1;
  }

  function isBlockedType(el) {
    const t = String((el && el.type) || "text").toLowerCase();
    return t === "email" || t === "password";
  }

  /** Chỉ lấy phần tử gốc của vùng contenteditable (bỏ các con kế thừa). */
  function isEditableHost(el) {
    if (!el || el.isContentEditable !== true) return false;
    const parent = el.parentElement;
    return !parent || parent.isContentEditable !== true;
  }

  function isFillable(el) {
    if (!el) return false;
    if (el.tagName === "INPUT") return isTextInput(el) && !isBlockedType(el);
    return isEditableHost(el);
  }

  function getMaxLen(el) {
    if (el.tagName === "INPUT") return typeof el.maxLength === "number" ? el.maxLength : -1;
    const attr = parseInt(el.getAttribute("maxlength"), 10);
    return isNaN(attr) ? -1 : attr;
  }

  function hintText(el) {
    const values = [
      el.getAttribute("name"),
      el.getAttribute("id"),
      el.getAttribute("placeholder"),
      el.getAttribute("aria-label"),
      el.getAttribute("data-testid"),
      el.getAttribute("inputmode"),
      typeof el.className === "string" ? el.className : ""
    ];
    return values.filter(Boolean).join(" ");
  }

  /** activeElement thật, xuyên qua shadow root. */
  function deepActive() {
    let el = document.activeElement;
    let guard = 0;
    while (el && el.shadowRoot && el.shadowRoot.activeElement && guard++ < 20) {
      el = el.shadowRoot.activeElement;
    }
    return el;
  }

  function fireInput(el, value) {
    let evt;
    try {
      evt = new InputEvent("input", { bubbles: true, data: value, inputType: "insertText" });
    } catch (e) {
      evt = new Event("input", { bubbles: true });
    }
    el.dispatchEvent(evt);
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function setFieldValue(el, value) {
    if (el.tagName === "INPUT") {
      const desc = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value");
      if (desc && desc.set) desc.set.call(el, value);
      else el.value = value;
      fireInput(el, value);
      return;
    }

    // contenteditable: ưu tiên execCommand để framework (React/Vue/ProseMirror) nhận sự kiện
    el.focus();
    let inserted = false;
    try {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(el);
      selection.removeAllRanges();
      selection.addRange(range);
      inserted = document.execCommand("insertText", false, value);
    } catch (e) {
      inserted = false;
    }
    if (inserted) return;

    el.textContent = value;
    try {
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    } catch (e) {
      /* bỏ qua */
    }
    fireInput(el, value);
  }

  /* --------------------- thu thập field, xuyên shadow DOM --------------------- */
  const fields = [];
  const seen = typeof Set === "function" ? new Set() : null;

  function addField(el) {
    if (!el) return;
    if (seen) {
      if (seen.has(el)) return;
      seen.add(el);
    }
    fields.push(el);
  }

  function collect(root) {
    if (!root) return;
    let walker;
    try {
      walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, null);
    } catch (e) {
      return;
    }
    let node = walker.nextNode();
    let guard = 0;
    while (node && guard++ < 60000) {
      if (node.tagName === "INPUT") addField(node);
      else if (isEditableHost(node)) addField(node);
      if (node.shadowRoot) collect(node.shadowRoot);
      node = walker.nextNode();
    }
  }
  collect(document);

  /* ------------------------------- nhận diện ------------------------------- */
  const OTP_HINT = /(otp|one[-_\s]?time[-_\s]?code|verification|verify|passcode|totp|2fa|mfa|xác\s*thực|mã\s*xác|xác\s*mã|nhập\s*mã|mã\s*otp)/i;
  const BLOCK_HINT = /(cvv|cvc|csc|zip|postal|billing|promo|coupon|voucher|giảm\s*giá|search|tìm\s*kiếm|newsletter|đăng\s*ký\s*nhận)/i;
  const CODE_HINT = /(code|mã|pin)/i;

  function looksLikeOtp(el, strict) {
    if (!isFillable(el) || !isVisible(el)) return false;
    const ac = String(el.getAttribute("autocomplete") || "").toLowerCase();
    if (ac === "one-time-code") return true;
    if (ac && /^(cc-|email|tel|new-password|current-password)/.test(ac)) return false;

    const hay = hintText(el);
    if (BLOCK_HINT.test(hay)) return false;
    if (OTP_HINT.test(hay)) return true;
    if (strict) return false;

    const max = getMaxLen(el);
    const im = String(el.getAttribute("inputmode") || "").toLowerCase();
    const numeric = im === "numeric" || im === "decimal";
    if (CODE_HINT.test(hay) && (numeric || (max >= 4 && max <= 8))) return true;
    if (numeric && max >= 4 && max <= 8) return true;
    return false;
  }

  function fillSingle(el, mode) {
    if (!isFillable(el) || !isVisible(el)) return { filled: false };
    if (getMaxLen(el) === 1 && text.length !== 1) return { filled: false };
    try {
      el.focus();
      if (el.scrollIntoView) el.scrollIntoView({ block: "center", behavior: "auto" });
      setFieldValue(el, text);
      return { filled: true, mode: mode };
    } catch (e) {
      return { filled: false };
    }
  }

  const active = deepActive();

  /* 1) Nhiều ô nhập 1 ký tự */
  const singles = fields.filter((el) => isFillable(el) && isVisible(el) && getMaxLen(el) === 1);
  if (singles.length > 0) {
    const groups = [];
    singles.forEach((el) => {
      const last = groups[groups.length - 1];
      if (last && last.parent === el.parentElement) last.items.push(el);
      else groups.push({ parent: el.parentElement, items: [el] });
    });
    let group = groups.find((g) => g.items.indexOf(active) !== -1);
    if (!group) group = groups.length === 1 ? groups[0] : groups.find((g) => g.items.length >= text.length);
    if (group) {
      let start = group.items.indexOf(active);
      if (start < 0 || start + text.length > group.items.length) start = 0;
      if (start + text.length <= group.items.length) {
        for (let i = 0; i < text.length; i++) {
          const box = group.items[start + i];
          try { box.focus(); } catch (e) {}
          setFieldValue(box, text[i]);
        }
        const next = group.items[start + text.length];
        if (next) { try { next.focus(); } catch (e) {} }
        return { filled: true, mode: "boxes" };
      }
    }
  }

  /* 2) Ô đang focus có dấu hiệu OTP */
  if (active && isFillable(active) && isVisible(active) && looksLikeOtp(active, false)) {
    const r = fillSingle(active, "active-otp");
    if (r.filled) return r;
  }

  /* 3) Ứng viên chắc chắn: autocomplete=one-time-code, tên ô chứa otp/verification... */
  const strong = fields.filter((el) => looksLikeOtp(el, true));
  if (strong.length > 0) {
    const target = strong.indexOf(active) !== -1 ? active : strong[0];
    const r = fillSingle(target, "otp-field");
    if (r.filled) return r;
  }

  /* 4) Lượt bổ sung: ô người dùng vừa bấm, rồi tới ứng viên yếu */
  if (allowActiveFallback) {
    if (active && isFillable(active) && isVisible(active)) {
      const r = fillSingle(active, "clicked-input");
      if (r.filled) return r;
    }
    const weak = fields.filter((el) => looksLikeOtp(el, false));
    if (weak.length > 0) {
      const r = fillSingle(weak[0], "otp-weak");
      if (r.filled) return r;
    }
  }

  return { filled: false };
}
