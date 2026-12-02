# Task Plan & Decomposition — Dynamic Appointment Rescheduling & Waiting List Management

> **Bước:** Bước 0 — Task Planning & Decomposition (Activity 1, Day 3)  
> **Vai trò AI:** Technical Lead  
> **Đầu vào:** `Bài Tập/step_4_architecture_blueprint.md`, `Bài Tập/step_5_1_security_and_reliability_review.md`, `Bài Tập/step_5_2_requirement_traceability_review.md`, `context/boi-canh-chung/`  
> **Nguyên tắc:** Chia nhỏ thành các coding tasks độc lập; mỗi lần chỉ triển khai 01 task với đầy đủ ngữ cảnh; tuân thủ 8 nguyên tắc trong `context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md`.

---

## 1. Danh sách Coding Tasks (Feature Decomposition)

| Task ID | Tên Task | Mục tiêu chính | User Story & AC / BR liên quan | Thành phần ảnh hưởng | Phụ thuộc | Ưu tiên | Độ phức tạp |
|---|---|---|---|---|---|---|---|
| **TASK-01** | **Database Schema Foundation & Slot `reserved` Extension** | Mở rộng bảng `slots` hỗ trợ trạng thái `reserved`, `reserved_until`, `version`; tạo bảng `outbox_events`, `audit_logs`, `reschedule_offers`, `notifications`; đảm bảo `GET /slots/available` và `POST /appointments` chặn slot `reserved`. | `BR#3`, `BR#7`, `BR#8`, `BR#11`, `Q7`, `AC-06.4` | Database (`src/db/migrate.js`), `slotRepository`, `slotService` | Không | Must Have (P0) | Medium |
| **TASK-02** | **Patient Waiting List Registration & Self-Service Management** | Tạo bảng `waiting_list_entries` (+ partial unique index chống trùng), triển khai API cho bệnh nhân đăng ký danh sách chờ (có redirect nếu còn slot trống, kiểm tra `replaceAppointmentId`), xem danh sách chờ cá nhân (ẩn `priority`), và tự hủy đăng ký chờ. | `US-01` (`AC-01.1`–`AC-01.4`), `US-04`, `US-05`; `BR#1`, `BR#7`, `BR#9`, `Q1`, `Q9`, `Q10` | Database (`src/db/migrate.js`), `waitingListRepository`, `doctorRepository`, `appointmentRepository`, `slotRepository` (reuse), `waitingListService`, `waitingList.routes.js`, `server.js` | Không *(độc lập hoàn toàn với `slots.reserved`)* | Must Have (P0) | Medium |
| **TASK-03** | **Staff Waiting List Management & Priority Triage** | Triển khai API cho nhân viên đăng ký chờ tại quầy (`POST /api/staff/waiting-list`) và cập nhật mức độ ưu tiên y tế (`PATCH /api/staff/waiting-list/:id/priority`) kèm ghi nhận audit log. | `US-07`, `US-08`; `BR#10`, `Q10`, `R-SEC-02` | `waitingListRepository`, `waitingListService`, `waitingList.routes.js`, `auditLogRepository` | `TASK-02` | Must Have (P1) | Low |
| **TASK-04** | **Slot Release Hook & Matching Candidate Engine** | Mở rộng `POST /api/appointments/:id/cancel` ghi sự kiện `SlotReleased` vào `outbox_events` trong cùng DB transaction; triển khai thuật toán lọc (khớp bác sĩ/chuyên khoa, không trùng giờ `BR#2`) và xếp hạng ứng viên (`priority DESC, created_at ASC, id ASC`), kèm API `GET /api/staff/slots/:id/candidates`. | `US-06` (`AC-06.1`–`AC-06.4`); `BR#2`, `Q1`, `Q5`, `Q6`, `Q7` | `appointmentService`, `outboxRepository`, `matchingService`, `waitingListRepository`, `staff.routes.js` | `TASK-01`, `TASK-02` | Must Have (P0) | High |
| **TASK-05** | **Offer Lifecycle, Atomic Accept & Decline APIs** | Triển khai `POST /api/offers/:id/accept` (giao dịch nguyên tử đặt lịch mới + hủy `replace_appointment_id` + khóa `FOR UPDATE` + kiểm tra `NOW() <= expires_at`) và `POST /api/offers/:id/decline` (tăng `decline_count`, chuyển `paused` tại lần thứ 3), bắt buộc `Idempotency-Key`. | `US-03` (`AC-03.1`–`AC-03.5`); `BR#2`, `BR#3`, `BR#8`, `BR#9`, `Q3`, `Q4`, `Q9`, `R-CON-01`, `R-CON-02` | `offerRepository`, `offerService`, `appointmentRepository`, `slotRepository`, `offers.routes.js` | `TASK-01`, `TASK-02`, `TASK-04` | Must Have (P0) | High |
| **TASK-06** | **Outbox Background Worker, Notification Adapter & Timeout Sweeper** | Xây dựng worker chạy nền (`FOR UPDATE SKIP LOCKED`) xử lý `SlotReleased`, `OfferCreated`, `OfferEscalationRequested`; gửi thông báo in-app + adapter SMS/Email (retry 3 lần/2 phút, `dispatching -> pending` hoặc `delivery_failed`); chạy Timeout Sweeper (`15m/5m`); API `GET /api/my-notifications`. | `US-02`, `US-09`; `Q4`, `Q8`, `Q11`, `R-05`, `R-REL-01`, `R-REL-02` | `worker/`, `notificationRepository`, `notificationService`, `outboxRepository`, `notifications.routes.js` | `TASK-01`, `TASK-04`, `TASK-05` | Must Have (P1) | High |
| **TASK-07** | **Frontend UI Integration (Patient & Staff Views)** | Bổ sung giao diện đăng ký/xem/hủy danh sách chờ, hộp thoại nhận/từ chối offer trên màn hình Bệnh nhân; màn hình quản lý danh sách chờ, đổi `priority`, danh sách ứng viên và nhắc việc `BR#4` sau `confirm` trên màn hình Nhân viên. | `US-01`–`US-10`, `BR#4` (Workaround UI) | `public/js/api.js`, `public/js/views/patient.js`, `public/js/views/staff.js`, `public/index.html`, `public/styles.css` | `TASK-02`, `TASK-03`, `TASK-04`, `TASK-05`, `TASK-06` | Should Have (P2) | Medium |

---

## 2. Đồ thị Phụ thuộc (Task Dependency Graph)

```mermaid
flowchart LR
    T1["TASK-01: DB Foundation & Slot reserved"]
    T2["TASK-02: Patient Waiting List (US-01, US-04, US-05)"]
    T3["TASK-03: Staff Waiting List & Priority (US-07, US-08)"]
    T4["TASK-04: Slot Release Hook & Matching Engine (US-06)"]
    T5["TASK-05: Offer Accept/Decline & Atomic Swap (US-03)"]
    T6["TASK-06: Outbox Worker, Notifications & Sweeper (US-02, US-09)"]
    T7["TASK-07: Frontend UI Integration"]

    T2 --> T3
    T1 --> T4
    T2 --> T4
    T1 --> T5
    T2 --> T5
    T4 --> T5
    T1 --> T6
    T4 --> T6
    T5 --> T6
    T2 --> T7
    T3 --> T7
    T4 --> T7
    T5 --> T7
    T6 --> T7
```

**Thứ tự triển khai đề xuất:** `TASK-02` (có thể song song với `TASK-01`) → `TASK-03` → `TASK-04` → `TASK-05` → `TASK-06` → `TASK-07`.

---

## 3. Coding Task được lựa chọn cho Workshop Activity 1

### Task được chọn: `TASK-02 — Patient Waiting List Registration & Self-Service Management`

- **Phạm vi User Stories:** `US-01` (Must Have — cốt lõi) + `US-04` & `US-05` (Should Have — khép kín vòng đời tự phục vụ của bệnh nhân trên thực thể `waiting_list_entries`).
- **Lý do lựa chọn:**
  1. **Độc lập hoàn toàn, không phụ thuộc task trước:** Có thể triển khai end-to-end từ Database migration → Repository → Service → Routes → Unit Tests mà không bị chặn bởi Worker hay Outbox (`TASK-01`, `TASK-06`).
  2. **Giá trị nghiệp vụ cao & đầy đủ Acceptance Criteria:** Bao phủ trọn vẹn 4 tiêu chí đã chốt của `US-01` (`AC-01.1` đến `AC-01.4`), đồng thời kiểm chứng được các yêu cầu bảo mật/riêng tư trọng yếu (`Q10` ẩn `priority`, `BR#9` kiểm tra quyền sở hữu tại tầng Service).
  3. **Phù hợp thời lượng workshop (35 phút):** Độ phức tạp `Medium`, kích thước code vừa đủ để thực hiện đầy đủ 5 bước (Context → Coding → Unit Testing → Code Review → Quality Gate) với chất lượng cao.
  4. **An toàn tuyệt đối với hệ thống hiện hữu:** Không chỉnh sửa bất kỳ hợp đồng nào trong 16 endpoint đang chạy (`Nguyên tắc I`), không thêm dependency runtime (`Nguyên tắc II`).

---

## 4. Human Review Checklist (Bước 0)

- [x] Feature đã được phân rã thành các task hợp lý (7 task bám sát Architecture Blueprint Bước 4).
- [x] Mỗi task có phạm vi rõ ràng và có thể triển khai độc lập theo thứ tự phụ thuộc.
- [x] Các dependency giữa các task đã chính xác (`TASK-02` không phụ thuộc `TASK-01`).
- [x] Coding Task được chọn (`TASK-02`) phù hợp với thời lượng workshop và tạo được Development Package hoàn chỉnh cho Activity 2 (QA).
- [x] Task bám sát User Story (`US-01`, `US-04`, `US-05`) và Acceptance Criteria (`AC-01.1`–`AC-01.4`).
- [x] Không có task nào vượt ngoài phạm vi MVP/Release 1 (`US-11`, `US-13`, `US-14` đã được giữ ngoài phạm vi).
- [x] Đã thống nhất triển khai `TASK-02`.
