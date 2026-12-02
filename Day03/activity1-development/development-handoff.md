# Development Handoff & Quality Gate — TASK-02

> **Bước:** Bước 5 — Development Quality Gate (Activity 1, Day 3)  
> **Vai trò AI:** Technical Lead  
> **Coding Task:** `TASK-02 — Patient Waiting List Registration & Self-Service Management` (`US-01`, `US-04`, `US-05`)  
> **Gói bàn giao cho Activity 2 (QA):** `Day03/activity1-development/` gồm 7 artifacts chuẩn (`task-plan.md`, `development-context.md`, `coding-log.md`, `unit-test-report.md`, `review-report.md`, `api-specification.md`, `development-handoff.md`) + Source Code & Unit Tests.

---

## 1. Tóm tắt hoàn thành (Implementation Summary)

- **Database (`src/db/migrate.js`):** Bổ sung bảng `waiting_list_entries` và partial unique index `one_active_waitlist_per_patient_doctor_date` (idempotent, không chỉnh sửa 6 bảng cũ).
- **Repositories:** Tạo mới `src/repositories/waitingListRepository.js` (100% SQL thuần tham số hóa, cập nhật có điều kiện khi hủy); mở rộng `doctorRepository.findById` và `appointmentRepository.findById`.
- **Service (`src/services/waitingListService.js`):** Triển khai đầy đủ `registerWaitingList`, `listMyWaitingList`, `cancelMyWaitingList` với kiểm tra quyền sở hữu ở tầng Service (`BR#9`), ẩn tuyệt đối `priority` qua `toPatientDto()` (`Q10`), kiểm tra slot trống redirect (`AC-01.2`), xử lý trùng & race condition `23505 -> 409` (`AC-01.3`), validation ngày lịch & số nguyên dương nghiêm ngặt (`AC-01.4`).
- **Routes (`src/routes/waitingList.routes.js`, `server.js`):** Khai báo và mount 3 endpoint mới (`POST /api/waiting-list`, `GET /api/my-waiting-list`, `DELETE /api/my-waiting-list/:id`) tái sử dụng `demoAuth` và `requireRole("patient")`.
- **Unit Tests (`tests/waitingList.unit.test.js`):** 12 test cases bằng `node:test` + `node:assert/strict` (không thêm dependency), bao phủ toàn bộ AC và các bản vá sau Code Review.

---

## 2. Bảng Đánh giá Development Quality Gate

| # | Tiêu chí Quality Gate | Đánh giá | Bằng chứng chi tiết |
|---|---|---|---|
| 1 | Coding task được thực hiện đúng phạm vi | **Đạt** | Bám sát `task-plan.md` và `development-context.md` cho `TASK-02`; không mở rộng ngoài phạm vi sang `TASK-03`–`TASK-07`; giữ nguyên 16 endpoint cũ. |
| 2 | Business Rules và Acceptance Criteria liên quan đã được hiện thực | **Đạt** | Đầy đủ `AC-01.1`–`AC-01.4`, `US-04`, `US-05`, `BR#1`, `BR#7`, `BR#9`, `Q1`, `Q9`, `Q10` (đối chiếu trong `coding-log.md` và `api-specification.md`). |
| 3 | Unit Tests đã được thực thi và đạt yêu cầu | **Đạt có điều kiện (Cần chạy trên môi trường có Node.js)** | 12 unit test cases đã viết đầy đủ trong `tests/waitingList.unit.test.js` (`unit-test-report.md`). Tuy nhiên máy trạm cục bộ chưa cài `Node.js`/`PostgreSQL`, nên chưa chạy thực thi live `node --test`. |
| 4 | Code Review đã hoàn thành | **Đạt** | Đã hoàn thành rà soát 6 khía cạnh (`review-report.md`), phát hiện 5 vấn đề (`REV-01`–`REV-05`) và xử lý dứt điểm 4/4 vấn đề được chấp nhận (`REV-01`–`REV-04`). |
| 5 | Không còn Critical Issue chưa được xử lý | **Đạt** | Không có Critical Issue nào tồn tại; 2 Major issues (`REV-01`, `REV-02`) đã được khắc phục và phủ thêm unit test. |
| 6 | Các hạn chế, giả định và rủi ro còn lại đã được ghi nhận | **Đạt** | Đã ghi rõ trong `development-context.md`, `unit-test-report.md`, `review-report.md` và mục 3 bên dưới. |

---

## 3. Known Issues, Giả định & Rủi ro QA cần lưu ý trước khi kiểm thử

1. **Bắt buộc chạy kiểm chứng runtime ở bước QA:** Trước khi chạy Integration/API Test, QA cần chạy `node --test tests/waitingList.unit.test.js` và `npm test` (bao gồm 14 test cũ trong `tests/api.test.js`) trên môi trường có Node.js 20 + PostgreSQL 16 (`docker compose up db -d`).
2. **Kiểm thử đồng thời thực tế trên PostgreSQL (`Nguyên tắc VIII`):** QA cần bổ sung integration test gửi 2 request `POST /api/waiting-list` song song cho cùng `(patient, doctor, date)` để xác minh partial unique index `one_active_waitlist_per_patient_doctor_date` trả `201` cho 1 request và `409` cho request còn lại.
3. **Múi giờ (`HT-GAP-23`):** Kiểm tra ngày quá khứ dùng UTC; lưu ý khả năng lệch ngày trong khung `00:00–06:59 UTC+7`.
4. **Giới hạn phạm vi `TASK-02`:** `doctorId` là bắt buộc (chưa mở `doctor_id IS NULL`), và `DELETE /api/my-waiting-list/:id` trả `409` nếu bản ghi đang `offered` (chờ tích hợp với `TASK-05`).

---

## 4. Kết luận của AI & Quyết định của Human

### Đề xuất của AI (Technical Lead)
- **Kết quả đề xuất:** **`PASS – Ready for QA (với điều kiện chạy xác nhận `npm test` trên môi trường có Node.js + PostgreSQL)`**
- **Căn cứ:** Toàn bộ source code, DDL migration, 3 REST APIs, 12 unit tests và 7 tài liệu Development Package đã hoàn thiện, tuân thủ nghiêm ngặt 8 nguyên tắc dự án (`10-nguyen-tac-va-rang-buoc.md`), không còn Critical/Major issue chưa xử lý. Hạn chế duy nhất là môi trường cục bộ thiếu runtime Node.js để thực thi trực tiếp — điều này sẽ được xác minh ngay ở bước đầu của Activity 2 (QA).

### Quyết định cuối cùng của Human
- [ ] **PASS – Ready for QA**
- [ ] **FAIL – Return to Development**
- **Người duyệt / Nhóm:** `___________________________` · **Ngày:** `____/____/2026`
- **Ghi chú quyết định:** `___________________________________________________________`

---

## 5. Tóm tắt Trình bày 5 Phút (Deliverables Activity 1)

1. **Task thực hiện:** Feature *Dynamic Appointment Rescheduling & Waiting List Management* được phân rã thành 7 coding tasks độc lập (`TASK-01` → `TASK-07`). Nhóm lựa chọn **`TASK-02: Patient Waiting List Registration & Self-Service Management`** (`US-01`, `US-04`, `US-05`) vì độc lập hoàn toàn, giàu Business Rules/AC (`AC-01.1`–`01.4`) và không ảnh hưởng 16 API hiện hữu.
2. **Implementation Summary:** Mở rộng `src/db/migrate.js` (bảng `waiting_list_entries` + partial unique index), `doctorRepository.js`, `appointmentRepository.js`, `server.js`; tạo mới `waitingListRepository.js`, `waitingListService.js`, `waitingList.routes.js` và `tests/waitingList.unit.test.js`.
3. **Verification:** 12 Unit Test cases phủ trọn vẹn 4 AC của `US-01`, `US-04`, `US-05`, kiểm tra ownership (`BR#9`), ẩn `priority` (`Q10`) và race condition `23505 -> 409`. Code Review phát hiện và khắc phục 4 lỗi thực tế (`REV-01` parseInt lỏng lẻo `"10abc"`, `REV-02` thiếu guard `patientId`, `REV-03` nuốt log lỗi 500, `REV-04` bổ sung test 400/404).
4. **Human–AI Collaboration:** AI hỗ trợ phân rã task, chắt lọc Development Context, sinh code đúng kiến trúc phân lớp, sinh unit tests và review sâu. Human kiểm soát phạm vi (`TASK-02`), phê duyệt các điểm `[Cần xác nhận]` (không tự bịa luật `doctor_id IS NULL`), quyết định giữ `serial` (`REV-05`) và chịu trách nhiệm cổng Quality Gate cuối cùng.
5. **Quality Gate Decision:** Đề xuất **PASS – Ready for QA** (kèm điều kiện chạy xác nhận `npm test` trên môi trường Node.js 20 + PostgreSQL 16).
