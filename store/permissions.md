# Khai báo quyền, mục đích duy nhất & bảng hỏi dữ liệu

Dùng để dán vào form nộp của Chrome Web Store và Edge Add-ons. Viết ngắn, cụ thể, đúng với code.

## 1. Mục đích duy nhất (single purpose)

```
Đọc mã OTP mới nhất trong tài khoản Gmail của chính người dùng và điền vào ô nhập mã trên trang
web đang mở. Không có chức năng nào khác.
```

## 2. Giải trình từng quyền (permission justification)

| Quyền | Vì sao cần | Nếu không có |
|---|---|---|
| `identity` | Mở cửa sổ đăng nhập Google (`launchWebAuthFlow`) và lấy redirect URL để nhận mã uỷ quyền. Không có cơ chế đăng nhập nào khác. | Không thể xác thực người dùng, không đọc được Gmail. |
| `activeTab` | Chỉ truy cập tab người dùng chủ động mở popup/phím tắt — đúng tab họ muốn điền mã. Không xin quyền trên mọi trang. | Không chèn được mã vào trang. |
| `scripting` | Chèn một hàm duy nhất (`fillOtpOnPage`) vào tab đang mở để đặt giá trị vào ô OTP và phát sự kiện input/change. | Không điền được mã. |
| `clipboardWrite` | Copy mã vào clipboard làm phương án dự phòng khi trang chặn chèn script (trang hệ thống, PDF, store). | Người dùng phải gõ tay mã. |
| `storage` | Lưu cục bộ cài đặt (thời gian tìm kiếm, bộ lọc) và email tài khoản. Không đồng bộ, không gửi đi. | Cài đặt mất sau mỗi lần đóng trình duyệt. |
| Host `https://gmail.googleapis.com/*` | Gọi Gmail API (`users.messages.list`, `users.messages.get`, `users.getProfile`) bằng token của người dùng. | Không đọc được thư. |
| Host `https://oauth2.googleapis.com/*` | Đổi mã uỷ quyền lấy access/refresh token, làm mới token, và thu hồi token khi người dùng bấm Đăng xuất. | Không đăng nhập được và token vẫn còn hiệu lực sau khi đăng xuất. |

## 3. Quyền Gmail (OAuth scope)

```
https://www.googleapis.com/auth/gmail.readonly
```

Giải trình:

```
Chỉ đọc. Extension dùng quyền này để liệt kê thư đến trong khoảng thời gian người dùng đặt
(mặc định 5 phút) và đọc nội dung để tách mã OTP. Không gửi, không sửa, không xoá thư.
```

## 4. Mã từ xa (remote code)

```
Không. Toàn bộ mã thực thi nằm trong gói extension. Không eval, không tải script từ mạng.
Dữ liệu duy nhất nhận từ mạng là phản hồi JSON của Gmail API.
```

## 5. Bảng hỏi "Data usage" của Chrome Web Store

**Câu hỏi:** "What user data do you plan to collect from users now or in the future?"

**Trả lời: KHÔNG chọn mục nào.**

Câu trả lời bằng lời (dùng cho ô "explanation", nếu có):

```
The extension does not transfer any user data off the user's device. It reads the user's own
Gmail messages through the Gmail API using the user's own OAuth token, within the time window
the user configured, and processes them in memory only. There is no developer server, no backend
database and no analytics, so the developer never sees message content, OTPs or email addresses.
The only network requests go to Google's own endpoints.
```

Lý do (rất quan trọng — khai sai có thể bị coi là vi phạm):
- Store định nghĩa *collection* = **truyền dữ liệu ra khỏi thiết bị người dùng tới server khác
  nơi dữ liệu vốn nằm**.
- Extension không có máy chủ, không analytics, không ghi log. Nội dung thư được đọc qua chính
  Gmail API của người dùng (dữ liệu vốn nằm ở Google) và chỉ xử lý trong bộ nhớ.
- Dữ liệu lưu cục bộ (email + cài đặt) không phải "collection" vì không rời thiết bị.

> Nếu form của bạn hỏi theo dạng *"data your extension **accesses**"* (không phải *"collects"*) thì
> tick thêm **Personal communications**, **Authentication information**,
> **Personally identifiable information**, kèm ghi chú "processed in memory only, never
> transmitted".

Ba cam kết bắt buộc — chọn hết:

- [x] Không bán hoặc chuyển dữ liệu người dùng cho bên thứ ba ngoài các trường hợp được phê duyệt.
- [x] Không dùng hoặc chuyển dữ liệu cho mục đích không liên quan tới mục đích duy nhất.
- [x] Không dùng hoặc chuyển dữ liệu để xác định khả năng tín dụng.

## 6. Câu trả lời cho Edge Add-ons (tiếng Anh — copy y nguyên)

### Single Purpose Description

```
Reads the most recent one-time password (OTP) from the signed-in user's own Gmail account through the Gmail API (read-only scope) and types it into the verification-code field of the page the user is currently viewing. The extension has no server, no analytics and no advertising. Message content and OTPs are processed in memory only, never written to disk, and never transmitted to the developer or any third party. The only network requests are to Google's own endpoints (accounts.google.com, oauth2.googleapis.com, gmail.googleapis.com), acting on the user's own Google account.
```

### Permission justification

| Quyền | Nội dung điền |
|---|---|
| `identity` | Used to open Google's OAuth sign-in page (chrome.identity.launchWebAuthFlow) and receive the authorization code, so the extension can obtain an access token for the user's own Gmail account. No other sign-in mechanism is available to a browser extension. |
| `activeTab` | Grants access only to the tab the user is currently viewing when they invoke the extension (popup or Alt+Shift+O) - exactly the page where they want the code entered. No background or broad access to all sites is requested. |
| `scripting` | Runs a single local function (fillOtpOnPage) in the active tab to locate the verification-code input and set its value, dispatching the input/change events the page expects so frameworks such as React or Vue keep their state in sync. The function is part of the package; no code is downloaded or executed from the network. |
| `clipboardWrite` | Copies the retrieved OTP to the clipboard so it can be pasted manually on pages that block script injection (browser internal pages, the PDF viewer, extension stores) and on unusual inputs that cannot be scripted. |
| `storage` | Stores the user's settings locally (lookback window, inbox-only filter, custom Gmail query) and the account email address shown in the popup. Everything is kept in chrome.storage.local on the user's device and is never synced or transmitted. |
| Host `https://gmail.googleapis.com/*` | Calls the Gmail API (users.messages.list, users.messages.get, users.getProfile) with the user's own OAuth token to list and read messages inside the lookback window the user configured and to display the signed-in account email address. |
| Host `https://oauth2.googleapis.com/*` | Exchanges the OAuth authorization code for an access/refresh token, refreshes expired access tokens and revokes the token when the user signs out. Requests go only to Google's OAuth token endpoint. |

### Remote code

```
No, I am not using remote code
```

### Data usage

- *What user data do you plan to collect…?* → **không chọn mục nào** (xem mục 5 để biết lý do)
- 3 ô cam kết → **tick cả 3**

### Privacy Policy URL

```
https://otp-autofill-privacy.vercel.app
```

### Notes for certification

```
Quick test (no paid account, no shared/demo login required):
1. Install the extension, click the icon, choose "Đăng nhập bằng Google" and sign in with the
   reviewer's own Google account. The extension uses standard OAuth (launchWebAuthFlow + PKCE)
   and only asks for gmail.readonly on the account that is signing in - there is no shared
   account and no password to hand over.

   IMPORTANT - Google may show an "unverified app" warning screen before the consent screen,
   because the OAuth app is published in production but is still going through Google's brand
   verification. Click "Advanced" and then "Proceed to <app name> (unsafe)" to continue - the
   app only requests read-only access to the reviewer's own Gmail account. If the reviewer
   account is added as a test user in the OAuth consent screen, no warning is shown at all.

2. Open any page and add one input in the DevTools console:
   document.body.insertAdjacentHTML("beforeend", '<input autocomplete="one-time-code">');
3. Send an email to that same account with the body: "Mã xác thực của bạn là 123456"
4. Within 5 minutes press Alt+Shift+O. The code 123456 is filled into the field and copied.

The extension has no server and no analytics. All processing is local; the only network traffic
is a request to Google's own endpoints carrying the user's own OAuth token. No message content,
no OTP and no email address is ever sent to the developer or to any third party.

Privacy policy: https://otp-autofill-privacy.vercel.app
Home page: https://otp-autofill-privacy.vercel.app/home/
```
