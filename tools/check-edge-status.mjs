/**
 * Kiểm tra extension đã publish trên Edge Add-ons store chưa.
 *
 *   node tools/check-edge-status.mjs
 *   npm run check:edge
 *
 * Dùng đúng endpoint mà trang store công khai dùng để lấy chi tiết sản phẩm
 * (endpoint này chỉ trả về dữ liệu cho sản phẩm ĐÃ LÊN LIVE, nên:
 *   HTTP 200 = đã publish,  404 = vẫn đang review / chưa publish).
 *
 * Lưu ý: endpoint này KHÔNG cho biết trạng thái review (in review / rejected).
 * Trạng thái review chỉ xem được trong Partner Center:
 *   https://partner.microsoft.com/en-us/dashboard  -> Microsoft Edge Add-ons -> Products
 */

const CRX_ID = "jbdiladakfpkoomlllkcedclcalljpml"; // Edge CRX ID (Edge Add-ons)
const STORE_URL = `https://microsoftedge.microsoft.com/addons/detail/otp-autofill-for-gmail/${CRX_ID}`;

const url = `https://microsoftedge.microsoft.com/addons/getproductdetailsbycrxid/${CRX_ID}`;

console.log("CRX ID   : " + CRX_ID);
console.log("Store URL: " + STORE_URL);
console.log("");

let live = false;
try {
  const res = await fetch(url, {
    headers: {
      Referer: STORE_URL,
      Accept: "application/json,text/plain,*/*",
      "User-Agent": "Mozilla/5.0 OTPgetter-status-check"
    }
  });
  console.log("HTTP " + res.status + "  <- " + url);

  if (res.ok) {
    live = true;
    const j = await res.json();
    console.log("");
    console.log("=== DA PUBLISH TREN EDGE ADD-ONS ===");
    console.log("  Ten         : " + j.name);
    console.log("  Phien ban   : " + j.version);
    console.log("  Nguoi phat trien: " + j.developer);
    console.log("  So nguoi dung  : " + j.activeInstallCount);
    console.log("  Store ID    : " + j.storeProductId);
    console.log("  Cap nhat    : " + j.lastUpdateDate);
    console.log("");
    console.log("  " + STORE_URL);
  } else {
    console.log("");
    console.log("=== CHUA PUBLISH (HTTP " + res.status + ") ===");
    console.log("  -> San pham khong xuat hien tren store cong khai.");
    console.log("  -> Thuong nghia: van dang review, hoac bi reject, hoac chua Publish trong Partner Center.");
    console.log("  -> Kiem tra tai: https://partner.microsoft.com/en-us/dashboard");
  }
} catch (err) {
  console.log("LOI ket noi: " + err.message);
}

console.log("");
console.log("Luu y: trang store la SPA - mo URL store se hien 'khong tim thay' neu extension chua live.");
process.exit(live ? 0 : 1);
