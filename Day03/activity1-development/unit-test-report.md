# Unit Test Report — TASK-02: Patient Waiting List Registration & Self-Service Management

> **Bước:** Bước 3 — AI-Assisted Unit Testing (Activity 1, Day 3)  
> **File kiểm thử:** `tests/waitingList.unit.test.js`  
> **Framework:** Node.js built-in test runner (`node:test` + `node:assert/strict`) — không thêm dependency runtime (`Nguyên tắc II`).

---

## 1. Các Scenarios đã kiểm thử & Ánh xạ Business Rules / AC

| # | Test Scenario | US / AC / BR liên quan | Expected Behavior | Dependency được mock |
|---|---|---|---|---|
| 1 | Đăng ký danh sách chờ thành công khi bác sĩ hết slot trống | `US-01`, `AC-01.1`, `BR#1`, `Q10` | Tạo bản ghi `status = 'waiting'`, lấy `specializationId` từ DB bác sĩ, trả DTO **không có** trường `priority`. | `doctorRepository`, `slotRepository`, `waitingListRepository`, `nowProvider` |
| 2 | Bác sĩ vẫn còn slot trống trong ngày `preferredDate` | `AC-01.2`, `BR#7` | Không gọi `waitingListRepository.create()`, trả `{ created: false, redirect: true, availableSlots }`. | `slotRepository`, `waitingListRepository` |
| 3 | Bệnh nhân đã có đăng ký chờ hoạt động cho cùng bác sĩ & ngày | `AC-01.3` | Từ chối với `HTTP 409 Conflict` và thông báo tiếng Việt. | `waitingListRepository.findActiveDuplicate` |
| 4 | Race condition 2 request đồng thời va vào unique index PostgreSQL (`23505`) | `AC-01.3`, `Nguyên tắc V` | Bắt lỗi `error.code === '23505'`, chuyển thành `HTTP 409`, không lộ thông báo SQL/constraint gốc. | `waitingListRepository.create` |
| 5 | `preferredDate` trong quá khứ (`2026-12-01`) hoặc ngày không tồn tại (`2026-02-31`) | `AC-01.4` | Từ chối với `HTTP 400 Bad Request`. | `nowProvider` |
| 6 | `doctorId` không tồn tại | `AC-01.4` | Từ chối với `HTTP 404 Not Found`. | `doctorRepository.findById` |
| 7 | `replaceAppointmentId`: hợp lệ / thuộc bệnh nhân khác / đã bị hủy | `AC-01.4`, `BR#9`, `Q9` | Hợp lệ -> lưu `replaceAppointmentId`; sai chủ sở hữu -> `HTTP 403`; trạng thái `cancelled` -> `HTTP 409`. | `appointmentRepository.findById` |
| 8 | Xem danh sách chờ cá nhân (`listMyWaitingList`) | `US-04`, `Q10`, `R-SEC-01` | Trả về đúng bản ghi của bệnh nhân và ẩn trường `priority`. | `waitingListRepository.listByPatient` |
| 9 | Bệnh nhân hủy bản ghi chờ `waiting` của chính mình | `US-05`, `BR#9` | Gọi `cancelWaitingById(id, patientId)`, trả về bản ghi `status = 'cancelled'` (ẩn `priority`). | `waitingListRepository` |
| 10 | Bệnh nhân A cố hủy bản ghi chờ của bệnh nhân B | `US-05`, `BR#9`, `R-SEC-01` | Từ chối với `HTTP 403 Forbidden` tại tầng Service. | `waitingListRepository.findById` |
| 11 | Hủy bản ghi đang `offered` hoặc xảy ra race condition khi cập nhật có điều kiện | `US-05`, `Nguyên tắc V` | Từ chối với `HTTP 409 Conflict`. | `waitingListRepository.findById`, `cancelWaitingById` |

---

## 2. Tóm tắt phạm vi kiểm thử

- **Tổng số test cases:** 11 test cases (tập trung kiểm tra hành vi nghiệp vụ của `waitingListService`, không kiểm tra chi tiết cài đặt nội bộ).
- **Bao phủ Acceptance Criteria của `TASK-02`:** 4/4 AC của `US-01` (`AC-01.1` → `AC-01.4`), `US-04`, `US-05`, cùng các quy tắc bảo mật `BR#9`, `Q10` và an toàn đồng thời `Nguyên tắc V`.

---

## 3. Các trường hợp chưa được bao phủ ở tầng Unit Test (chuyển sang Integration / QA)

1. **Thực thi SQL thực tế trên PostgreSQL 16:** Kiểm chứng DDL trong `src/db/migrate.js`, khóa ngoại (`FK`) và partial unique index `one_active_waitlist_per_patient_doctor_date` dưới tải đồng thời thật (cần 2 HTTP request song song tới PostgreSQL — thuộc phạm vi Integration Test ở Activity 2).
2. **Tích hợp Express Middleware & Routing:** Kiểm chứng end-to-end `demoAuth` (401), `requireRole("patient")` (403 khi `staff` gọi endpoint bệnh nhân) và mã trạng thái HTTP 200 vs 201 trên `src/routes/waitingList.routes.js`.
3. **Regression 14 test cũ (`tests/api.test.js`):** Cần chạy trên môi trường có Node.js 20 + PostgreSQL 16 để xác nhận xanh 14/14.

---

## 4. Hạn chế môi trường thực thi cục bộ

> **Lưu ý quan trọng:** Máy trạm hiện tại chưa cài đặt `Node.js` và `Docker/PostgreSQL` trong `PATH`, do đó chưa thể chạy trực tiếp lệnh `node --test tests/waitingList.unit.test.js` trong phiên này. Toàn bộ mã nguồn và test đã được rà soát tĩnh nghiêm ngặt (cú pháp, đường dẫn `require`, hợp đồng tham số và edge cases) và sẵn sàng chạy ngay bằng lệnh:
> ```bash
> node --test tests/waitingList.unit.test.js
> ```
> trên môi trường có Node.js >= 20.
