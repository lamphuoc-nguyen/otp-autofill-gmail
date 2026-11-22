/**
 * MẪU CẤU HÌNH OAuth.
 *
 * Sao chép tệp này thành `extension/config.js` rồi điền 2 giá trị thật:
 *
 *     Copy-Item extension\config.example.js extension\config.js
 *
 * `config.js` KHÔNG được commit (đã có trong .gitignore) vì chứa client secret.
 * `config.js` vẫn được đóng vào tệp .zip khi build — điều này là bình thường,
 * vì extension cài trên máy người dùng buộc phải có client ID/secret để đăng nhập.
 *
 * Tạo OAuth client loại "Web application" trong Google Cloud Console
 * (Credentials → Create credentials → OAuth client ID → Web application),
 * rồi thêm Authorized redirect URI:
 *
 *     https://odkafeindiambcbpjgjclphcaipfdoen.chromiumapp.org/
 *
 * (chính là giá trị chrome.identity.getRedirectURL() của extension)
 *
 * Vì sao không dùng client loại "Chrome Extension":
 * Microsoft Edge KHÔNG hỗ trợ chrome.identity.getAuthToken, nên extension
 * dùng chrome.identity.launchWebAuthFlow + PKCE để chạy được trên cả Chrome
 * và Edge. Luồng này cần client_id + client_secret của client "Web application".
 */
self.OTP_CONFIG = {
  clientId: "REPLACE_WITH_WEB_CLIENT_ID.apps.googleusercontent.com",
  clientSecret: "REPLACE_WITH_WEB_CLIENT_SECRET"
};
