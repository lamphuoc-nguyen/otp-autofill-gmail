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

**Extension có thu thập dữ liệu người dùng không?** → Có.

Các loại dữ liệu cần khai:

| Loại trong form | Chọn | Ghi chú |
|---|---|---|
| Personally identifiable information | Có (email address) | Chỉ email tài khoản đang đăng nhập, lưu cục bộ |
| Authentication information | Có | OAuth token do trình duyệt quản lý, không do extension lưu |
| Personal communications | Có | Nội dung thư, chỉ xử lý trong bộ nhớ, không lưu |
| Health, financial, location, web history, user activity | Không | — |

Ba cam kết bắt buộc — chọn hết:

- [x] Không bán hoặc chuyển dữ liệu người dùng cho bên thứ ba ngoài các trường hợp được phê duyệt.
- [x] Không dùng hoặc chuyển dữ liệu cho mục đích không liên quan tới mục đích duy nhất.
- [x] Không dùng hoặc chuyển dữ liệu để xác định khả năng tín dụng.

## 6. Câu trả lời cho Edge Add-ons

- **Mục đích duy nhất:** như mục 1.
- **Dữ liệu thu thập:** địa chỉ email tài khoản, nội dung thư trong cửa sổ thời gian đã đặt (chỉ trong bộ nhớ).
- **Lưu trữ:** cục bộ, `chrome.storage.local`; không có backend.
- **Chia sẻ với bên thứ ba:** không.
- **Chính sách quyền riêng tư:** URL công khai của `store/privacy-policy.html`.
