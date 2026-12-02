# Bài Trình Bày 5 Phút — Activity 1: AI-Assisted Development (MedBook Waiting List)

> **Thời lượng:** 5 phút (chia 5 phần rõ ràng, mỗi phần ~1 phút)  
> **Đối tượng nghe:** Giảng viên, các nhóm khác & nhóm QA (Activity 2)  
> **Tính năng:** *Dynamic Appointment Rescheduling & Waiting List Management* (`TASK-02`)  
> **Tài liệu nguồn:** `Day03/activity1-development/` (`task-plan.md`, `development-context.md`, `coding-log.md`, `unit-test-report.md`, `review-report.md`, `api-specification.md`, `development-handoff.md`)

---

## 1. Task thực hiện (~1 phút)
**Câu hỏi:** *User Story được phân rã thành những task nào và nhóm đã chọn task nào?*

### Phân rã Feature thành 7 Coding Tasks độc lập
Dựa trên Architecture Blueprint (Day 2), nhóm phân rã toàn bộ tính năng thành **7 coding tasks** theo thứ tự phụ thuộc:
1. **`TASK-01`**: Database Schema Foundation & Slot `reserved` Extension (`BR#3`, `BR#7`, `Q7`)
2. **`TASK-02`** *(ĐƯỢC CHỌN)*: **Patient Waiting List Registration & Self-Service Management** (`US-01`: `AC-01.1`–`01.4`, `US-04`, `US-05`)
3. **`TASK-03`**: Staff Waiting List Management & Priority Triage (`US-07`, `US-08`)
4. **`TASK-04`**: Slot Release Hook & Matching Candidate Engine (`US-06`)
5. **`TASK-05`**: Offer Lifecycle, Atomic Accept & Decline APIs (`US-03`)
6. **`TASK-06`**: Outbox Background Worker, Notification Adapter & Timeout Sweeper (`US-02`, `US-09`)
7. **`TASK-07`**: Frontend UI Integration (`public/js/views/`)

### Lý do chọn `TASK-02` cho Workshop (35 phút)
- **Độc lập hoàn toàn:** Không bị chặn bởi Outbox Worker hay trạng thái `slots.reserved`, triển khai trọn vẹn end-to-end từ DB → Repository → Service → REST API → Unit Tests.
- **Đúng trọng tâm MVP:** Bao phủ đầy đủ **4/4 Acceptance Criteria** của `US-01` (Must Have) cùng `US-04`, `US-05`, kiểm chứng được cả bảo mật (`BR#9` ownership, `Q10` ẩn `priority`) và đồng thời (partial unique index).
- **An toàn tuyệt đối:** Không sửa 16 endpoint hiện hữu, không thêm dependency runtime.

---

## 2. Implementation Summary (~1 phút)
**Câu hỏi:** *Những component hoặc file chính nào được tạo mới hoặc thay đổi?*

Nhóm tuân thủ nghiêm ngặt kiến trúc phân lớp **`Route → Service → Repository`** (không nhảy tầng, không gọi chéo service, 100% SQL thuần tham số hóa):

| Nhóm | File | Hành động | Vai trò chính |
|---|---|---|---|
| **Database** | `src/db/migrate.js` | **Extend** | Thêm bảng `waiting_list_entries` + partial unique index `one_active_waitlist_per_patient_doctor_date` (idempotent). |
| **Repository** | `src/repositories/waitingListRepository.js` | **New** | SQL tham số hóa cho CRUD & cập nhật có điều kiện `WHERE status = 'waiting'` khi hủy. |
| **Repository** | `src/repositories/doctorRepository.js`, `appointmentRepository.js` | **Extend** | Bổ sung `findById(id)` để xác thực bác sĩ và `replaceAppointmentId` không cần gọi chéo service. |
| **Service** | `src/services/waitingListService.js` | **New** | Toàn bộ business logic (`registerWaitingList`, `listMyWaitingList`, `cancelMyWaitingList`), `toPatientDto()` ẩn `priority`, bắt lỗi PG `23505 → 409`, hỗ trợ DI để unit test. |
| **API / Routes** | `src/routes/waitingList.routes.js`, `server.js` | **New / Extend** | 3 API mới cho `patient`: `POST /api/waiting-list`, `GET /api/my-waiting-list`, `DELETE /api/my-waiting-list/:id` (tái sử dụng `demoAuth`, `requireRole`). |
| **Unit Tests** | `tests/waitingList.unit.test.js` | **New** | 12 Unit Tests bằng `node:test` + `node:assert/strict` (không thêm thư viện ngoài). |

**Thành phần tái sử dụng giữ nguyên:** `demoAuth`, `requireRole`, `httpError`, `validate`, `slotRepository.listAvailableByDoctor`, và toàn bộ 16 API cũ.

---

## 3. Verification — Unit Tests & Code Review (~1 phút)
**Câu hỏi:** *Unit Tests và Code Review phát hiện điều gì?*

### Kết quả Unit Testing (`tests/waitingList.unit.test.js`)
- Thiết kế **12 test cases** kiểm thử hành vi theo đúng AC (không test chi tiết cài đặt), mock toàn bộ Repository & `nowProvider`:
  - `AC-01.1` + `Q10`: Đăng ký thành công, `priority` bị ẩn tuyệt đối khỏi DTO bệnh nhân.
  - `AC-01.2` + `BR#7`: Còn slot trống → không insert DB, trả `HTTP 200` (`redirect: true`, `availableSlots`).
  - `AC-01.3` + `Nguyên tắc V`: Trùng lặp & race condition `23505` → trả `HTTP 409`, không lộ lỗi SQL.
  - `AC-01.4` + `BR#9`: Ngày sai/quá khứ (`400`), bác sĩ không tồn tại (`404`), `replaceAppointmentId` sai chủ (`403`) / đã hủy (`409`).
  - `US-04` & `US-05`: Xem danh sách cá nhân, hủy hợp lệ, chặn hủy của người khác (`403`), chặn hủy khi không phải `waiting` hoặc race condition (`409`).

### Phát hiện giá trị từ AI-Assisted Code Review (`review-report.md`)
Code Review phát hiện **5 vấn đề** (`2 Major`, `3 Minor`), nhóm đã sửa ngay **4/5 vấn đề**:
1. **`REV-01` (Major — Đã sửa):** `parseInt("10abc")` chấp nhận ngầm chuỗi lỗi thành `10` → thay bằng `parsePositiveInt()` kiểm tra chặt số nguyên dương (`/^[1-9]\d*$/`).
2. **`REV-02` (Major — Đã sửa):** Thiếu guard phòng thủ `if (!patientId)` ở tầng Service → bổ sung trả `403` sớm.
3. **`REV-03` (Minor — Đã sửa):** Bắt lỗi DB khác `23505` bị nuốt log gốc → bổ sung `console.error(...)` phía server, vẫn giữ message tiếng Việt an toàn cho client.
4. **`REV-04` (Minor — Đã sửa):** Bổ sung thêm test case phủ các nhánh ID lỗi (`"10abc"`, `-5`) và `404` không tìm thấy.
5. **`REV-05` (Minor — Giữ nguyên có chủ đích):** Đề xuất đổi `serial` sang UUIDv4 → **từ chối trong MVP** để đồng bộ với 6 bảng hiện hữu, bù bằng kiểm tra ownership bắt buộc ở Service layer.

---

## 4. Human–AI Collaboration (~1 phút)
**Câu hỏi:** *AI làm tốt gì và Human phải điều chỉnh hoặc quyết định điều gì?*

| Vai trò | Đóng góp cụ thể trong Activity 1 |
|---|---|
| **AI làm tốt nhất** | • Phân rã feature thành 7 tasks có đồ thị phụ thuộc rõ ràng.<br>• Chắt lọc đúng `development-context.md` cho `TASK-02`, không bê toàn bộ hệ thống.<br>• Sinh code chuẩn kiến trúc phân lớp (`Route → Service → Repo`), SQL tham số hóa và hỗ trợ DI để mock.<br>• Sinh 12 Unit Tests bám sát từng AC và phát hiện lỗi tinh tế ở Code Review (`parseInt("10abc")`, nuốt log lỗi 500).<br>• Tổng hợp nhanh trọn bộ 7 tài liệu Development Package. |
| **Human phải quyết định & kiểm soát** | • **Chốt phạm vi:** Chọn `TASK-02` để đảm bảo hoàn thành chất lượng trong 35 phút.<br>• **Chặn AI tự bịa quy tắc:** Giữ nguyên các điểm `[Cần xác nhận]` (bắt buộc `doctorId`, chưa tự mở `doctor_id IS NULL`; trả `409` nếu hủy khi đang `offered` thay vì tự chế logic hủy offer).<br>• **Quyết định Code Review:** Chấp nhận sửa `REV-01`–`REV-04`, nhưng **từ chối `REV-05` (UUIDv4)** để giữ tính nhất quán với schema MedBook.<br>• **Chịu trách nhiệm cổng Quality Gate** và ghi nhận trung thực giới hạn môi trường chạy test. |

---

## 5. Quality Gate Decision (~1 phút)
**Câu hỏi:** *Task đã sẵn sàng chuyển sang QA chưa? Vì sao?*

### Quyết định: **`PASS – Ready for QA (có điều kiện xác minh runtime)`**

- **Vì sao ĐẠT bàn giao sang Activity 2 (QA):**
  1. Đúng phạm vi `TASK-02`, giữ nguyên 100% 16 API cũ và không thêm dependency runtime.
  2. Đáp ứng đủ `US-01` (`AC-01.1`–`01.4`), `US-04`, `US-05`, bảo vệ chặt bảo mật (`BR#9`, `Q10`) và đồng thời (`one_active_waitlist_per_patient_doctor_date`, conditional update).
  3. Không còn **Critical** hay **Major Issue** nào chưa xử lý sau Code Review.
  4. Bộ bàn giao **Development Package đầy đủ 7 tài liệu** (`task-plan.md`, `development-context.md`, `coding-log.md`, `unit-test-report.md`, `review-report.md`, `api-specification.md`, `development-handoff.md`).

- **Điều kiện & Rủi ro bàn giao rõ cho QA lưu ý:**
  1. **Xác minh thực thi runtime:** Do máy cục bộ chưa có `Node.js` và `PostgreSQL`, QA cần chạy ngay `node --test tests/waitingList.unit.test.js` và `npm test` (14 test cũ) trên môi trường có Node.js 20 + PostgreSQL 16.
  2. **Integration & Concurrency Test:** QA cần kiểm thử 2 request `POST /api/waiting-list` đồng thời trên PostgreSQL thật để xác nhận partial unique index trả `201` + `409`.
  3. **Rủi ro múi giờ (`HT-GAP-23`):** Kiểm tra ngày quá khứ đang dùng UTC, cần lưu ý khung giờ `00:00–06:59 UTC+7`.

---

### Câu kết ngắn khi thuyết trình
> *"Tóm lại, nhóm đã hoàn thành trọn vẹn `TASK-02` từ thiết kế ngữ cảnh, triển khai mã nguồn sạch, viết 12 unit tests, vá 4 lỗi qua Code Review và đóng gói đủ 7 tài liệu Development Package. Task đạt **PASS – Ready for QA** kèm danh sách rõ ràng các điểm QA cần kiểm chứng trên môi trường PostgreSQL thật ở Activity 2. Xin cảm ơn!"*
