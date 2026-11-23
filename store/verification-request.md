# Nội dung nộp Google OAuth verification (copy-paste)

Các khối dưới đây dùng cho trang **Verification Center → Prepare for verification**
(Google Auth Platform → <https://console.cloud.google.com/auth/verification?project=542113066943>).

---

## 1. BẮT BUỘC: khai scope trong "Data Access" (làm trước tiên)

Hiện **Data access summary: "No rows to display"** → nghĩa là project **chưa khai scope nào**
trong consent screen. Hệ quả:

- Google sẽ hiện màn hình *"unverified app"* cho mọi người dùng (vì extension gửi scope
  `gmail.readonly` mà consent screen chưa khai).
- Hồ sơ verification không có dữ liệu để reviewer duyệt → review sẽ bị từ chối.

Cách làm:

1. <https://console.cloud.google.com/auth/scopes?project=542113066943> (Google Auth Platform →
   **Data Access**)
2. **Add or remove scopes** → lọc "Gmail API" → tick
   `https://www.googleapis.com/auth/gmail.readonly` → **Update**
3. Nhập **User-facing description** cho scope:
   ```
   Reads recent messages from the signed-in user's own Gmail account to extract a one-time
   password (OTP) and fill it into the verification-code field of the page the user is viewing.
   ```
4. **Save**.

Sau đó Data access summary phải hiện 1 dòng: `Gmail API — https://www.googleapis.com/auth/gmail.readonly`.

---

## 2. Đổi App name trong Branding

Hiện tên trên consent screen là **"OTP getter extension"** → đổi thành **`OTP Autofill for Gmail`**
(khớp tên store listing).

Branding → App name → `OTP Autofill for Gmail` → Save → Verify branding → Publish branding.

> Nếu lần verify sau Google báo tên vi phạm trademark, dùng **`OTP Autofill`** (tên store listing
> vẫn giữ `OTP Autofill for Gmail`).

---

## 3. Appeal reasons (nếu muốn kêu gọi thay vì chờ 24h)

Google báo: *"The website of your home page URL … is not registered to you"*. Property Search Console
đã Verified bằng đúng account Owner, nên có thể appeal kèm bằng chứng.

- **Reason for appeal**: `The finding is incorrect`
- **Explanation**:

```
Domain ownership was verified through Google Search Console using HTML file verification on
23 November 2026, with the account pn65885@gmail.com, which is the Project Owner of Google Cloud
project 542113066943 (the project that owns this OAuth client). Two URL-prefix properties are
verified for the same owner: https://otp-autofill-privacy.vercel.app/ and
https://otp-autofill-privacy.vercel.app/home/ . The homepage is publicly accessible (HTTP 200,
no login required, no redirect) and is served from a Vercel project owned by the developer, whose
domain is used for the app's homepage and privacy policy only. As the error message states, our
systems may need up to 24 hours to sync the newly verified property, so please re-check.
```

---

## 4. Verification Questionnaire — trả lời trung thực

| Câu hỏi | Trả lời |
|---|---|
| Is your application for personal use only? | **No** |
| Is your application for Internal use only? | **No** |
| Is your application for Development/Testing/Staging use only? | **No** (extension đã publish công khai trên Microsoft Edge Add-ons) |
| Is your application a Gmail SMTP Plugin only for use by WordPress Site Admin(s)? | **No** |
| 2 ô acknowledge | **Tick cả 2** |

---

## 5. Additional info (ô 1000 ký tự)

```
Google Cloud project number: 542113066943. OAuth client type: Web application (used by a browser
extension via chrome.identity.launchWebAuthFlow + PKCE; redirect URI
https://<extension-id>.chromiumapp.org/). The extension is published on Microsoft Edge Add-ons
(Store ID 0RDCKFX0NG40, CRX ID jbdiladakfpkoomlllkcedclcalljpml).

Why gmail.readonly is the narrowest sufficient scope: the one-time password may appear in the
message body, not only in the subject line, so metadata-only scopes cannot be used. The extension
requests only this one scope and never modifies, sends or deletes mail.

How to test: install the extension, click the toolbar icon, choose "Dang nhap bang Google" and
sign in with your own Google account. The consent screen requests only gmail.readonly. The
extension then reads messages received in the last 5 minutes, extracts the OTP and fills it into
the verification-code input of the current page (and copies it to the clipboard). There is no
shared account and no password to hand over.

No developer server, no backend database and no analytics: message content and OTPs are processed
in memory only and are never transmitted to the developer or any third party. The developer never
sees message content, OTPs or email addresses.

Home page: https://otp-autofill-privacy.vercel.app/home/
Privacy policy: https://otp-autofill-privacy.vercel.app/
```

---

## 6. Demo video (bắt buộc nếu muốn verification data-access pass)

Script quay: `store/demo-video-script.md`. Video phải **Unlisted** trên YouTube, cần hiện rõ:

1. Tên app trên consent screen khớp `OTP Autofill for Gmail`.
2. Thanh địa chỉ hiện đúng **client ID** (`...-flrjlc3l3mgpct1vuhm8u4g7fk9r66ks.apps.googleusercontent.com`).
3. **Toàn bộ màn hình consent** (đặt ngôn ngữ **English** ở góc dưới trái) với đúng scope
   `gmail.readonly`.
4. Luồng sau khi cấp quyền: extension đọc thư mới → tách OTP → điền vào ô nhập trên trang.

> **Lưu ý CASA:** vì `gmail.readonly` là *restricted scope*, Google sẽ yêu cầu **Cloud App
> Security Assessment (CASA)** — đánh giá độc lập cho từng OAuth project, recertify hằng năm.
> Đây là lý do đường "publish luôn" (In Production + unverified) vẫn là lựa chọn hợp lý khi chưa
> cần hơn 100 người dùng.
