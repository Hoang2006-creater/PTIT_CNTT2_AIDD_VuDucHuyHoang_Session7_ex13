# Nhật ký giao việc

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào |
|---|---|---|---|
| 1 | Gửi yêu cầu bài toán Ex13 (`[Sáng tạo] Một tính năng của bạn, từ ý tưởng đến đã kiểm`: đi trọn 4 bước hỏi đáp ≥ 5 câu, spec, plan sửa ít nhất 1 chỗ, commit spec & plan trước code, làm từng task, đối chiếu tiêu chí). | Agent đề xuất tính năng **Chuyển lịch cho đồng nghiệp** trên `starter-booking-app` và đặt **6 câu hỏi làm rõ** xoay quanh 4 tình huống có nhiều cách xử lý (chuyển ngay vs chờ đồng ý, hủy mềm + tạo mới vs update owner, chọn đồng nghiệp cố định vs nhập tự do, chặn trùng lịch khác phòng vs bỏ qua). | Đối chiếu với yêu cầu đề bài: đủ ≥ 5 câu hỏi, ≥ 3 tình huống có nhiều cách xử lý, không dùng dịch vụ trả phí, chưa viết code. |
| 2 | Chốt 6 quy tắc nghiệp vụ (1A chuyển ngay, 2A hủy dòng cũ `cancelled_at` + tạo dòng mới trong transaction, 3A danh sách `Hà, Linh, Minh` không tự chuyển, 4A chặn trùng giờ kể cả khác phòng, 5 xác nhận không ghi chú, 6 biến mất khỏi Lịch của tôi + thông báo `Đã chuyển lịch cho [Tên]`) cùng 4 điều kiện bổ sung (chỉ chuyển của mình, không chuyển lịch đã hủy/đã bắt đầu, thất bại giữ nguyên, giữ nguyên phòng/giờ/nội dung); yêu cầu chưa viết code khi spec & plan chưa duyệt và commit. | Agent viết bản nháp đầu tiên cho `docs/specs/transfer-booking.md` và `docs/plans/transfer-booking.md`, gợi ý 2 điểm có thể chỉnh sửa trước khi commit spec + plan. | Đọc lại spec và plan, đối chiếu từng quy tắc đã chốt và quy ước trong `AGENTS.md`. |
| 3 | `Nộp cho tôi lên https://github.com/Hoang2006-creater/PTIT_CNTT2_AIDD_VuDucHuyHoang_Session7_ex13` | Agent sửa bổ sung cả spec (làm rõ nút `Chuyển lịch` bị `disabled` với lịch đã bắt đầu) và plan (bổ sung bước kiểm tra DB bằng `npm run show:bookings`), **commit spec + plan trước** (`e30fb5e`), sau đó triển khai lần lượt backend (`server/index.js`) → tự kiểm 8 kịch bản API + audit SQLite → triển khai UI & CSS (`src/MyBookings.jsx`, `src/styles.css`) → commit code (`f8dde04`), lập bảng đối chiếu tiêu chí, đóng gói `PTIT_CNTT2_AIDD_Session07_Ex13/` và đẩy lên GitHub. | Kiểm tra lịch sử commit (`spec + plan` nằm trước commit code), kiểm tra kết quả chạy test 8 case API (`400/403/404/409/200`) và bảng SQLite từ `node server/show-bookings.js`, rà soát `src/MyBookings.jsx` và `src/styles.css`. |

## 2. Quyết định đã chốt

| Tình huống | Bạn chọn | Lý do |
|---|---|---|
| Chuyển ngay vs. Chờ đồng nghiệp đồng ý | **Chuyển ngay sau khi xác nhận** (1A) | Gọn, kiểm thử trực tiếp được trên ứng dụng hiện có (chưa có hệ thống đăng nhập nhiều tài khoản). |
| Cách lưu DB khi chuyển lịch | **Hủy mềm dòng cũ (`cancelled_at`) + thêm dòng mới trong 1 transaction** (2A) | Tuân thủ đúng quy ước "không xóa dòng lịch đặt" trong `AGENTS.md` và đảm bảo không mất lịch nếu có lỗi. |
| Cách chọn người nhận lịch | **Danh sách cố định `Hà`, `Linh`, `Minh`**, chặn chuyển cho chính mình (3A) | Phù hợp dữ liệu hiện có (chưa có bảng `users`), tránh lỗi nhập sai tên. |
| Đồng nghiệp đã bận trùng giờ ở phòng khác | **Chặn chuyển và báo lỗi tiếng Việt** (4A) | Tránh tình trạng một người bị trùng 2 cuộc họp cùng lúc. |
| Xác nhận & ghi chú | **Bắt buộc hỏi xác nhận**, không thêm ô ghi chú (5) | Tránh bấm nhầm chuyển lịch nhưng giữ giao diện tối giản. |
| Lịch đã bắt đầu trên giao diện | **Vô hiệu hóa nút `Chuyển lịch` + backend vẫn chặn `409`** | Chặn sớm lỗi thao tác trên UI đồng thời bảo vệ tính toàn vẹn ở tầng API. |

## 3. Một chỗ agent làm lệch, làm thiếu hoặc tự đoán

- **Lệch / phát sinh gì:**
  1. Ở bước kiểm thử tự động `npm run build`, môi trường Windows chặn thực thi `npm.ps1` (ExecutionPolicy) và thư mục dự án chưa cài `node_modules` nên không chạy được `vite build`.
  2. Khi chạy script kiểm thử API trên Windows, lệnh xóa file `server/data.db` ngay sau `server.kill()` báo `EBUSY` do tiến trình server đóng bất đồng bộ.
- **Phát hiện bằng cách nào:** Quan sát trực tiếp đầu ra dòng lệnh khi agent chạy bước tự kiểm Task 2 và Task 4.
- **Đã xử lý và kiểm lại ra sao:**
  - Với backend: dùng `node --check server/index.js` và chạy script test thực tế gọi trực tiếp HTTP `PATCH /api/bookings/:id/transfer` kiểm đủ 8 tình huống (`400`, `403`, `404`, `409`, `200`) + chạy `node server/show-bookings.js` xác nhận bản ghi cũ có `cancelled_at` và bản ghi mới thuộc `Linh`.
  - Với frontend: rà soát toàn bộ mã nguồn `src/MyBookings.jsx` và `src/styles.css` (bao gồm ghi đè `.booking-transfer-form .btn-secondary` để nút `Giữ lại` không bị dính màu đỏ của `form button`).
  - Ghi nhận trung thực trong báo cáo đối chiếu để người dùng chạy `npm install && npm run build` kiểm tra thêm nếu cần.
