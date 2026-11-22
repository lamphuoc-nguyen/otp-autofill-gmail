# Hồ sơ Chrome Web Store — Tiếng Việt

## Tên hiển thị (tối đa 45 ký tự)

```
OTP Autofill cho Gmail
```

## Mô tả ngắn (tối đa 132 ký tự)

```
Tự lấy mã OTP mới nhất trong Gmail của bạn và điền vào trang đang mở. Không máy chủ, không lưu mã.
```

## Danh mục

Productivity / Công cụ (Chrome Web Store) · Productivity (Edge Add-ons)

## Ngôn ngữ chính

Tiếng Việt

## Mô tả chi tiết

```
Bạn đang chờ mã xác nhận trong email? Bấm Alt+Shift+O — mã OTP mới nhất đã nằm trong ô nhập.

OTP Autofill cho Gmail đọc đúng những email vừa đến trong tài khoản Gmail của chính bạn, tách mã
xác thực và điền vào ô nhập trên trang đang mở. Không cần mở Gmail, không cần copy tay.

■ CÁCH DÙNG
1. Cài extension và đăng nhập bằng tài khoản Google của bạn (một lần duy nhất).
2. Bấm vào ô nhập mã trên trang web.
3. Bấm Alt+Shift+O hoặc icon extension.
4. Mã được điền tự động và đồng thời copy vào clipboard. Trang nào chặn điền tự động
   (trang hệ thống của trình duyệt, PDF, cửa hàng ứng dụng) thì chỉ cần Ctrl+V.

■ ĐIỂM ĐÁNG CHÚ Ý
• Nhận diện ô OTP thông minh: ưu tiên autocomplete="one-time-code", nhận cả dãy 6 ô nhập
  riêng lẻ, tìm được ô nằm trong shadow DOM và ô contenteditable của các framework hiện đại,
  bỏ qua ô email/mật khẩu/mã bưu chính/CVV/ô tìm kiếm.
• Hỗ trợ cả mã chữ-số (A1B2C3, X7K9P2), không chỉ 6 chữ số.
• Điền được cả với React/Vue: dùng native value setter + InputEvent nên state của trang
  cập nhật đúng, không chỉ hiện chữ trên màn hình.
• Tự chọn mã đúng: chấm điểm ứng viên, tránh nhầm năm (2026), giá tiền, mã giảm giá, số đơn hàng.
• Cửa sổ thời gian mặc định 5 phút, chỉnh được 1–60 phút trong Cài đặt.
• Tuỳ chọn chỉ tìm trong Hộp thư đến và thêm điều kiện tìm kiếm Gmail của riêng bạn.
• Có nút "Thử lấy mã ngay" trong Cài đặt để kiểm tra kết nối.

■ QUYỀN RIÊNG TƯ
• Không có máy chủ. Không có tài khoản dịch vụ. Không có nơi nào để dữ liệu của bạn đi tới.
• Chỉ xin một quyền Gmail duy nhất: gmail.readonly (chỉ đọc).
• Nội dung thư và mã OTP chỉ được xử lý trong bộ nhớ, không lưu ra đĩa, không ghi log,
  không gửi cho nhà phát triển hay bên thứ ba.
• Dữ liệu lưu cục bộ duy nhất: địa chỉ email tài khoản và cài đặt của bạn.
• Đăng xuất trong extension là thu hồi token ngay; hoặc thu hồi tại myaccount.google.com/permissions.
• Chính sách đầy đủ: <https://otp-autofill-privacy.vercel.app>

■ GIỚI HẠN ĐÃ BIẾT
• Chỉ đọc thư trong khoảng thời gian bạn đặt (mặc định 5 phút) — đây là lựa chọn thiết kế để
  giảm thiểu dữ liệu, không phải để đọc hộp thư của bạn.
• Hỗ trợ mã số 4–8 chữ số và mã chữ-số 6–8 ký tự (ví dụ A1B2C3). Chưa hỗ trợ mã có dấu
  phân cách kiểu ABC-123456.
• Không đọc được ô nằm trong closed shadow root (giới hạn bảo mật của trình duyệt).
• Trang hệ thống (chrome://, edge://, Chrome Web Store, trình xem PDF) không cho extension thao
  tác — mã vẫn được copy sẵn để bạn dán.
• Cần kết nối mạng để gọi Gmail API.

■ KHÔNG LÀM GÌ
Không đọc thư ngoài khoảng thời gian đã đặt. Không gửi, không xoá, không sửa thư. Không theo dõi
lịch sử duyệt web. Không chèn quảng cáo. Không tải mã từ xa.
```

## Từ khoá tìm kiếm (không phải trường bắt buộc)

```
otp, mã xác thực, gmail, autofill, điền tự động, 2fa, one-time code, xác minh
```

## Ghi chú cho người đánh giá (Reviewer notes)

Điền vào ô "Notes for reviewers" khi nộp:

```
Cách kiểm tra nhanh (không cần tài khoản trả phí, không cần tài khoản dùng chung):
1. Cài extension, bấm icon, chọn "Đăng nhập bằng Google" bằng tài khoản test của chính reviewer.
   Extension dùng OAuth chuẩn (launchWebAuthFlow + PKCE) nên chỉ cần quyền gmail.readonly
   trên tài khoản đang đăng nhập — không có tài khoản demo, không có mật khẩu nào chia sẻ.
2. Mở https://example.com và thêm vào trang một ô nhập: <input autocomplete="one-time-code">
3. Gửi một email tới chính tài khoản test với nội dung: "Mã xác thực của bạn là 123456"
4. Trong vòng 5 phút, bấm Alt+Shift+O. Mã 123456 được điền vào ô và copy vào clipboard.

Trang demo không nằm trong gói nộp; cách kiểm tra nhanh nhất là tạo ô nhập ở bước 2 ở trên
(chỉ cần một dòng HTML trong DevTools console).

Extension không có máy chủ. Toàn bộ xử lý diễn ra cục bộ; dữ liệu duy nhất gửi đi là yêu cầu
tới gmail.googleapis.com kèm OAuth token của chính người dùng.

Chính sách quyền riêng tư: <https://otp-autofill-privacy.vercel.app>
```

## Tài nguyên hình ảnh cần chuẩn bị

Sinh sẵn bằng `npm run assets` → thư mục `store/assets/`:

| Tài nguyên | Kích thước | File | Bắt buộc |
|---|---|---|---|
| Store logo (Edge) | 300×300 PNG | `store/assets/logo-300x300.png` | Có |
| Icon cửa hàng (Chrome) | 128×128 PNG | `store/assets/icon-128x128.png` | Có |
| Small promo tile | 440×280 PNG | `store/assets/promo-440x280.png` | Khuyến nghị (Chrome + Edge) |
| Ảnh chụp màn hình | 1280×800 (Edge) hoặc 1280×800 / 640×480 | `store/assets/screenshots/*.png` (tự sinh bằng `npm run shots`) + ảnh popup thật | Có, tối thiểu 1 |
| Marquee promo | 1400×560 PNG | — | Không bắt buộc |
