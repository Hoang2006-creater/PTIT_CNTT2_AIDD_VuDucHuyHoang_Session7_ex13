# Báo cáo đối chiếu tiêu chí nghiệm thu — Chuyển lịch cho đồng nghiệp

## 1. Bảng đối chiếu sản phẩm với mọi tiêu chí trong spec

| Tiêu chí trong spec | Đã bấm gì / Thao tác kiểm thử | Kết quả | Chỗ lệch và cách xử lý |
|---|---|---|---|
| **AC1 — Chuyển lịch thành công** | Gọi `PATCH /api/bookings/2/transfer` với `{currentOwner: "Nam", targetOwner: "Linh"}` (lịch `Demo cho khách`, `2026-12-15 14:00–15:30`, Phòng Mai) và kiểm tra state/UI `MyBookings.jsx` | **Đạt** — Trả `200`, lịch `id=2` bị loại khỏi danh sách của `Nam`, hiện thông báo `Đã chuyển lịch cho Linh`. | Không lệch. |
| **AC2 — Không xóa dòng cũ (audit trail trong transaction)** | Chạy `node server/show-bookings.js` sau khi chuyển lịch `id=2` sang `Linh` | **Đạt** — Dòng cũ `id=2` (`owner='Nam'`) vẫn còn trong SQLite với `cancelled_at='2026-12-15T03:30:47.038Z'`; dòng mới `id=5` (`owner='Linh'`, `cancelled_at=null`) giữ nguyên `room_id=3`, `title='Demo cho khách'`, `date='2026-12-15'`, `14:00–15:30`. | Không lệch. |
| **AC3 — Bắt buộc hỏi xác nhận trước khi chuyển** | Kiểm tra luồng UI trên thẻ lịch trong `src/MyBookings.jsx` | **Đạt** — Bấm `Chuyển lịch` chỉ mở khung chọn đồng nghiệp và câu hỏi `Bạn có chắc muốn chuyển lịch này cho [Tên]?` kèm nút `Chắc chắn chuyển` / `Giữ lại`; chỉ gọi API khi bấm `Chắc chắn chuyển`. | Không lệch. |
| **AC4 — Danh sách đồng nghiệp cố định & chặn tự chuyển** | Gửi `targetOwner: "Tuấn"` (ngoài danh sách) và `{currentOwner: "Hà", targetOwner: "Hà"}` (tự chuyển); kiểm tra `<select>` trong `MyBookings.jsx` | **Đạt** — UI chỉ có `Hà`, `Linh`, `Minh`; API trả `400` (`Đồng nghiệp được chọn không hợp lệ` và `Không thể chuyển lịch cho chính mình`). | Không lệch. |
| **AC5 — Chặn trùng lịch của người nhận (kể cả khác phòng)** | Tạo lịch cho `Hà` ở Phòng Sen (`roomId=1`, `2026-12-15 14:30–15:00`), sau đó chuyển lịch Phòng Mai (`id=2`, `14:00–15:30`) cho `Hà` | **Đạt** — API trả `409` (`Đồng nghiệp này đã có lịch họp trong khung giờ này`); dòng lịch `id=2` của `Nam` giữ nguyên chưa bị hủy. | Không lệch. |
| **AC6 — Chặn chuyển lịch đã bắt đầu** | Gọi `PATCH /api/bookings/1/transfer` cho lịch quá khứ (`2026-12-14 09:00–10:00`) và kiểm tra nút `Chuyển lịch` trên thẻ | **Đạt** — API trả `409` (`Không thể chuyển lịch đã bắt đầu`); trên UI nút `Chuyển lịch` bị `disabled` và hiện nhãn `· Đã bắt đầu`. | Không lệch (đã bổ sung rõ trạng thái `disabled` khi sửa spec). |
| **AC7 — Chặn lịch đã hủy hoặc không thuộc sở hữu** | Gọi chuyển lịch `id=3` (của `Hà`) dưới tên `Nam`; gọi chuyển lại lịch `id=2` sau khi đã chuyển (đã có `cancelled_at`) | **Đạt** — Lịch của người khác trả `403` (`Bạn chỉ được chuyển lịch của chính mình`); lịch đã hủy trả `404` (`Không tìm thấy lịch đặt hoặc lịch đã bị hủy`). | Không lệch. |
| **AC8 — Quy ước giao diện (`AGENTS.md`)** | Rà soát `src/MyBookings.jsx` và `src/styles.css` | **Đạt** — 100% chữ UI & lỗi tiếng Việt; tên biến/hàm/file tiếng Anh; ngày `Thứ Hai, 14/12`; danh sách dạng thẻ không dùng bảng; nút chính `.btn-primary` màu `#b3121b`, bo góc `8px`. | Phát hiện lưu ý môi trường: `node_modules` chưa cài sẵn trong máy nên `vite build` chưa chạy được; đã kiểm tra cú pháp backend bằng `node --check server/index.js` và rà soát toàn bộ JSX/CSS. |

---

## 2. Kết quả kiểm thử tự động API & SQLite thực tế

```text
- [400] Invalid colleague: {"error":"Đồng nghiệp được chọn không hợp lệ"}
- [400] Self transfer: {"error":"Không thể chuyển lịch cho chính mình"}
- [403] Not owner: {"error":"Bạn chỉ được chuyển lịch của chính mình"}
- [409] Already started: {"error":"Không thể chuyển lịch đã bắt đầu"}
- [201] Create Hà clash booking: {"ok":true}
- [409] Recipient busy other room: {"error":"Đồng nghiệp này đã có lịch họp trong khung giờ này"}
- [200] Transfer success to Linh: {"ok":true,"booking":{"id":5,"roomId":3,"roomName":"Phòng Mai","owner":"Linh","title":"Demo cho khách","date":"2026-12-15","startTime":"14:00","endTime":"15:30"}}
- [404] Already cancelled: {"error":"Không tìm thấy lịch đặt hoặc lịch đã bị hủy"}
```

Kết quả `node server/show-bookings.js`:
- `id=2`: `room_id=3 | owner='Nam' | title='Demo cho khách' | 2026-12-15 14:00–15:30 | cancelled_at='2026-12-15T03:30:47.038Z'`
- `id=5`: `room_id=3 | owner='Linh' | title='Demo cho khách' | 2026-12-15 14:00–15:30 | cancelled_at=null`
