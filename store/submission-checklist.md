# Checklist nộp store — từ máy bạn tới khi extension được duyệt

Tài liệu này đi theo đúng thứ tự thực hiện. Đọc mục 0 trước: có một cửa ải **bắt buộc** với quyền
Gmail mà bạn cần biết trước khi bỏ tiền và thời gian.

---

## 0. Bốn con đường — chọn trước khi bắt đầu

| Đường | Ai dùng được | Cần gì | Thời gian | Chi phí |
|---|---|---|---|---|
| **A. Chỉ mình bạn** | 1 tài khoản Gmail | OAuth client ở chế độ **Testing**, thêm email bạn vào Test users | ~30 phút | 0đ |
| **B. Public nhưng unverified** (khuyến nghị để lên store sớm) | **Mọi người, tối đa 100 tài khoản mới** | Publishing status = **In Production** | 5 phút | 0đ |
| **C. Public + tên/logo hiển thị đúng** | Mọi người, ≤ 100 tài khoản mới | B + **Brand verification** (Search Console + homepage) | 1–2 ngày | 0đ |
| **D. Public không giới hạn** | Không giới hạn | B/C + **OAuth data-access verification + CASA** (vì `gmail.readonly` là *restricted scope*) | vài tuần | $5 (Chrome) + phí đánh giá CASA |

### Sự thật quan trọng về scope

`https://www.googleapis.com/auth/gmail.readonly` được Google xếp là **RESTRICTED scope**
(theo <https://developers.google.com/gmail/api/auth/scopes>). Hệ quả:

- **Không cần verification thì vẫn chạy được**: chuyển Publishing status sang **In Production**.
  Người dùng sẽ thấy màn hình *"Google hasn't verified this app"* → bấm **Advanced** →
  **Proceed to ... (unsafe)** là đăng nhập được ngay.
- **Giới hạn 100 người mới**: app chưa verify bị cap **100 new users in total** suốt vòng đời
  project (không reset được). Đủ dùng cho beta / nhóm nhỏ.
- **Refresh token không còn hết hạn 7 ngày** khi ở chế độ Production (chỉ chế độ Testing mới hết hạn 7 ngày).
- Muốn **bỏ màn hình cảnh báo + bỏ giới hạn 100 user + hiện tên/logo**: phải verify.
  Vì scope là restricted nên Google còn yêu cầu **CASA security assessment** hằng năm — Google tự
  tính mức AL1/AL2 (AL2 phải làm với lab được ADA chứng nhận, khá tốn kém). Đây là việc dài hạn.

Ngoài ra, ở chế độ Testing Google giới hạn **refresh token 7 ngày**: khoảng mỗi tuần bạn sẽ phải
bấm đăng nhập lại một lần. Đây là hành vi của Google, không phải lỗi extension.

---

## 0b. Bật "In Production" ngay (làm TRƯỚC khi reviewer Edge test)

> Mục đích: khi extension đã lên Edge Add-ons, reviewer sẽ bấm **Đăng nhập bằng Google**.
> Nếu project OAuth còn ở **Testing**, reviewer **không phải test user** → bị chặn
> *"Access blocked: … can only be accessed by developer-approved testers"* → listing bị reject.
> Chuyển sang Production để reviewer (và mọi người) đăng nhập được.

1. Mở <https://console.cloud.google.com/auth/audience?project=542113066943>
   (Google Auth Platform → **Audience**).
2. Kiểm tra:
   - **User type**: **External**
   - **Publishing status**: đổi từ **Testing** → **In production**
   - **Scopes / Data Access**: đã khai `https://www.googleapis.com/auth/gmail.readonly` +
     `openid` + `email` (khai **đúng y hệt** scope mà extension gửi, nếu lệch thì Google hiện
     màn hình unverified dù đã verify)
   - **Test users**: có thể giữ lại (để bạn và người quen dùng vào không bị cảnh báo)
3. Bấm **Save** → nếu hiện hộp thoại *"Verification required"* → chọn tiếp tục publish mà
   **chưa submit verification** (chọn **Cancel/Not now** ở bước submit verification).
4. Kiểm tra lại: <https://console.cloud.google.com/auth/audience?project=542113066943> phải ghi
   **Publishing status: In production**.

Kết quả mong đợi:
- Người lạ đăng nhập được ngay (tối đa 100 tài khoản mới).
- Họ thấy màn hình *"Google hasn't verified this app"* → **Advanced** → **Proceed to <tên app> (unsafe)**.
- **Refresh token không hết hạn 7 ngày** nữa → không phải đăng nhập lại hằng tuần.

### 0b-bis. Brand verification (để consent screen hiện tên + logo app)

1. <https://console.cloud.google.com/auth/branding?project=542113066943>
   - **App name**: `OTP Autofill for Gmail`
   - **App logo**: `store/assets/logo-300x300.png` (120×120 là chuẩn Google)
   - **User support email**: `pn65885@gmail.com`
   - **App domain**:
     - Homepage: `https://otp-autofill-privacy.vercel.app/home/`
     - Privacy policy: `https://otp-autofill-privacy.vercel.app/`
     - Terms of service: (tuỳ chọn)
   - **Authorized domains**: thêm `otp-autofill-privacy.vercel.app`
2. Verify domain trong **Search Console**: thêm property dạng URL-prefix
   `https://otp-autofill-privacy.vercel.app/` → dùng **HTML file verification**
   (Google cho tải file `googleXXXX.html` → đặt vào `site/` → `npm run deploy:privacy`).
   - File verify phải **trở về 200 trực tiếp** (không redirect) — kiểm tra bằng:
     `Invoke-WebRequest https://otp-autofill-privacy.vercel.app/googleXXXX.html`
   - Nên thêm **thêm property URL-prefix** `https://otp-autofill-privacy.vercel.app/home/`
     (trùng đúng đường dẫn homepage). Google **dùng lại** file đã tải ở trên, không sinh file mới
     → copy thêm 1 bản vào `site/home/` cũng được (không bắt buộc).
   - Bắt buộc verify bằng **account là Project Owner/Editor** của project
     (<https://console.cloud.google.com/iam-admin/iam?project=542113066943>).
3. **Chờ 24–48h** rồi mới bấm **Verify Branding**. Lỗi *"The website of your home page URL … is
   not registered to you"* là lỗi **đồng bộ hệ thống** — Google ghi rõ *"wait 24 hours before
   retrying to allow our systems to update"*. Bấm sớm chắc chắn fail lại y hệt.
4. Verify Branding pass (tự động, vài phút) → **Publish branding**
   (phải bấm trong 7 ngày kể từ khi verify pass).
5. Kết quả: màn hình consent hiện **tên + logo app** thay vì chỉ tên miền.
   *(Màn hình "unverified" vẫn còn nếu chưa verify data access — đó là chuyện của đường D.)*

### 0b-ter. Brand verification bị fail ("Your branding is not being shown to users")

Google liệt kê các lỗi cụ thể ngay dưới tiêu đề. Đọc đúng danh sách đó, rồi đối chiếu:

| Lỗi thường gặp | Cách sửa |
|---|---|
| *"Domain ownership could not be verified"* / *"homepage domain is not verified"* / *"The website of your home page URL … is not registered to you"* | Verify trong **Search Console** (bước 2 ở trên) bằng đúng account là Project Owner/Editor, rồi **chờ 24–48h** trước khi bấm verify lại. Đây là nguyên nhân **số 1**. |
| *"Homepage does not link to a privacy policy"* / *"privacy policy URL does not match"* | Link trên homepage phải là **URL tuyệt đối** `https://otp-autofill-privacy.vercel.app/` (không dùng `href="/"`), và **trùng khớp chính xác** với ô Privacy policy trong Branding. |
| *"Privacy policy not accessible"* | Policy phải mở được không cần đăng nhập (đã tắt Vercel SSO protection) và phải nằm **cùng domain** với homepage. |
| *"App name/logo issue"* | Tên phải có trên homepage; logo vuông, 120×120 chuẩn, ≤1MB, không chữ sai tên app. Nếu Google báo tên vi phạm trademark → đổi thành `OTP Autofill` (tên store listing vẫn giữ nguyên). |
| *"Google branding guidelines not followed"* | Nút đăng nhập phải theo chuẩn **Sign in with Google**: nền trắng, viền #dadce0, chữ #3c4043, logo G 4 màu chính chủ, chữ "Đăng nhập bằng Google" — đã sửa trong `extension/popup.html`. |
| *"In-product privacy notification missing"* | Phải có thông báo quyền riêng tư **ngay trong giao diện extension** — đã có trong popup và trang Cài đặt (`extension/options.html`). |

Sau khi sửa: bấm **Verify branding** lại → khi pass, bấm **Publish branding** (trong 7 ngày).

---

## 1. Chuẩn bị một lần

- [ ] Cài Node.js ≥ 18 (đã có: `node -v`).
- [ ] `keys/` đã được tạo (chạy `node tools/gen-key.mjs` nếu chưa). **Sao lưu `keys/extension-key.pem`** —
      mất khoá thì không thể cập nhật extension với cùng ID.
- [ ] Extension ID cố định: `odkafeindiambcbpjgjclphcaipfdoen`
      (suy ra từ `key` trong `manifest.json`; giống nhau trên Chrome và Edge).
- [ ] Đã tạo icon: `extension/icons/icon{16,32,48,128}.png`.

## 2. Tạo OAuth client (làm trước khi nộp store)

> Edge không hỗ trợ `chrome.identity.getAuthToken`, nên dùng client **Web application** +
> `launchWebAuthFlow` + PKCE — chạy được trên cả Chrome và Edge.

1. Mở <https://console.cloud.google.com> → **New Project** → đặt tên `OTP Autofill`.
2. **APIs & Services → Library** → tìm **Gmail API** → **Enable**.
3. **APIs & Services → OAuth consent screen**:
   - User type: **External** → Create.
   - App name, User support email, Developer contact email.
   - **Scopes → Add or remove scopes** → thêm `https://www.googleapis.com/auth/gmail.readonly`.
   - **Audience / Test users** → thêm email Gmail bạn sẽ dùng.
4. **Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**.
   - Name: `OTP Autofill`.
   - **Authorized redirect URIs** → thêm `https://odkafeindiambcbpjgjclphcaipfdoen.chromiumapp.org/`
     (đúng từng ký tự, có dấu `/` ở cuối).
5. Copy **Client ID** + **Client secret** → tạo `extension/config.js` từ mẫu rồi điền:

```powershell
Copy-Item extension\config.example.js extension\config.js
```

```js
self.OTP_CONFIG = {
  clientId: "1234567890-abcdef.apps.googleusercontent.com",
  clientSecret: "GOCSPX-..."
};
```

> `config.js` đã nằm trong `.gitignore` (chứa client secret) nhưng vẫn được đóng vào zip khi build.

> Dùng chung client này cho cả Chrome và Edge vì hai store thấy cùng một extension ID, nên
> `chrome.identity.getRedirectURL()` trả về cùng một URL.

## 3. Chạy thử trước khi nộp

- [ ] `chrome://extensions` → Developer mode → **Load unpacked** → chọn thư mục `extension`.
- [ ] Bấm icon → **Đăng nhập bằng Google** → chọn tài khoản test → **Cho phép**.
- [ ] Mở `store/demo/otp-demo.html` (mở trực tiếp bằng file:// cũng được).
- [ ] Gửi email cho chính mình, tiêu đề `Mã xác thực`, nội dung `Mã xác thực của bạn là 123456`.
- [ ] Trong 5 phút: bấm Alt+Shift+O → mã phải được điền và copy.
- [ ] Vào **Cài đặt** → **Thử lấy mã ngay** → thấy "Kết nối OK".
- [ ] Thử thêm trang demo ở chế độ **6 ô riêng lẻ** (checkbox trong `store/demo/otp-demo.html`).
- [ ] `npm test` → 41 test pass.
- [ ] Kiểm tra Service Worker không có lỗi trong `chrome://extensions` → *service worker* → *Errors*.

Nếu bước đăng nhập báo `bad client id` / `invalid_client`: `clientId` hoặc `clientSecret` trong
`extension/config.js` chưa đúng, hoặc chưa reload extension sau khi sửa. Nếu báo
`redirect_uri_mismatch`: Authorized redirect URI trong Google Cloud Console chưa khớp
`https://odkafeindiambcbpjgjclphcaipfdoen.chromiumapp.org/`.

## 4. Đóng gói

```powershell
npm run build        # → dist/otp-autofill-gmail-2.0.0-chrome.zip
npm run build:edge   # → dist/otp-autofill-gmail-2.0.0-edge.zip
```

**Hai gói khác nhau, không dùng chung được:**

| Gói | Trường `key` | Extension ID | Nộp cho |
|---|---|---|---|
| `-chrome` | giữ | cố định `odkafeindiambcbpjgjclphcaipfdoen` | Chrome Web Store |
| `-edge` | bị bỏ | Edge tự sinh (ngẫu nhiên) | Edge Add-ons |

Edge Add-ons từ chối package có `key`:
*Package Validation Errors: The manifest shouldn't contain the key field.*

Mỗi lần nộp lại **phải tăng `version`** trong `manifest.json` (ví dụ `2.0.1`).

## 5. Chrome Web Store

1. Đăng ký tài khoản dev: <https://chrome.google.com/webstore/devconsole> — phí một lần **US$5**,
   cần thẻ quốc tế; xác minh email + danh tính (tên/địa chỉ sẽ hiển thị công khai).
2. **New item** → upload `dist/otp-autofill-gmail-2.0.0.zip`.
3. **Store listing**:
   - Tên, mô tả ngắn, mô tả chi tiết: copy từ `store/listing-vi.md`.
   - Danh mục: Productivity. Ngôn ngữ: Tiếng Việt.
   - Icon 128×128 → `store/assets/icon-128x128.png` (đã có trong zip).
   - **Screenshot 1280×800** (tối thiểu 1, tối đa 5): xem cách chụp bên dưới.
   - Small promo tile 440×280 → `store/assets/promo-440x280.png` (khuyến nghị).
4. **Privacy practices**:
   - Mục đích duy nhất: copy từ `store/permissions.md` mục 1.
   - Giải trình từng quyền: copy bảng ở mục 2.
   - Data usage: khai như mục 5 trong `store/permissions.md`.
   - **Privacy policy URL**: <https://otp-autofill-privacy.vercel.app>
5. **Distribution**: Public / Unlisted / Private.
   - Muốn thử nghiệm trước: chọn **Private** + danh sách trusted testers.
6. **Submit for review**. Với quyền Gmail, thời gian duyệt thường 3–14 ngày.

### Cách chụp screenshot 1280×800

**Ảnh tự động (đã có sẵn):**

```powershell
npm run demo     # terminal 1
npm run shots    # terminal 2
```

Ra 4 ảnh 1280×800 trong `store/assets/screenshots/`: ô đơn, 6 ô riêng lẻ, contenteditable,
shadow DOM — đều ở trạng thái đã điền mã.

**Ảnh popup thật (nên có, tự chụp):**

1. Mở <http://localhost:5173/> trong cửa sổ Chrome/Edge, thu cửa sổ về 1280×800.
2. Gửi mail cho chính mình: `Mã xác thực của bạn là 123456`.
3. Bấm icon extension → popup hiện email tài khoản + mã OTP → chụp vùng popup
   (Windows: `Win + Shift + S`).
4. Chụp thêm 1 ảnh trang demo sau khi mã đã được điền.

> Ảnh chụp phải dùng **mã giả** (`123456`, `A1B2C3`) — không lộ mã thật của bạn, và nên che
> email tài khoản thật trong popup (dùng email phụ nếu cần).

## 6. Edge Add-ons

### 6.1 Đăng ký Microsoft Edge program (bắt buộc, làm trước)

Miễn phí. Không có nút "Create new extension" cho tới khi enroll xong — nếu Partner Center đưa bạn
vào **Account settings** thì đó chính là bước này.

1. Vào <https://partner.microsoft.com/dashboard/microsoftedge/public/login> → đăng nhập bằng
   **Microsoft account** (Outlook/Hotmail/GitHub). Không dùng email công ty/school.
2. **Account settings → Programs** → thẻ **Microsoft Edge** → **Get started**
   (hoặc form *Microsoft Edge Developer Account Registration* tự mở).
3. Điền form:
   - **Account country/region**: Việt Nam
   - **Account type**: **Individual** (xác minh nhanh). *Company* cần DUNS + giấy tờ pháp lý +
     approver → mất vài ngày đến vài tuần.
   - **Publisher display name**: tên hiển thị công khai. **Sau khi enroll không đổi được** — chọn kỹ.
   - **Contact info**: email + điện thoại của bạn
   - Tick *I accept the terms and conditions* → **Finish**
4. Nhận email xác nhận. Có thể tạo extension ngay cả khi verification đang Pending.

### 6.2 Tạo extension

1. Partner Center → **Home** (góc trên trái) → mục **Workspaces** → bấm thẻ **Edge**
   → trang **Overview** → **+ Create new extension**.
2. **Create new extension** → kéo thả `dist/otp-autofill-gmail-2.0.0-edge.zip` vào ô
   *Drag your package here*.
3. **Lấy Edge extension ID** ở trang **Extension overview** (hiện trong Partner Center sau khi
   upload). Extension ID này quyết định redirect URI OAuth.
4. **Thêm redirect URI cho Edge** trong Google Cloud Console
   (<https://console.cloud.google.com/apis/credentials?project=542113066943> → OAuth client loại
   *Web application* → **Authorized redirect URIs** → Add URI):

   ```
   https://<edge-extension-id>.chromiumapp.org/
   ```

   (giữ nguyên URI của Chrome `https://odkafeindiambcbpjgjclphcaipfdoen.chromiumapp.org/`).
   Chờ vài phút để Google áp dụng, rồi mới thử đăng nhập trên Edge.
5. **Availability**:
   - **Visibility**: `Public` hoặc `Hidden`. Edge **không có** mức "Unlisted" — `Hidden` = ẩn khỏi
     tìm kiếm, chỉ cài được bằng URL listing (giống Unlisted). Chọn `Hidden` lúc này, chuyển
     `Public` sau khi xong OAuth verification.
   - **Markets**: mặc định tất cả.
4. **Properties**: Category = Productivity; Website/Support contact = tuỳ chọn.
5. **Privacy**: Single purpose + giải trình từng quyền + remote code = No + Data usage
   (mục 5 của `store/permissions.md`) + **Privacy Policy URL**:
   <https://otp-autofill-privacy.vercel.app>
6. **Store listings** → *Edit details* cho từng ngôn ngữ:
   - Gói nộp có `_locales/vi` + `_locales/en` nên Partner Center tạo **2 hàng**: tiếng Việt và
     English. Điền riêng từng hàng, copy từ `store/listing-vi.md` và `store/listing-en.md`.
   - Extension name (tự động lấy từ `_locales` → `__MSG_extensionName__`)
   - Description (250–10.000 ký tự)
   - **Extension logo** 300×300 → `store/assets/logo-300x300.png`
   - **Small promotional tile** 440×280 → `store/assets/promo-440x280.png`
   - **Screenshots**: tối đa 6 ảnh, 640×480 hoặc 1280×800 → `store/assets/screenshots/*.png`
   - **Search terms**: tối đa 7 cụm, mỗi cụm ≤ 30 ký tự, tổng ≤ 21 từ
   > Nếu vừa đổi manifest sang i18n mà vẫn thấy 1 hàng, hãy upload lại package mới
   > (`npm run build:edge`) — Partner Center đọc ngôn ngữ từ gói nộp.
   > Kiểm tra nhanh: `node tools/check-i18n.mjs` phải báo OK.
7. **Notes for certification**: dán nội dung mục *Reviewer notes* trong `store/listing-vi.md`.
8. **Publish**. Duyệt tối đa 7 ngày làm việc.

> Edge gọi Gmail API bằng cùng OAuth client, nên cửa ải xác minh ở mục 7 áp dụng y hệt:
> bản `Public` khi OAuth Google còn ở chế độ Testing sẽ khiến người dùng khác bị chặn
> `access_denied` khi đăng nhập.

## 7. OAuth verification + CASA (chỉ cần cho đường C)

Chỉ làm khi bạn thật sự muốn phát hành công khai.

- [ ] OAuth consent screen → **Publish app** (chuyển từ Testing sang In production).
- [ ] Chuẩn bị:
  - Privacy policy: đã có tại <https://otp-autofill-privacy.vercel.app> (nguồn `store/privacy-policy.html`).
  - Trang chủ ứng dụng mô tả chức năng (một trang HTML là đủ).
  - Video demo (YouTube unlisted) quay toàn bộ luồng OAuth: bấm đăng nhập → màn hình consent
    hiển thị đúng scope `gmail.readonly` → popup điền mã.
  - Giải trình vì sao cần restricted scope và vì sao không dùng scope hẹp hơn.
- [ ] **Verify domain** trong Google Cloud Console (Search Console): thêm property
      `otp-autofill-privacy.vercel.app`, xác minh bằng tệp HTML đặt trong `site/` rồi deploy lại.
- [ ] Nộp **OAuth verification** trong Cloud Console → chờ email của Google (2–8 tuần).
- [ ] **CASA Tier 2**: chọn self-scan (nếu đủ điều kiện) hoặc thuê lab được Google uỷ quyền.
      Nộp báo cáo, gia hạn hằng năm.
- [ ] Sau khi xác minh xong, quay lại store bấm resubmit nếu hồ sơ bị giữ.

## 8. Cập nhật phiên bản sau này

1. Sửa code → tăng `version` trong `manifest.json`.
2. `npm run build` (Chrome) và `npm run build:edge` (Edge).
3. CWS: item → **Package → Upload new package** → upload file `-chrome.zip` → submit.
4. Edge: extension → **Update → Upload new package** → upload file `-edge.zip` → submit.

Không đổi `key` trong `extension/manifest.json` và không xoá `keys/` — đổi khoá là đổi extension ID
của bản Chrome, mất toàn bộ người dùng hiện có và phải tạo OAuth client mới.
(Bản Edge không chứa `key` nên Edge tự sinh ID; ID đó không đổi khi cập nhật package.)

## 9. Checklist trước khi bấm Submit

- [ ] `manifest.json`: `version` mới (tăng so với bản đã nộp).
- [ ] `extension/config.js`: đã điền `clientId` + `clientSecret` thật (không còn `REPLACE_WITH_`).
- [ ] Google Cloud Console: Authorized redirect URI đúng `https://odkafeindiambcbpjgjclphcaipfdoen.chromiumapp.org/`.
- [ ] Zip **không** chứa `keys/`, `dist/`, file `.md`, `.map`.
- [ ] Đã thử cài từ chính tệp zip (giải nén ra thư mục tạm → Load unpacked) và chạy được.
- [ ] Không có `console.log` lộ token hoặc nội dung thư.
- [ ] Privacy policy URL mở được ở chế độ ẩn danh.
- [ ] Email liên hệ trong privacy policy là email thật.
- [ ] Ảnh screenshot không chứa mã OTP thật của bạn (dùng mã giả `123456`).
- [ ] Đã trả lời đủ bảng Data usage, không bỏ trống mục nào.
