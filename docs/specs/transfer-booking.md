# Đặc tả tính năng: Chuyển lịch cho đồng nghiệp

## 1. Mục tiêu & bối cảnh

Trong ứng dụng đặt phòng họp (`starter-booking-app`), người dùng hiện có thể xem lịch đặt của mình tại màn hình **Lịch của tôi**, đổi giờ hoặc hủy lịch. Khi người đặt bận đột xuất nhưng cuộc họp vẫn cần diễn ra tại phòng và khung giờ đó, họ cần **chuyển lịch cho đồng nghiệp** thay vì hủy rồi nhờ đồng nghiệp đặt lại (tránh mất phòng).

---

## 2. Quy tắc nghiệp vụ đã chốt

| # | Tình huống | Quy tắc chốt |
|---|---|---|
| 1 | Xác nhận phía người nhận | **Chuyển ngay lập tức** sau khi người chuyển xác nhận, không cần đồng nghiệp đồng ý. |
| 2 | Cách lưu dữ liệu (không xóa dòng) | **Hủy dòng cũ bằng `cancelled_at` và chèn dòng mới** với `owner` là đồng nghiệp nhận; thực hiện trong **cùng một transaction** để đảm bảo không mất lịch nếu có lỗi. |
| 3 | Chọn đồng nghiệp nhận lịch | Chọn từ danh sách cố định gồm **`Hà`, `Linh`, `Minh`**. Chặn chuyển cho chính mình. |
| 4 | Đồng nghiệp bận trùng giờ | **Chặn chuyển** nếu người nhận đã có lịch họp chưa hủy trùng khung giờ (bất kể cùng phòng hay phòng khác), trả lỗi tiếng Việt. |
| 5 | Xác nhận & ghi chú | **Bắt buộc hỏi xác nhận** trước khi chuyển. Không có ô nhập lý do hay ghi chú. |
| 6 | Kết quả trên giao diện | Lịch đã chuyển **biến mất khỏi "Lịch của tôi"** của người chuyển và hiện thông báo **`Đã chuyển lịch cho [Tên đồng nghiệp]`**. |

### Quy tắc bổ sung bắt buộc
- **Quyền sở hữu:** Chỉ được chuyển lịch thuộc sở hữu của người đang thao tác (`owner` khớp với `currentOwner`).
- **Trạng thái & thời gian:** Không được chuyển lịch **đã hủy** (`cancelled_at IS NOT NULL`) hoặc **đã bắt đầu** (`date + start_time <= thời điểm hiện tại`).
- **Toàn vẹn dữ liệu:** Nếu chuyển thất bại vì bất kỳ lý do nào, lịch ban đầu phải được giữ nguyên (chưa bị ghi `cancelled_at`).
- **Bất biến thông tin cuộc họp:** Khi chuyển, giữ nguyên `room_id`, `title`, `date`, `start_time`, `end_time` — chỉ thay đổi `owner`.

---

## 3. Phạm vi

### 3.1. Có làm (In-scope)
- Endpoint `PATCH /api/bookings/:id/transfer` (và/hoặc `GET /api/colleagues` nếu cần) dùng dữ liệu SQLite hiện có (`bookings`, `rooms`).
- Thao tác **Chuyển lịch** trên từng thẻ lịch đặt trong màn hình `Lịch của tôi` (`src/MyBookings.jsx`), gồm chọn đồng nghiệp (`Hà`, `Linh`, `Minh`) và bước hỏi xác nhận (`Chắc chắn chuyển` / `Giữ lại`).
- Kiểm tra đầy đủ điều kiện ở cả backend và hiển thị thông báo lỗi/thành công bằng tiếng Việt trên giao diện.

### 3.2. Không làm (Out-of-scope)
- Không làm quy trình chờ đồng nghiệp duyệt/từ chối nhận lịch.
- Không thêm bảng `users`, đăng nhập, phân quyền hay quản lý danh sách nhân sự động.
- Không cho sửa phòng, ngày giờ hoặc tiêu đề trong lúc chuyển lịch.
- Không thêm ô lý do/ghi chú và không gửi email/tin nhắn thật.
- Không làm màn hình lịch sử các lịch đã chuyển.

---

## 4. Thiết kế dữ liệu & giao dịch (SQLite)

Không cần thêm bảng mới; dùng nguyên bảng `bookings` hiện có trong `server/db.js`:
- Dòng lịch cũ: cập nhật `cancelled_at = new Date().toISOString()` với điều kiện `id = ? AND cancelled_at IS NULL`.
- Dòng lịch mới: chèn bản ghi mới với `(room_id, owner, title, date, start_time, end_time)` giữ nguyên từ dòng cũ, riêng `owner = targetOwner`, `cancelled_at = NULL`.
- Toàn bộ cập nhật + chèn mới chạy trong `BEGIN` ... `COMMIT` (gặp lỗi thì `ROLLBACK`).

> **Quy ước thời gian so sánh "đã bắt đầu":**
> Dữ liệu `date` lưu `YYYY-MM-DD`, `start_time` lưu `HH:MM`. Chuyển sang mốc thời gian giờ địa phương `new Date(year, month - 1, day, hour, minute)` và so với `new Date()`: nếu `bookingStart <= now` thì coi là **đã bắt đầu** và từ chối chuyển.

---

## 5. Thiết kế API

### `PATCH /api/bookings/:id/transfer`
- **Request body (JSON):**
  ```json
  {
    "currentOwner": "Nam",
    "targetOwner": "Hà"
  }
  ```
- **Danh sách đồng nghiệp hợp lệ (backend):** `['Hà', 'Linh', 'Minh']` (kiểm tra rõ ở server, không chỉ tin phía client).
- **Thứ tự kiểm tra & mã lỗi (tiếng Việt):**
  1. JSON không hợp lệ hoặc thiếu `currentOwner` / `targetOwner` → `400 { "error": "Thông tin chưa hợp lệ" }`.
  2. `targetOwner` không nằm trong danh sách `['Hà', 'Linh', 'Minh']` → `400 { "error": "Đồng nghiệp được chọn không hợp lệ" }`.
  3. `targetOwner === currentOwner` → `400 { "error": "Không thể chuyển lịch cho chính mình" }`.
  4. Không tìm thấy lịch hoặc lịch đã hủy (`cancelled_at IS NOT NULL`) → `404 { "error": "Không tìm thấy lịch đặt hoặc lịch đã bị hủy" }`.
  5. `existing.owner !== currentOwner` → `403 { "error": "Bạn chỉ được chuyển lịch của chính mình" }`.
  6. Lịch đã bắt đầu (`bookingStart <= now`) → `409 { "error": "Không thể chuyển lịch đã bắt đầu" }`.
  7. Người nhận (`targetOwner`) đã có lịch chưa hủy trùng khung giờ trong cùng ngày (`owner = ? AND date = ? AND cancelled_at IS NULL AND id != ? AND start_time < ? AND end_time > ?`, bất kể phòng nào) → `409 { "error": "Đồng nghiệp này đã có lịch họp trong khung giờ này" }`.
  8. Thực thi transaction: hủy mềm dòng cũ (`cancelled_at = now`) + chèn dòng mới cho `targetOwner`.
- **Response thành công (`200`):**
  ```json
  {
    "ok": true,
    "booking": {
      "id": 4,
      "roomId": 3,
      "roomName": "Phòng Mai",
      "owner": "Hà",
      "title": "Demo cho khách",
      "date": "2026-12-15",
      "startTime": "14:00",
      "endTime": "15:30"
    }
  }
  ```

---

## 6. Thiết kế giao diện (`src/MyBookings.jsx` & `src/styles.css`)

Tuân thủ quy ước `AGENTS.md`:
- Toàn bộ nhãn, nút và thông báo lỗi bằng **tiếng Việt**; tên biến, hàm, file bằng **tiếng Anh**.
- **Nút chính màu `#b3121b`, bo góc `8px`**.
- **Ngày hiển thị dạng `Thứ Hai, 14/12`**, trình bày bằng **thẻ**, không dùng bảng.

### Luồng tương tác trên mỗi thẻ lịch đặt
1. Tại khu vực nút hành động của thẻ lịch đặt, ngoài `Đổi giờ` và `Hủy lịch`, thêm nút phụ **`Chuyển lịch`**.
   - Nếu lịch đã bắt đầu (`bookingStart <= now`), hiển thị nút `Chuyển lịch` ở trạng thái vô hiệu hóa (`disabled`) kèm chú thích `Đã bắt đầu`, đồng thời backend vẫn kiểm tra và chặn `409` nếu gọi trực tiếp API.
   - Nếu mở `Chuyển lịch` trên một thẻ, tự động đóng trạng thái `Đổi giờ` / `Hủy lịch` đang mở (nếu có).
2. Khi bấm **`Chuyển lịch`**, ngay trong thẻ hiện vùng chọn đồng nghiệp:
   - Nhãn: `Chuyển cho` + ô chọn `<select>` gồm: `Hà`, `Linh`, `Minh`.
   - Bước xác nhận: câu hỏi `Bạn có chắc muốn chuyển lịch này cho [Tên đồng nghiệp]?` kèm nút chính **`Chắc chắn chuyển`** (`#b3121b`, bo góc `8px`) và nút phụ **`Giữ lại`**.
   - Nếu API trả lỗi (trùng giờ của đồng nghiệp, lịch đã bắt đầu, v.v.), hiển thị thông báo lỗi tiếng Việt ngay trong thẻ; lịch ban đầu vẫn giữ nguyên.
3. Khi chuyển thành công:
   - Xóa thẻ lịch đó khỏi danh sách hiển thị của `Lịch của tôi`.
   - Hiển thị thông báo thành công phía trên danh sách: **`Đã chuyển lịch cho [Tên đồng nghiệp]`**.

---

## 7. Tiêu chí nghiệm thu (Acceptance Criteria)

- [ ] **AC1 — Chuyển lịch thành công:** Chuyển lịch tương lai thuộc sở hữu `Nam` cho `Hà` (khi `Hà` không trùng giờ) → lịch biến mất khỏi `Lịch của tôi`, hiện thông báo `Đã chuyển lịch cho Hà`.
- [ ] **AC2 — Không xóa dòng cũ (audit trail):** Kiểm tra bảng `bookings` trong SQLite thấy dòng cũ của `Nam` vẫn tồn tại với `cancelled_at` khác rỗng, và có dòng mới với `owner = 'Hà'` giữ nguyên `room_id`, `title`, `date`, `start_time`, `end_time`.
- [ ] **AC3 — Bắt buộc xác nhận:** Bấm `Chuyển lịch` chưa thực hiện chuyển ngay; phải bấm `Chắc chắn chuyển` mới gọi API, bấm `Giữ lại` thì đóng khung và không thay đổi dữ liệu.
- [ ] **AC4 — Danh sách đồng nghiệp & chặn chuyển cho chính mình:** Giao diện chỉ cho chọn `Hà`, `Linh`, `Minh`; API từ chối (`400`) nếu gửi `targetOwner = 'Nam'` hoặc tên ngoài danh sách.
- [ ] **AC5 — Chặn trùng lịch của người nhận (kể cả khác phòng):** Nếu người nhận đã có lịch họp trùng khung giờ ở phòng khác, API trả `409` với thông báo tiếng Việt và lịch ban đầu của `Nam` vẫn giữ nguyên.
- [ ] **AC6 — Chặn chuyển lịch đã bắt đầu:** Thử chuyển lịch có thời gian bắt đầu ở quá khứ (VD: `2026-12-14 09:00`) → API trả `409` (`Không thể chuyển lịch đã bắt đầu`), lịch cũ giữ nguyên.
- [ ] **AC7 — Chặn chuyển lịch đã hủy hoặc không phải của mình:** Gọi API với lịch đã hủy (`404`) hoặc lịch của người khác (`403`) đều bị từ chối và không làm thay đổi DB.
- [ ] **AC8 — Quy ước giao diện (`AGENTS.md`):** Chữ tiếng Việt, dạng thẻ, ngày `Thứ Hai, 14/12`, nút chính `#b3121b` bo góc `8px`.
