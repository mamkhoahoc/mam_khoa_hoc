# Bật bảng xếp hạng chung và leo rank cho Thách đấu

Làm một lần, mất khoảng 10 phút. Apps Script **cũ** (đang nhận kết quả làm bài) **giữ nguyên, không sửa gì**. Bạn tạo thêm một Apps Script **mới, riêng** cho xếp hạng.

## Đã cài bản trước rồi? Cập nhật lên bản mới (giữ nguyên dữ liệu)
Bản mới nhất (bản 3, 23/12/2026): có **mã đổi thiết bị**, **lên lớp vẫn giữ rank** và **không chia mùa** (điểm cộng dồn mãi). Dữ liệu cũ trong các trang TranDau, OnTap, DoiMay giữ nguyên, không cần xóa; mã đổi thiết bị đã phát ở bản trước vẫn dùng được.
1. Mở bảng tính xếp hạng → **Tiện ích mở rộng → Apps Script**.
2. Trong `Code.gs`: bấm vào trong vùng mã, chọn hết (Ctrl+A), xóa, rồi dán **toàn bộ** nội dung `XepHang.gs` mới. Bấm **Lưu**.
3. Bấm **Triển khai → Quản lý các lần triển khai** (Deploy → Manage deployments) → biểu tượng **bút chì** → ô **Phiên bản** chọn **Phiên bản mới** (New version) → **Triển khai**.
4. Link giữ nguyên nên **không phải sửa index.html**. Chỉ cần đưa index.html và thư mục huy-hieu bản mới lên web.
5. Kiểm tra: mở link ứng dụng web, thấy `{"ok":true,"app":"mkh-xep-hang"}` là xong. Trang **DoiMay** sẽ tự xuất hiện khi có em lấy mã đổi thiết bị đầu tiên.

Lưu ý: không chọn "Tùy chọn triển khai mới" (New deployment) khi cập nhật, vì cách đó tạo ra link mới và phải dán lại vào web.

---

# Cài lần đầu

## Bước 1. Tạo bảng tính mới
1. Vào https://sheets.new (đăng nhập đúng tài khoản Google của bạn).
2. Đặt tên, ví dụ **Mầm Khoa Học – Xếp hạng thách đấu**.

## Bước 2. Dán mã Apps Script
1. Trong bảng tính vừa tạo, bấm menu **Tiện ích mở rộng → Apps Script** (tiếng Anh: Extensions → Apps Script).
2. Xóa hết nội dung có sẵn trong tệp `Code.gs`.
3. Mở tệp `XepHang.gs` (cùng thư mục với hướng dẫn này), chép **toàn bộ** rồi dán vào `Code.gs`.
4. Bấm biểu tượng **Lưu** (hình đĩa mềm).

## Bước 3. Triển khai thành ứng dụng web
1. Bấm nút xanh **Triển khai → Tùy chọn triển khai mới** (Deploy → New deployment).
2. Bấm hình bánh răng cạnh "Chọn loại" → chọn **Ứng dụng web** (Web app).
3. Điền:
   - **Thực thi dưới dạng**: *Tôi* (Execute as: Me)
   - **Người có quyền truy cập**: *Bất kỳ ai* (Who has access: Anyone)
4. Bấm **Triển khai**. Lần đầu Google hỏi cấp quyền: chọn tài khoản → **Nâng cao** → **Đi tới … (không an toàn)** → **Cho phép**. (Đây là mã của chính bạn nên Google cảnh báo như vậy là bình thường.)
5. Chép đường link **URL ứng dụng web** (dạng `https://script.google.com/macros/s/…/exec`).

## Bước 4. Dán link vào web
1. Mở `index.html`, tìm dòng `RANK_URL: ""` ở gần đầu tệp (ngay dưới dòng `API_URL`).
2. Dán link vào giữa hai dấu ngoặc kép: `RANK_URL: "https://script.google.com/macros/s/…/exec"`.
3. Lưu, rồi đưa `index.html` và thư mục `huy-hieu` lên web như mọi lần.

## Kiểm tra
- Mở link ứng dụng web trên trình duyệt: thấy `{"ok":true,"app":"mkh-xep-hang"}` là chạy.
- Vào mục **Thách đấu** trên web: thấy khung **Hạng của em** (học sinh mới sẽ ở hạng Đồng, 0 điểm).
- Sau trận đầu tiên, bảng tính có thêm 2 trang **TranDau** (kết quả trận) và **OnTap** (bạn nào đã tự ôn phần hổng).

## Lưu ý
- **Nếu sau này sửa mã Apps Script**: vào **Triển khai → Quản lý các lần triển khai → biểu tượng bút chì → Phiên bản: Phiên bản mới → Triển khai**. Làm vậy thì link giữ nguyên, không phải dán lại vào web.
- **Lên lớp mới**: em chỉ cần sửa lớp ở trang chủ, rank giữ nguyên. Lên khối mới thì sau trận đầu tiên ở khối mới, em vào bảng xếp hạng của khối đó với số điểm đang có.
- **Đổi điện thoại**: rank gắn với máy em đang dùng (cùng họ tên, trường). Ở máy cũ vào **Thách đấu → Đổi điện thoại / máy tính → Lấy mã đổi thiết bị**, ở máy mới nhập đúng họ tên, trường (lớp có thể là lớp mới) và mã đó, bấm **Nhận rank về máy này**. Mã dùng 1 lần, hết hạn sau 24 giờ. Không có mã thì máy mới leo lại từ đầu. Các mã lưu ở trang **DoiMay**. Nếu em mất hẳn máy cũ nên không lấy được mã thì em phải leo lại từ đầu; muốn chuyển giúp trường hợp đặc biệt, thầy cô nhắn Claude hỗ trợ.
- **Muốn đổi luật tính điểm** (số điểm mỗi mức, mốc lên hạng, số trận tối đa mỗi ngày…): sửa các con số ở phần "LUẬT LEO RANK" đầu tệp `XepHang.gs`. Điểm của mọi em được tính lại từ đầu theo luật mới.
- **Xóa một kết quả gian lận**: xóa dòng đó trong trang **TranDau**. Điểm rank tự tính lại sau khoảng 1 phút.
- Muốn **bắt đầu lại từ đầu** (ví dụ sau buổi chạy thử): xóa hai trang TranDau và OnTap, hệ thống tự tạo lại.
