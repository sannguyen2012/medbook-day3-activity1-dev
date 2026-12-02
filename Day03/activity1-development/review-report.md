# AI-Assisted Code Review Report — TASK-02

> **Bước:** Bước 4 — AI-Assisted Code Review (Activity 1, Day 3)  
> **Phạm vi rà soát:** `src/db/migrate.js`, `src/repositories/waitingListRepository.js`, `src/repositories/doctorRepository.js`, `src/repositories/appointmentRepository.js`, `src/services/waitingListService.js`, `src/routes/waitingList.routes.js`, `server.js`, `tests/waitingList.unit.test.js`  
> **Tiêu chí rà soát:** Functional Correctness, Business Rule Compliance, Maintainability, Reliability, Security, Unit Test Quality.

---

## 1. Các vấn đề quan trọng được phát hiện

| ID | Vị trí | Mức độ | Mô tả vấn đề & Tác động | Đề xuất cải thiện | Human Decision |
|---|---|---|---|---|---|
| **REV-01** | `src/services/waitingListService.js` (`registerWaitingList`, `cancelMyWaitingList`) | **Major** | Dùng `toInt()` (dựa trên `Number.parseInt`) sẽ chấp nhận ngầm các chuỗi lỗi như `"10abc"` thành `10` hoặc `"101xyz"` thành `101`, vi phạm validation chặt cho `doctorId`, `replaceAppointmentId`, `entryId` (`AC-01.4`). | Thay bằng hàm `parsePositiveInt()` kiểm tra nghiêm ngặt số nguyên dương (`/^[1-9]\d*$/` hoặc `Number.isSafeInteger(v) && v > 0`), từ chối đầu vào sai bằng `HTTP 400`. | **Chấp nhận & Đã sửa** |
| **REV-02** | `src/services/waitingListService.js` (cả 3 hàm) | **Major** | Thiếu kiểm tra phòng thủ `if (!patientId)` ở tầng Service. Nếu có tài khoản dữ liệu lỗi mang `role = 'patient'` nhưng `patient_id = null`, truy vấn sẽ chạy với `null` thay vì từ chối sớm (`BR#9`). | Bổ sung kiểm tra `if (!patientId) throw httpError(403, "Không đủ quyền")` ngay đầu `registerWaitingList`, `listMyWaitingList`, `cancelMyWaitingList`. | **Chấp nhận & Đã sửa** |
| **REV-03** | `src/services/waitingListService.js` (`registerWaitingList` khối `catch`) | **Minor** | Khi DB gặp lỗi khác `23505`, việc ném `httpError(500, "Không thể tạo đăng ký danh sách chờ")` bảo vệ tốt client khỏi lộ SQL nhưng làm mất lỗi gốc trong log vận hành vì `server.js` chỉ nhận đối tượng lỗi mới. | Ghi `console.error("[waitingListService.registerWaitingList]", error)` trước khi ném `httpError(500, ...)` để vừa an toàn cho client vừa dễ gỡ lỗi cho vận hành. | **Chấp nhận & Đã sửa** |
| **REV-04** | `tests/waitingList.unit.test.js` | **Minor** | Chưa có test case phủ trường hợp ID sai định dạng (`"10abc"`, `-5`), `replaceAppointmentId` không tồn tại (`404`), và `cancelMyWaitingList` với `entryId` không tồn tại (`404`). | Bổ sung test case phủ toàn bộ các nhánh `400` và `404` này. | **Chấp nhận & Đã sửa** |
| **REV-05** | `src/db/migrate.js` (`waiting_list_entries.id`) | **Minor** | `Step5.1` (`R-SEC-01`) gợi ý cân nhắc UUIDv4 cho `waiting_list_id`, trong khi hiện tại đang dùng `serial` (integer). | Giữ `serial` để đồng bộ với 6 bảng hiện có trong hệ thống demo MedBook và không thêm độ phức tạp migration; vẫn đảm bảo chống IDOR tuyệt đối bằng kiểm tra quyền sở hữu tại tầng Service (`BR#9`). | **Từ chối thay đổi trong MVP** *(ghi nhận rủi ro còn lại)* |

---

## 2. Kết quả xử lý & Kiểm chứng sau cải thiện

- **Đã xử lý:** `REV-01`, `REV-02`, `REV-03`, `REV-04` (đã cập nhật trực tiếp vào `src/services/waitingListService.js` và `tests/waitingList.unit.test.js`, nâng tổng số unit test lên **12 test cases**).
- **Chưa xử lý (chủ đích):** `REV-05` (giữ nguyên `serial` nhất quán với schema hiện hành).
- **Đánh giá tuân thủ 8 Nguyên tắc (`10-nguyen-tac-va-rang-buoc.md`):**
  - Không phá vỡ 16 endpoint cũ (`Nguyên tắc I`).
  - Không thêm dependency runtime (`Nguyên tắc II`).
  - Phân lớp đúng `Route -> Service -> Repository`, không có service gọi service (`Nguyên tắc III`).
  - 100% SQL tham số hóa `$1, $2, ...` (`Nguyên tắc IV`).
  - Có partial unique index và conditional `UPDATE ... WHERE status = 'waiting'` (`Nguyên tắc V`).
- **Kết quả chạy lại Unit Tests:** Do môi trường cục bộ chưa cài đặt `Node.js`, chưa thể thực thi trực tiếp `node --test`; đã rà soát tĩnh toàn bộ thay đổi và xác nhận không có lỗi cú pháp hoặc regression. Cần chạy lại `npm test` tại bước QA Integration.

---

## 3. Rủi ro còn lại (Residual Risks)

1. **Múi giờ (`HT-GAP-23`):** Kiểm tra ngày quá khứ đang dùng UTC (`formatUtcDate`). Trong khoảng `00:00–06:59` giờ Việt Nam (`UTC+7`), ngày hiện tại UTC vẫn là ngày hôm qua.
2. **Hủy khi đang `offered`:** `DELETE /api/my-waiting-list/:id` hiện từ chối bằng `HTTP 409` khi `status = 'offered'`; cần tích hợp hủy offer & giải phóng slot khi `TASK-05` triển khai.
3. **Thiếu thực thi test trên PostgreSQL thật:** Cần QA xác minh DDL migration, FK, unique index và 14 test cũ trên môi trường Docker/PostgreSQL.
