# OTP Autofill cho Gmail

Lấy mã OTP mới nhất trong **Gmail của chính bạn** rồi tự điền vào ô nhập trên trang đang mở.
Chạy trên Chrome và Edge (Manifest V3). Không có máy chủ, không lưu mã, không gửi dữ liệu đi đâu.

Bản 2.0 chuyển từ "Apps Script + secret token" sang **Google OAuth từng người dùng**, nên có thể
đóng gói và nộp lên Chrome Web Store / Edge Add-ons.

```
E:\OTPgetter\
├── extension\                 ← thư mục nạp vào trình duyệt / nội dung gói .zip
│   ├── manifest.json
│   ├── background.js          ← OAuth token + Gmail API + tách mã OTP
│   ├── autofill.js            ← nhận diện ô OTP (shadow DOM, contenteditable) + điền
│   ├── shared.js              ← đăng nhập / đăng xuất
│   ├── popup.html · popup.js  ← giao diện chính
│   ├── options.html · options.js
│   ├── _locales\vi · _locales\en ← tên/mô tả extension theo ngôn ngữ (Partner Center đọc
│   │                                từ đây để tạo 2 hàng listing: vi + en)
│   └── icons\                 ← 16/32/48/128 PNG (sinh bằng tools/gen-icons.mjs)
├── store\
│   ├── listing-vi.md · listing-en.md
│   ├── permissions.md         ← giải trình quyền + bảng Data usage
│   ├── privacy-policy.html    ← nguồn của https://otp-autofill-privacy.vercel.app
│   ├── assets\                ← logo 300×300, promo 440×280, icon 128 (npm run assets)
│   ├── submission-checklist.md← ★ đọc cái này trước khi publish
│   └── demo\otp-demo.html     ← trang giả lập để thử và chụp screenshot
├── tools\
│   ├── gen-key.mjs            ← tạo khoá + extension ID cố định
│   ├── gen-icons.mjs
│   ├── build.ps1              ← đóng gói .zip
│   └── test-*.mjs             ← test parser, Gmail API, DOM (jsdom)
├── package.json               ← npm test / npm run build
├── keys\                      ← KHOÁ RIÊNG, không commit, phải sao lưu
├── apps-script\Code.gs        ← bản v1 (chỉ còn để tham khảo)
└── gmail-otp-personal\        ← bản v1, chỉ có trên máy (không đưa lên repo)
```

---

## Thay đổi so với bản 1.0

| | v1.0 (Apps Script) | v2.0 (OAuth) |
|---|---|---|
| Xác thực | `SECRET_KEY` hard-code trong `popup.js` | OAuth của từng người dùng, token do trình duyệt giữ |
| Dữ liệu đi qua | Apps Script Web App (`script.google.com`, quyền "Anyone") | Chỉ `gmail.googleapis.com` |
| Cài đặt cho người mới | Deploy script, dán URL + secret | Bấm đăng nhập Google |
| Publish store | Không được (ai cũng đọc được mã nếu lộ token) | Được, sau khi qua xác minh OAuth |
| Quyền Gmail | Toàn bộ hộp thư qua Apps Script | `gmail.readonly`, chỉ đọc |

Phần lõi giữ nguyên và vẫn tốt: nhận diện ô OTP (kể cả dãy 6 ô), điền được với React/Vue, chấm
điểm ứng viên để không bắt nhầm năm/giá tiền/mã giảm giá.

## Nhận diện ô OTP

Extension tìm ô nhập theo thứ tự ưu tiên, chạy trong **mọi frame** và **xuyên shadow DOM (open)**:

1. Dãy ô `maxlength=1` (kiểu 6 ô) — gõ lần lượt từng ô.
2. Ô đang focus có dấu hiệu OTP.
3. Ô có `autocomplete="one-time-code"` hoặc tên/id/aria-label chứa `otp`, `verification`,
   `passcode`, `mã xác thực`…
4. Lượt nới: ô vừa bấm, rồi ô `inputmode="numeric"` + `maxlength` 4–8.

Loại trừ: `type=email/password`, ô `zip/postal/cvv/promo`, ô tìm kiếm.

Hỗ trợ cả `contenteditable` (khung soạn thảo của framework) và mã OTP **chữ-số** (`A1B2C3`),
không chỉ 6 chữ số.

---

## Phần 1 — Tạo OAuth client (làm một lần)
Extension đã có **extension ID cố định**: `odkafeindiambcbpjgjclphcaipfdoen`
(suy ra từ trường `key` trong `manifest.json`). Nhờ vậy một client dùng được cho cả Chrome,
Edge và bản dev trên máy.

> **Vì sao client loại "Web application" mà không phải "Chrome Extension"?**
> Microsoft Edge **không hỗ trợ** `chrome.identity.getAuthToken` (chỉ Chrome có). Extension dùng
> `chrome.identity.launchWebAuthFlow` + PKCE, chạy được trên cả hai trình duyệt, và luồng này cần
> `client_id` + `client_secret` của client **Web application**.

1. Mở <https://console.cloud.google.com> → **New Project** → tên `OTP Autofill`.
2. **APIs & Services → Library** → **Gmail API** → **Enable**.
3. **APIs & Services → OAuth consent screen**:
   - User type **External** → điền tên app, email hỗ trợ, email liên hệ.
   - **Scopes** → thêm `https://www.googleapis.com/auth/gmail.readonly`.
   - **Test users** → thêm địa chỉ Gmail bạn dùng để thử.
4. **Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**
   - Name: `OTP Autofill`
   - **Authorized redirect URIs → Add URI**:
     `https://odkafeindiambcbpjgjclphcaipfdoen.chromiumapp.org/`
     (đúng từng ký tự, có dấu `/` ở cuối — đây là `chrome.identity.getRedirectURL()`)
5. Copy **Client ID** và **Client secret**, rồi tạo `extension/config.js` từ mẫu:

```powershell
Copy-Item extension\config.example.js extension\config.js
```

Mở `extension/config.js` và điền:

```js
self.OTP_CONFIG = {
  clientId: "1234567890-abcdef.apps.googleusercontent.com",
  clientSecret: "GOCSPX-..."
};
```

> `config.js` nằm trong `.gitignore` để client secret không bị commit. Khi build, tệp này vẫn
> được đóng vào zip (extension cài trên máy người dùng buộc phải có để đăng nhập).

> Client secret nằm trong gói extension nên ai cài cũng đọc được — nhưng nó không đủ để mạo danh
> người dùng: luồng dùng PKCE và redirect URI cố định, và mỗi người vẫn phải tự đăng nhập. Đây là
> cách duy nhất để một extension chạy được trên cả Chrome và Edge.

> Chưa điền `config.js` thì extension vẫn cài được nhưng bấm đăng nhập sẽ báo lỗi cấu hình —
> đó là dấu hiệu bạn chưa làm bước này.

## Phần 2 — Nạp và chạy thử

1. `chrome://extensions` (hoặc `edge://extensions`) → bật **Developer mode** → **Load unpacked**
   → chọn thư mục `extension`.
2. Bấm icon extension → **Đăng nhập bằng Google** → chọn tài khoản → **Cho phép**.
3. Mở trang demo (xem bên dưới).
4. Gửi cho chính mình một email có nội dung `Mã xác thực của bạn là 123456`.
5. Trong vòng 5 phút: bấm vào ô mã trên trang demo → **Alt + Shift + O**.

Mã phải được điền vào ô, đồng thời nằm trong clipboard.

### Chạy trang demo

```powershell
npm run demo       # → http://localhost:5173/
```

Phải mở bằng `http://localhost` chứ không phải `file://` — Chrome/Edge không cho extension chèn
script vào trang `file://`. Nếu muốn mở trực tiếp file thì phải bật **Allow access to file URLs**
trong phần chi tiết extension.

Trang demo có 4 kiểu ô nhập để thử từng nhánh nhận diện (chuyển bằng radio ở cuối card):

| Kiểu | Nhánh được test |
|---|---|
| Một ô, `autocomplete="one-time-code"` | ưu tiên `one-time-code` |
| Sáu ô 1 ký tự | dãy ô OTP kiểu SMS |
| contenteditable | khung soạn thảo của framework |
| Trong shadow DOM | widget đặt trong open shadow root |

### Test bằng trang thật

Mọi trang có ô nhập mã đều dùng được. Mở DevTools → Console và dán:

```js
document.body.insertAdjacentHTML("beforeend", '<input id="otp" autocomplete="one-time-code" style="font-size:24px;padding:12px">');
```

Sau đó bấm vào ô vừa tạo → **Alt + Shift + O**.

## Phần 3 — Dùng hằng ngày

1. Bấm vào ô nhập mã trên trang web (không bắt buộc với trang có `autocomplete="one-time-code"`).
2. Bấm **Alt + Shift + O** hoặc icon extension.
3. Mã được điền + copy. Trang chặn chèn script (chrome://, edge://, PDF, store) thì bấm **Ctrl + V**.

Cài đặt (icon chuột phải → **Options**, hoặc link *Cài đặt* trong popup):
thời gian tìm 1–60 phút (mặc định 5), chỉ tìm trong Hộp thư đến, thêm điều kiện Gmail,
nút **Thử lấy mã ngay**, đăng xuất.

## Phần 4 — Đóng gói và publish

```powershell
npm run build        # → dist/otp-autofill-gmail-2.0.0-chrome.zip
npm run build:edge   # → dist/otp-autofill-gmail-2.0.0-edge.zip
```

**Phải build 2 gói khác nhau**, vì hai store yêu cầu khác nhau:

| Gói | Trường `key` trong manifest | Extension ID | Nộp cho |
|---|---|---|---|
| `-chrome` | **giữ** | cố định `odkafeindiambcbpjgjclphcaipfdoen` | Chrome Web Store |
| `-edge` | **bỏ** | Edge tự sinh (ngẫu nhiên) | Edge Add-ons |

Lý do: validation của Edge từ chối package có `key`
(*"The manifest shouldn't contain the key field"*), còn Chrome cần `key` để giữ extension ID
cố định qua các lần cập nhật.

**Hệ quả với OAuth:** extension ID quyết định redirect URI
(`https://<extension-id>.chromiumapp.org/`). Gói Edge có ID mới → **phải thêm redirect URI
của Edge vào Google Cloud Console** (Authorized redirect URIs của OAuth client loại
*Web application*) trước khi người dùng đăng nhập được trên Edge. Lấy Edge extension ID ở trang
**Extension overview** sau khi upload. Các bước chi tiết: `store/submission-checklist.md`.

Kiểm thử trước khi đóng gói (cần Node ≥ 18, chạy `npm install` một lần):

```powershell
npm test
```

41 test: tách mã số/chữ-số, luồng gọi Gmail API, và nhận diện ô OTP trên DOM thật (jsdom),
gồm cả shadow DOM và `contenteditable`.

Hướng dẫn đầy đủ từng bước (đăng ký tài khoản dev, listing, screenshot, Data usage, thời gian
duyệt): **`store/submission-checklist.md`**.

Privacy policy đã deploy sẵn tại <https://otp-autofill-privacy.vercel.app>.
Trang giới thiệu (homepage — bắt buộc cho Google OAuth brand verification):
<https://otp-autofill-privacy.vercel.app/home/>.

Khi sửa `store/privacy-policy.html` hoặc `store/home.html`, cập nhật bản công khai bằng:

```powershell
npm run deploy:privacy
```

Lần đầu chạy lệnh này cần đăng nhập Vercel (`npx vercel login`).

Ba mức phát hành, chọn theo nhu cầu:

| Mức | Cần gì | Phù hợp |
|---|---|---|
| Chỉ bạn dùng | OAuth client ở chế độ Testing, thêm email vào Test users | Dùng cá nhân, 0đ, 30 phút |
| ≤ 100 người | Như trên, thêm từng email vào Test users | Nhóm nhỏ, nội bộ |
| Công khai | Tài khoản dev store + Google OAuth verification + CASA Tier 2 | Phát hành rộng |

> ⚠️ `gmail.readonly` là **restricted scope**. Muốn phát hành công khai, Google bắt buộc xác minh
> OAuth và đánh giá bảo mật CASA hằng năm (tốn phí, 2–8 tuần). Ở chế độ Testing, refresh token hết
> hạn sau 7 ngày nên khoảng mỗi tuần phải đăng nhập lại. Chi tiết ở `store/submission-checklist.md`.

---

## Quyền riêng tư

- Chỉ một quyền Gmail: `gmail.readonly`. Không gửi, sửa, xoá thư.
- Nội dung thư và mã OTP xử lý trong bộ nhớ, không ghi đĩa, không ghi log, không gửi cho ai.
- Dữ liệu lưu cục bộ duy nhất: email tài khoản + cài đặt (`chrome.storage.local`).
- Đăng xuất là thu hồi token ngay; hoặc thu hồi tại <https://myaccount.google.com/permissions>.
- Chính sách đầy đủ: <https://otp-autofill-privacy.vercel.app> (nguồn: `store/privacy-policy.html`).

## Bảo mật khoá

`keys/extension-key.pem` là khoá ký extension. Mất khoá = mất extension ID của bản **Chrome**
(= `odkafeindiambcbpjgjclphcaipfdoen`) = phải tạo OAuth client mới và toàn bộ người dùng cũ
không nhận được cập nhật. Sao lưu ở nơi an toàn, **không** commit, **không** đưa vào tệp zip.

Gói nộp Edge (`npm run build:edge`) cố tình **không** chứa `key` vì Microsoft từ chối package có
trường này — Edge tự sinh extension ID riêng.

## Khắc phục nhanh

| Thông báo / hiện tượng | Nguyên nhân & cách sửa |
|---|---|
| `redirect_uri_mismatch` khi đăng nhập | Redirect URI trong Google Cloud Console chưa đúng — phải là `https://odkafeindiambcbpjgjclphcaipfdoen.chromiumapp.org/` (có `/` cuối) |
| `invalid_client` / `bad client` | `clientId` hoặc `clientSecret` trong `extension/config.js` sai, hoặc chưa reload extension sau khi sửa |
| `Gmail API chưa bật cho OAuth client` | Chưa **Enable** Gmail API trong Google Cloud Console |
| `Tài khoản chưa cấp quyền đọc Gmail` | Scope bị bỏ khi consent → Đăng xuất rồi đăng nhập lại, chọn **Cho phép** |
| `Không có mã OTP mới trong 5 phút qua` | Thư cũ hơn cửa sổ thời gian → tăng trong Cài đặt; hoặc thư nằm ngoài hộp thư đến và đang bật *Chỉ hộp thư đến* |
| Đăng nhập lại mỗi tuần | Đúng hành vi của OAuth app ở chế độ **Testing** (refresh token 7 ngày) |
| Không điền được, chỉ copy | Trang hệ thống (chrome://, edge://, PDF, store) không cho chèn script → Ctrl+V |
| Mở demo bằng `file://` thì không điền | Chrome/Edge chặn script injection trên `file://` → dùng `npm run demo` (http://localhost:5173) hoặc bật *Allow access to file URLs* |
| Popup báo lỗi mạng | Gmail API không truy cập được: kiểm tra mạng/proxy/firewall |
| Ô OTP nằm trong **closed** shadow root | Trình duyệt không cho truy cập — copy mã rồi dán tay |
| OTP dạng chữ-số có dấu gạch (`ABC-123456`) | Chưa hỗ trợ nhóm có dấu phân cách — copy mã rồi dán tay |

## Ghi chú về bản 1.0

`apps-script/Code.gs` và thư mục `gmail-otp-personal/` được giữ nguyên làm tham khảo. Bản đó dùng
secret token dùng chung, **không nên publish** và không còn được cập nhật.

Thư mục `gmail-otp-personal/` **không được đưa lên git** vì `popup.js` và `Code.gs` trong đó chứa
`SECRET_KEY` và URL deployment thật (xem `.gitignore`). Nếu hai giá trị đó từng bị chia sẻ ở đâu,
hãy vào Apps Script → **Deploy → Manage deployments** → tạo deployment mới với token khác, rồi xoá
deployment cũ.
