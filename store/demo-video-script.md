# Script quay demo video cho Google OAuth verification

Yêu cầu của Google (bắt buộc, nếu thiếu sẽ bị reject):

- Video **phải ở trên YouTube, để chế độ Unlisted** (không public).
- Quay **bằng tiếng Anh**.
- Phải thấy **đúng app đang submit** (tên + logo giống hệt).
- Phải thấy **toàn bộ màn hình OAuth Consent** (đặt ngôn ngữ **English** ở góc dưới trái) với
  **đúng scope** đang xin (`gmail.readonly`).
- Thanh địa chỉ phải hiện **client ID**:
  `https://accounts.google.com/o/oauth2/v2/auth?client_id=542113066943-flrjlc3l3mgpct1vuhm8u4g7fk9r66ks.apps.googleusercontent.com...`
- Phải demo **tính năng dùng scope đó**: đọc thư → lấy OTP → điền vào ô nhập.
- Thời lượng 2–4 phút là đủ.

---

## Kịch bản (quay theo thứ tự)

### 0. Chuẩn bị (trước khi quay)

1. Cài extension bản mới nhất (`dist/otp-autofill-gmail-2.0.1-edge.zip` → Edge Add-ons, hoặc
   load unpacked `extension/` cho bản local).
2. Mở 1 tab trống, vào **DevTools → Console**, chạy:
   ```js
   document.body.insertAdjacentHTML("beforeend", '<input id="otp" autocomplete="one-time-code" style="font-size:24px;padding:12px">');
   ```
   → sẽ có ô nhập mã trên trang.
3. Gửi email tới **chính tài khoản Gmail đang định dùng để quay** với nội dung:
   ```
   Mã xác thực của bạn là 123456
   ```
4. **Sign out** extension trước khi quay (để video thấy trọn luồng đăng nhập).

### 1. Giới thiệu (10 giây)

- Quay màn hình extension popup: hiện nút **“Đăng nhập bằng Google”** (nút trắng có logo G).
- Nói (tiếng Anh): *"This is OTP Autofill for Gmail. It reads the most recent one-time password
  from your own Gmail account and fills it into the verification-code field of the page you are
  viewing. It has no server, no analytics and no advertising."*

### 2. Bấm đăng nhập → Google Consent Screen (phần quan trọng nhất)

- Bấm **“Đăng nhập bằng Google”** → trình duyệt mở tab OAuth của Google.
- **Zoom vào thanh địa chỉ** để thấy rõ `client_id=542113066943-flrjlc3l3mgpct1vuhm8u4g7fk9r66ks.apps.googleusercontent.com`
  (kéo dài thanh địa chỉ hoặc chụp màn hình zoom).
- Đảm bảo **ngôn ngữ English** ở góc dưới trái của màn hình consent.
- Để camera/quay thấy **toàn bộ consent screen**: app name = `OTP Autofill for Gmail`, logo, và
  mục scope chỉ ghi `https://www.googleapis.com/auth/gmail.readonly` (Read your Gmail messages).
- Nói: *"The extension asks for a single read-only scope for Gmail. It needs message content
  because the verification code can be in the message body, not only in the subject. It never
  modifies, sends or deletes mail."*
- Bấm **Continue → Allow**.

### 3. Quay về extension: chứng minh tính năng dùng scope

- Quay lại popup → hiện **email tài khoản** đang đăng nhập.
- Bấm **“Lấy & điền mã OTP”** (hoặc nhấn `Alt+Shift+O`).
- Quay sang tab có ô nhập → **mã 123456 tự động xuất hiện** trong ô.
- Nói: *"The extension read the newest message from the signed-in Gmail account, extracted the
  one-time password 123456 and typed it into the verification-code field. The code is processed in
  memory only — nothing is stored or sent to the developer."*

### 4. Đăng xuất & thu hồi quyền (10 giây)

- Bấm **Đăng xuất** trong popup → hiện trở lại nút “Đăng nhập bằng Google”.
- (Tuỳ chọn) mở <https://myaccount.google.com/permissions> để cho thấy quyền có thể thu hồi.

### 5. Upload

- Upload YouTube → **Unlisted** → dán link vào ô *YouTube link* trong Verification Center.

---

## Lỗi thường gặp → cách tránh

| Lỗi reviewer hay gặp | Cách tránh |
|---|---|
| Video không thấy client ID trên thanh địa chỉ | Zoom thanh địa ch�ề / chụp riêng màn hình consent |
| Consent screen không trùng app name | Đặt lại App name trong Branding **trước khi quay** |
| Scope trong video ≠ scope khai | Quay lại sau khi khai `gmail.readonly` ở Data Access |
| Consent screen bằng tiếng Việt | Bấm **English** ở góc dưới trái của consent screen |
| Không thấy tính năng dùng scope | Bắt buộc có cảnh mã **được điền vào ô** trên trang |
| Video public | Phải **Unlisted** |
