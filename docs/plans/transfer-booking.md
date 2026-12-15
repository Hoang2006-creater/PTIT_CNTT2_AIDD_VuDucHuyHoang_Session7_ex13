# Kế hoạch triển khai: Chuyển lịch cho đồng nghiệp

Kế hoạch thực hiện theo đặc tả tại `docs/specs/transfer-booking.md`. Toàn bộ triển khai gồm **5 task nhỏ**, làm lần lượt từng task và tự kiểm ngay sau mỗi task.

> **Quy tắc bắt buộc:** Spec và Plan phải được duyệt và **commit trước** khi bắt đầu viết code ở Task 1.

---

## 1. Danh sách file dự kiến đụng tới

| STT | File | Vai trò thay đổi |
|---|---|---|
| 1 | `server/index.js` | Thêm hằng số danh sách đồng nghiệp hợp lệ, hàm kiểm tra lịch đã bắt đầu, và endpoint `PATCH /api/bookings/:id/transfer` (chạy trong transaction). |
| 2 | `src/MyBookings.jsx` | Thêm nút `Chuyển lịch`, giao diện chọn đồng nghiệp (`Hà`, `Linh`, `Minh`), bước hỏi xác nhận (`Chắc chắn chuyển` / `Giữ lại`), thông báo thành công `Đã chuyển lịch cho [Tên đồng nghiệp]` và hiển thị lỗi tiếng Việt. |
| 3 | `src/styles.css` | Bổ sung style gọn cho khung chuyển lịch trong thẻ và thông báo thành công, đảm bảo nút chính `#b3121b`, bo góc `8px`. |

---

## 2. Kế hoạch từng task (làm lần lượt & tự kiểm từng task)

### Task 1 — Viết helper kiểm tra thời gian & danh sách đồng nghiệp ở backend
- **File:** `server/index.js`
- **Công việc:**
  - Khai báo `ALLOWED_COLLEAGUES = ['Hà', 'Linh', 'Minh']`.
  - Viết hàm `hasBookingStarted(date, startTime)` so sánh mốc bắt đầu cuộc họp theo giờ địa phương với `new Date()`.
- **Tự kiểm sau Task 1:**
  - Kiểm tra cú pháp file với `node --check server/index.js`.
  - Xác nhận logic `hasBookingStarted` trả `true` cho lịch quá khứ (`2026-12-14 09:00`) và `false` cho lịch tương lai (`2026-12-15 14:00`).

### Task 2 — Xây dựng endpoint `PATCH /api/bookings/:id/transfer`
- **File:** `server/index.js`
- **Công việc:**
  - Parse JSON an toàn, kiểm tra `currentOwner` và `targetOwner`.
  - Kiểm tra lần lượt:
    1. `targetOwner` nằm trong `ALLOWED_COLLEAGUES` (`400`).
    2. `targetOwner !== currentOwner` (`400`).
    3. Lịch tồn tại và `cancelled_at IS NULL` (`404`).
    4. `existing.owner === currentOwner` (`403`).
    5. `!hasBookingStarted(existing.date, existing.start_time)` (`409`).
    6. Người nhận không có lịch chưa hủy trùng giờ trong cùng ngày ở bất kỳ phòng nào (`409`).
  - Mở `BEGIN` transaction:
    - `UPDATE bookings SET cancelled_at = ? WHERE id = ? AND cancelled_at IS NULL`.
    - `INSERT INTO bookings (room_id, owner, title, date, start_time, end_time) VALUES (...)` với `owner = targetOwner`.
    - `COMMIT` (gặp lỗi thì `ROLLBACK`).
  - Trả về `200 { ok: true, booking }`.
- **Tự kiểm sau Task 2:**
  - Khởi động server tạm và test API bằng HTTP request (trong cùng lệnh kiểm thử) cho đủ các case: thiếu dữ liệu (`400`), chuyển cho chính mình (`400`), lịch của người khác (`403`), lịch đã hủy (`404`), lịch đã bắt đầu (`409`), người nhận trùng giờ khác phòng (`409`), và chuyển thành công (`200`).
  - Chạy `npm run show:bookings` (và truy vấn `bookings` trong SQLite) để xác nhận dòng cũ có `cancelled_at` khác rỗng và dòng mới thuộc `targetOwner` giữ nguyên phòng/giờ/tiêu đề.

### Task 3 — Thêm giao diện chuyển lịch & bước xác nhận tại `MyBookings`
- **File:** `src/MyBookings.jsx`
- **Công việc:**
  - Khai báo `COLLEAGUES = ['Hà', 'Linh', 'Minh']` và `CURRENT_OWNER = 'Nam'`.
  - Thêm state quản lý thẻ đang mở chuyển lịch (`transferringId`), đồng nghiệp đang chọn (`transferTarget`), trạng thái đang gửi (`submittingTransferId`), lỗi chuyển (`transferError`) và thông báo thành công (`successMessage`).
  - Trên mỗi thẻ lịch:
    - Thêm nút phụ `Chuyển lịch` cạnh `Đổi giờ` và `Hủy lịch`.
    - Khi mở chuyển lịch, đóng chế độ `Đổi giờ` / `Hủy lịch` đang mở; hiển thị dropdown chọn `Hà`, `Linh`, `Minh`, dòng hỏi xác nhận, nút chính `Chắc chắn chuyển` và nút phụ `Giữ lại`.
    - Khi bấm `Chắc chắn chuyển`: gọi `PATCH /api/bookings/:id/transfer` với `{ currentOwner: 'Nam', targetOwner }`.
    - Thành công: bỏ lịch khỏi danh sách hiện tại, đóng khung chuyển, hiển thị `Đã chuyển lịch cho ${transferTarget}`.
    - Thất bại: hiển thị thông báo lỗi tiếng Việt ngay trong thẻ, giữ nguyên lịch.
- **Tự kiểm sau Task 3:**
  - Chạy `npm run build` để đảm bảo không lỗi cú pháp/import React.

### Task 4 — Hoàn thiện style thẻ chuyển lịch & thông báo
- **File:** `src/styles.css`
- **Công việc:**
  - Thêm style cho `.booking-transfer-form`, `.transfer-confirm-text`, `.success-banner` đồng bộ với `.booking-edit-form` hiện có.
  - Đảm bảo nút chính dùng `.btn-primary` (`#b3121b`, bo góc `8px`) và bố cục dạng thẻ gọn gàng.
- **Tự kiểm sau Task 4:**
  - Chạy `npm run build` và rà soát lại các lớp CSS trong `src/styles.css`.

### Task 5 — Kiểm thử đầu cuối & lập bảng đối chiếu tiêu chí
- **File:** Không sửa code mới (trừ khi phát hiện lỗi cần khắc phục).
- **Công việc:**
  - Kiểm thử toàn bộ **AC1 → AC8** trên ứng dụng thật (giao diện + API + SQLite `npm run show:bookings`).
  - Lập bảng đối chiếu `Tiêu chí trong spec | Đã bấm gì | Kết quả | Chỗ lệch và cách xử lý`.
  - Hoàn thiện `ai-log.md` và chuẩn bị thư mục `PTIT_CNTT2_AIDD_Session07_Ex13/`.
