# Step 4: Architecture Blueprint — Component, Interaction, Data & State Design

> **Vai trò:** Software Architect  
> **Cơ sở thiết kế:** Architecture Decision đã phê duyệt ở Bước 3 (**Option B: Event-Driven Modular Monolith + Transactional Outbox & Background Worker**), Requirement Context (Activity 1) và Current System Context (MedBook).  
> **Nguyên tắc:** Reuse -> Extend -> New; mọi thành phần đều truy vết về US / AC / BR; không tự ý tạo Business Rule mới.

---

## 1. Structural View (Kiến trúc Thành phần & Trách nhiệm)

| Component / Module | Reuse / Extend / New | Responsibility chính | Component liên quan | Requirement / BR liên quan |
|---|---|---|---|---|
| **Auth & RBAC Middleware** | **Reuse** | Xác thực tài khoản demo, kiểm tra vai trò `patient/staff` và quyền sở hữu dữ liệu (chống truy cập chéo). | Tất cả API Controllers | `BR#9`, `BR#12`, `Q2`, `Q10`, `AC-03.5` |
| **Master Data Module** (`Patient`, `Doctor`, `Specialization`) | **Reuse** | Cung cấp thông tin bệnh nhân, bác sĩ, chuyên khoa cho việc đăng ký chờ và lọc ứng viên. | `WaitingListModule`, `MatchingOfferEngine` | `US-01`, `US-06`, `US-07`, `BR#1` |
| **Slot Management Service** | **Extend** | Quản lý vòng đời khung giờ khám; mở rộng hỗ trợ trạng thái `reserved` có TTL, khóa slot an toàn (`SELECT FOR UPDATE`), chặn đặt công khai trên slot `reserved`. | `AppointmentService`, `MatchingOfferEngine`, `AuditLogService` | `BR#3`, `BR#7`, `BR#8`, `BR#11`, `Q7`, `AC-01.2`, `AC-06.4` |
| **Appointment Service** | **Extend** | Tái sử dụng `POST /appointments/:id/confirm` (`US-10`); mở rộng `POST /appointments/:id/cancel` để ghi sự kiện `SlotReleased` vào `outbox_events` trong cùng transaction; bổ sung hàm nội bộ `bookFromOfferAtomic` tạo lịch mới (`booked`) + hủy lịch cũ (`cancelled`) nguyên tử. | `SlotManagementService`, `OutboxRepository`, `MatchingOfferEngine`, `AuditLogService` | `US-03`, `US-06`, `US-10`, `BR#2`, `BR#3`, `BR#6 (Q12)`, `BR#8`, `BR#10`, `Q3`, `Q9`, `AC-03.1` |
| **Waiting List Module** | **New** | Quản lý đăng ký chờ của `patient` (`US-01`), xem/hủy chờ (`US-04`, `US-05`), đăng ký tại quầy (`US-07`), phân loại mức độ khẩn cấp (`US-08`), áp dụng lọc dữ liệu ẩn `priority` với `patient`. | `AuthMiddleware`, `MasterDataModule`, `SlotManagementService`, `AuditLogService` | `US-01`, `US-04`, `US-05`, `US-07`, `US-08`, `BR#2`, `BR#9`, `Q1`, `Q9`, `Q10`, `AC-01.1`–`01.4` |
| **Matching & Offer Engine** | **New** | Lọc & xếp hạng ứng viên theo `priority -> created_at -> id` (`Q1`, `Q5`), khóa slot sang `reserved`, tạo `reschedule_offers` tuần tự (`Q6`), xử lý phản hồi `accept/decline`, tăng bộ đếm từ chối (`paused` tại lần thứ 3), và chuyển tiếp người kế tiếp. | `WaitingListModule`, `SlotManagementService`, `AppointmentService`, `OutboxRepository`, `AuditLogService` | `US-03`, `US-06`, `US-09`, `Q1`, `Q4`, `Q5`, `Q6`, `Q7`, `Q9`, `Q12`, `AC-06.1`–`06.4`, `AC-03.1`–`03.5` |
| **Notification Subsystem & Provider Adapter** | **New** | Lưu thông báo in-app, gọi cổng SMS/Email qua interface chuẩn (`INotificationProvider`), thực thi retry tối đa 3 lần trong 2 phút, ghi nhận `sent_at` (kích hoạt đếm giờ TTL) hoặc `delivery_failed` + cảnh báo `staff`. | `BackgroundWorker`, `MatchingOfferEngine`, `AuditLogService` | `US-02`, `US-09`, `Q8`, `Q11`, `R-09` (và sẵn sàng cho `US-12` sau MVP) |
| **Outbox & Background Worker** | **New** | Tiến trình chạy nền dùng `SELECT ... FOR UPDATE SKIP LOCKED` đọc `outbox_events` (điều phối Matching, Notification Retry, Cascading Slot Release) và chạy Timeout Sweeper kiểm tra `reschedule_offers` hết hạn (`15/5 phút`); đẩy sự kiện lỗi vĩnh viễn sang trạng thái `dead_letter`. | `MatchingOfferEngine`, `NotificationSubsystem`, `SlotManagementService` | `Q4`, `Q8`, `Q11`, `R-05`, `R-09`, `AC-03.3`, `AC-06.1` |
| **Audit Log Service** | **New** | Ghi vết bất biến (append-only) mọi sự kiện thay đổi trạng thái `slots`, `waiting_list_entries`, `reschedule_offers`, `appointments` kèm `actor_id`, `role`, `timestamp`, `reason`. | Tất cả Service lõi | `R-09`, `BR#9`, `Q10` |

---

## 2. API & Event Catalogue (Tóm tắt mở rộng trên nền 15 API hiện hữu)

### 2.1. REST APIs mở rộng / bổ sung (prefix `/api`)
- **Reuse hoàn toàn:** `GET /demo-users`, `POST /demo-login`, `GET /me`, `GET /specializations`, `GET /doctors`, `GET /doctors/:id/slots`, `GET /slots`, `POST /slots`, `GET /my-appointments`, `GET /appointments`, `POST /appointments/:id/confirm` (`US-10`).
- **Extend (giữ nguyên contract tương thích ngược):**
  - `GET /slots/available`: Chỉ trả `status = 'available'` (loại bỏ `'reserved'` và `'booked'`).
  - `POST /appointments`: Từ chối với `HTTP 409` nếu `status != 'available'` (`BR#7`).
  - `POST /appointments/:id/cancel`: Ghi thêm sự kiện `SlotReleased` vào `outbox_events` trong cùng DB transaction.
  - `PUT /slots/:id`: Kiểm tra ràng buộc không ghi đè slot đang `reserved` cho offer hợp lệ (trừ khi nhân viên chủ động hủy offer trước — **Cần xác nhận**).
- **New REST APIs (MVP Must Have + Should Have lõi):**
  - `POST /waiting-list` (`patient`): Đăng ký danh sách chờ (`US-01`, `AC-01.1`–`01.4`) -> `201 / 200 (redirect slots) / 400 / 409`.
  - `POST /staff/waiting-list` (`staff`): Đăng ký chờ tại quầy (`US-07`) -> `201 / 400 / 409`.
  - `PATCH /staff/waiting-list/:id/priority` (`staff`): Cập nhật mức khẩn cấp `normal/medium/high` (`US-08`, `Q10`) -> `200 / 400 / 403`.
  - `GET /staff/slots/:id/candidates` (`staff`): Xem danh sách ứng viên đã lọc & xếp hạng cho slot trống (`US-06`, `AC-06.1`).
  - `POST /offers/:id/accept` (`patient`, yêu cầu header `Idempotency-Key`): Chấp nhận đề xuất (`US-03`, `AC-03.1`, `03.4`, `03.5`) -> `200 / 403 / 409 / 410`.
  - `POST /offers/:id/decline` (`patient`, yêu cầu `Idempotency-Key`): Từ chối đề xuất (`US-03`, `AC-03.2`, `03.5`) -> `200 / 403 / 410`.
  - `GET /my-notifications` (`patient`): Xem thông báo đề xuất in-app (`US-02`).
  - *(Should Have)* `GET /my-waiting-list`, `DELETE /my-waiting-list/:id` (`US-04`, `US-05`); `GET /staff/offers` (`US-09`).

### 2.2. Internal Domain Events (lưu qua bảng `outbox_events`)
- `SlotReleased`: `{ slot_id, doctor_id, specialization_id, date, start_time, end_time, source: 'cancel' | 'cascade' | 'offer_exhausted' }`
- `OfferCreated`: `{ offer_id, slot_id, patient_id, waiting_list_id }`
- `OfferDeliveryFailed`: `{ offer_id, slot_id, patient_id, attempts }`
- `OfferEscalationRequested`: `{ slot_id, previous_offer_id, reason: 'declined' | 'expired' }`

---

## 3. Interaction View (Critical Business Flow)

**Luồng nghiệp vụ trọng tâm:** *Khi một appointment slot trở nên khả dụng, hệ thống lựa chọn bệnh nhân phù hợp, gửi offer và xử lý phản hồi.*

### 3.1. Main Flow (Happy Path — Chấp nhận Offer & Xác nhận Lịch)

| Step | Actor / Comp. | Action | API / Event | Input / Output & State Change |
|---|---|---|---|---|
| 1 | `Patient/Staff` -> `AppointmentService` | Hủy một lịch hẹn đang hoạt động. | `POST /appointments/:id/cancel` | **In:** `appointment_id`. **DB Tx:** `appointments.status -> 'cancelled'`, `slots.status -> 'available'`, insert `outbox_events (SlotReleased)`, insert `audit_logs`. **Out:** `HTTP 200`. |
| 2 | `BackgroundWorker` -> `MatchingOfferEngine` | Đọc sự kiện `SlotReleased` (trong vài giây, đảm bảo SLA `<= 2 phút` theo `Q11`). | Event `SlotReleased` (`SKIP LOCKED`) | **In:** `slot_id`. Truy vấn khóa hàng `slots` (`FOR UPDATE`). |
| 3 | `MatchingOfferEngine` -> `WaitingListModule` | Lọc ứng viên `status = 'waiting'` khớp bác sĩ/chuyên khoa, không có lịch trùng giờ (`BR#2`) và xếp hạng `priority DESC, created_at ASC, id ASC` (`Q1`, `Q5`). | Internal Service Call | **Out:** Ứng viên đầu tiên `W1` (hoặc rỗng). |
| 4 | `MatchingOfferEngine` -> `SlotService` | Khóa slot sang `reserved`, tạo `reschedule_offers` ở trạng thái `dispatching` (chưa đếm timeout cho tới khi gửi thành công theo `Q8`), ghi event `OfferCreated` vào `outbox_events` & `audit_logs`. | DB Tx + Event `OfferCreated` | **State:** `slots.status: available -> reserved`; `offers.status = 'dispatching'`; `waiting_list.status: waiting -> offered`. |
| 5 | `BackgroundWorker` -> `NotificationSubsystem` | Đọc `OfferCreated`, tạo thông báo in-app và gửi SMS/Email cho `W1` (`US-02`). | Event `OfferCreated` -> External SMS/Email | **Success:** Lưu `sent_at = NOW()`, tính `expires_at = sent_at + (15m hoặc 5m nếu start_time - NOW() < 2h)` (`Q4`), chuyển `offers.status: dispatching -> pending`, `slots.reserved_until = expires_at`. |
| 6 | `Patient (W1)` -> `MatchingOfferEngine` | Chọn **Chấp nhận** đề xuất trên ứng dụng trước `expires_at`. | `POST /offers/:id/accept` (`Idempotency-Key`) | **Validate:** Quyền sở hữu (`BR#9`), `offers.status == 'pending'`, `NOW() <= expires_at`, kiểm tra lại `BR#2`. |
| 7 | `MatchingOfferEngine` -> `AppointmentService` | Thực thi giao dịch nguyên tử (`AC-03.1`, `Q3`, `Q9`): khóa `slots` & `offers`, tạo lịch mới `status = 'booked'`, cập nhật `slots.status = 'booked'`, `offers.status = 'accepted'`, `waiting_list.status = 'fulfilled'`. Nếu có `replace_appointment_id`: chuyển lịch cũ sang `'cancelled'`, trả slot cũ về `'available'` (và ghi `SlotReleased` vào Outbox nếu bật Cascading — **Cần xác nhận**). | DB Atomic Tx (`bookFromOfferAtomic`) | **State:** `appointments(new) = 'booked'`, `slots = 'booked'`, `offers = 'accepted'`, `waiting_list = 'fulfilled'`; ghi `audit_logs`. **Out:** `HTTP 200` + chi tiết lịch hẹn mới. |
| 8 | `Medical Staff` -> `AppointmentService` | Xác nhận lịch hẹn mới (`US-10`, `BR#10`) và thực hiện **Workaround BR#4** (báo trực tiếp bác sĩ qua kênh nội bộ trong MVP). | `POST /appointments/:id/confirm` (Reuse) | **State:** `appointments.status: booked -> confirmed`. **Out:** `HTTP 200`. |

### 3.2. Key Alternative & Exception Flows

| Flow | Trigger / Điều kiện | Xử lý hệ thống & State Change | Output / HTTP |
|---|---|---|---|
| **Alt-1: Không có ứng viên phù hợp** (`AC-06.2`) | Bước 3 trả danh sách ứng viên rỗng. | Giữ `slots.status = 'available'`, không tạo offer, đánh dấu event `SlotReleased` hoàn tất. | Hiển thị "Không có ứng viên phù hợp" trên `GET /staff/slots/:id/candidates`. |
| **Alt-2: Bệnh nhân Từ chối** (`AC-03.2`) | Bệnh nhân gọi `POST /offers/:id/decline` khi offer đang `pending`. | Trong 1 Tx: `offers.status -> 'declined'`, `waiting_list.decline_count += 1` (nếu `< 3` -> `'waiting'`; nếu `== 3` -> `'paused'`), ghi event `OfferEscalationRequested` vào Outbox -> Worker chọn ứng viên kế tiếp (hoặc nhả slot về `'available'` nếu hết người). | `HTTP 200`. |
| **Exc-1: Offer hết hạn (Timeout)** (`AC-03.3`, `Q4`) | `Timeout Sweeper` phát hiện `offers.status = 'pending' AND expires_at < NOW()`. | Trong 1 Tx (`FOR UPDATE SKIP LOCKED`): `offers.status -> 'expired'`, `waiting_list.status -> 'waiting'`, ghi event `OfferEscalationRequested` vào Outbox -> Worker phát offer cho người kế tiếp hoặc trả slot về `'available'`. | Không tạo lịch hẹn; bệnh nhân cũ nhấn chấp nhận sau mốc này sẽ nhận `HTTP 410 Gone` (`AC-03.5`). |
| **Exc-2: Gửi thông báo thất bại** (`Q8`, `R-05`) | Cổng SMS/Email lỗi ở Bước 5. | Worker retry tối đa 3 lần trong vòng 2 phút (backoff 20s -> 40s -> 60s). Nếu lần 3 vẫn lỗi: `offers.status -> 'delivery_failed'`, **không tính timeout**, không chuyển `expired`, lưu cảnh báo cho `staff` (`US-09`) để can thiệp (gọi điện trực tiếp hoặc phát offer mới). **Cần xác nhận:** thời gian tối đa chờ `staff` xử lý trước khi giải phóng slot `reserved`. | Log & Alert trên màn hình `staff`. |
| **Exc-3: Xung đột Slot / Race Condition** (`AC-03.4`, `AC-06.4`) | Slot đã bị `booked` bởi tác nhân khác hoặc vi phạm `one_active_appointment_per_slot` khi commit Bước 4 hoặc Bước 7. | Rollback toàn bộ transaction; ở Bước 7 giữ nguyên `waiting_list.status = 'waiting'`. | `HTTP 409 Conflict` ("Khung giờ khám không còn khả dụng"). |
| **Exc-4: Sai quyền / Offer đã đóng** (`AC-03.5`, `BR#9`) | Bệnh nhân khác gửi `accept/decline`, hoặc offer đã ở trạng thái `expired/declined/accepted`. | Từ chối xử lý, giữ nguyên trạng thái `slots` và `appointments`. | `HTTP 403 Forbidden` (sai chủ sở hữu) hoặc `HTTP 410 Gone` (offer hết hạn/đóng). |

---

## 4. Data & State View (Mô hình Dữ liệu & Máy Trạng thái)

### 4.1. Thay đổi trên Database Entities (PostgreSQL)

| Entity / Table | Reuse / Extend / New | Purpose & Thay đổi chính | Requirement / Business Rule |
|---|---|---|---|
| `patients`, `users`, `specializations`, `doctors` | **Reuse** | Giữ nguyên cấu trúc hiện có. | `BR#1`, `BR#12`, `Q2` |
| `appointments` | **Reuse** | Giữ nguyên schema (`status: booked/confirmed/cancelled`) và index `one_active_appointment_per_slot`. | `BR#2`, `BR#3`, `BR#8`, `BR#10`, `Q3`, `Q9` |
| `slots` | **Extend** | Mở rộng `status` từ `('available','booked')` sang `('available','reserved','booked')`; thêm cột `reserved_until TIMESTAMPTZ NULL`, `version INT DEFAULT 0` (optimistic/pessimistic lock support). | `BR#7`, `BR#8`, `BR#11`, `Q7`, `R-03` |
| `waiting_list_entries` | **New** | Lưu yêu cầu chờ: `id (PK)`, `patient_id (FK)`, `doctor_id (FK, NULLABLE — Cần xác nhận)`, `specialization_id (FK)`, `preferred_date (DATE)`, `priority ('normal'|'medium'|'high', default 'normal')`, `status ('waiting'|'offered'|'fulfilled'|'cancelled'|'paused')`, `decline_count (INT default 0)`, `replace_appointment_id (FK nullable)`, `created_at (TIMESTAMPTZ)`, `updated_at`. | `US-01`, `US-04`, `US-05`, `US-06`, `US-07`, `US-08`, `Q1`, `Q5`, `Q9`, `Q10`, `R-07` |
| `reschedule_offers` | **New** | Lưu vòng đời đề xuất: `id (PK)`, `slot_id (FK)`, `waiting_list_id (FK)`, `patient_id (FK)`, `status ('dispatching'|'pending'|'accepted'|'declined'|'expired'|'delivery_failed')`, `sent_at (TIMESTAMPTZ NULL)`, `expires_at (TIMESTAMPTZ NULL)`, `responded_at (TIMESTAMPTZ NULL)`, `idempotency_key (VARCHAR UNIQUE NULL)`, `created_at`. Index duy nhất một phần: `one_active_offer_per_slot` (`WHERE status IN ('dispatching','pending','delivery_failed')`). | `US-02`, `US-03`, `US-06`, `US-09`, `Q4`, `Q5`, `Q6`, `Q7`, `Q8`, `AC-03.1`–`03.5` |
| `notifications` | **New** | Lưu thông báo in-app & lịch sử gửi SMS/Email: `id (PK)`, `recipient_user_id/patient_id`, `offer_id (FK nullable)`, `channel ('in_app'|'sms'|'email')`, `payload (JSONB)`, `status ('queued'|'sent'|'failed')`, `retry_count (INT default 0)`, `last_error (TEXT)`, `sent_at`, `created_at`. | `US-02`, `US-09`, `Q8`, `R-09` |
| `outbox_events` | **New** | Hàng đợi Transactional Outbox: `id (PK)`, `event_type`, `aggregate_id`, `payload (JSONB)`, `status ('pending'|'processing'|'processed'|'dead_letter')`, `retry_count`, `next_retry_at`, `created_at`, `processed_at`. | Option B Architecture Decision (`Q11`, `R-05`, `R-09`) |
| `audit_logs` | **New** | Nhật ký truy vết bất biến: `id (PK)`, `entity_type`, `entity_id`, `from_state`, `to_state`, `actor_id`, `actor_role`, `reason`, `metadata (JSONB)`, `created_at`. | `R-09`, `BR#9`, `Q10` |

### 4.2. Các State Transition quan trọng
- **`slots.status`:**
  - `available -> reserved` (khi phát offer ở `US-06`, `Q7`).
  - `reserved -> booked` (khi bệnh nhân chấp nhận offer ở `US-03`, `AC-03.1`).
  - `reserved -> available` (khi offer bị từ chối/hết hạn và không còn ứng viên phù hợp, `AC-03.2`, `AC-03.3`).
  - `booked -> available` (khi hủy lịch hẹn, `BR#8`).
- **`reschedule_offers.status`:**
  - `dispatching -> pending` (gửi thông báo thành công, bắt đầu tính `expires_at` theo `Q4`/`Q8`).
  - `dispatching -> delivery_failed` (thất bại sau 3 lần retry trong 2 phút, `Q8`, không đếm timeout).
  - `pending -> accepted` (bệnh nhân chấp nhận trong hạn, `AC-03.1`).
  - `pending -> declined` (bệnh nhân từ chối, `AC-03.2`).
  - `pending -> expired` (quá `expires_at` không phản hồi, `AC-03.3`).
- **`waiting_list_entries.status`:**
  - `waiting -> offered` (đang có offer `dispatching/pending`).
  - `offered -> fulfilled` (đã chấp nhận offer và tạo lịch mới thành công).
  - `offered -> waiting` (offer hết hạn hoặc từ chối với `decline_count < 3`).
  - `offered -> paused` (từ chối lần thứ 3, `decline_count == 3` theo `AC-03.2`/`R-07`).
  - `waiting -> cancelled` (bệnh nhân tự hủy ở `US-05` hoặc nhân viên hủy).

### 4.3. Ràng buộc Consistency, Concurrency & Idempotency
1. **Chống Double-Booking & Double-Offer (Pessimistic Locking + DB Constraints):**
   - Mọi thao tác chuyển trạng thái `slots` (`reserve`, `book`, `release`) đều bắt buộc khóa hàng bằng `SELECT ... FROM slots WHERE id = $1 FOR UPDATE` theo thứ tự khóa nhất quán (`slots` -> `reschedule_offers` -> `appointments` -> `waiting_list_entries`) để ngăn deadlock.
   - Bảo vệ kép ở tầng Database bằng 2 partial unique index: `one_active_appointment_per_slot` (hiện có) và `one_active_offer_per_slot` (mới).
2. **Atomic Swap (`AC-03.1`, `Q9`):**
   - Trong `POST /offers/:id/accept`, toàn bộ thao tác kiểm tra `BR#2`, hủy `replace_appointment_id`, tạo lịch mới `booked`, đổi `slots` sang `booked`, đổi `offer` sang `accepted` và `waiting_list` sang `fulfilled` chạy trong **01 PostgreSQL transaction** (`READ COMMITTED` kèm row-level `FOR UPDATE`).
3. **Idempotency:**
   - API `POST /offers/:id/accept` và `decline` yêu cầu `Idempotency-Key` từ client để chống double-click; nếu lặp lại cùng key và offer đã xử lý bởi chính request đó thì trả về kết quả đã lưu thay vì lỗi.
   - Worker xử lý `outbox_events` kiểm tra trạng thái hiện hành của aggregate trước khi thực thi (idempotent consumer).

---

## 5. Human Checkpoint (Rà soát Bước 4)

- [ ] **Component Boundary:** Ranh giới giữa `AppointmentService`, `WaitingListModule`, `MatchingOfferEngine` và `NotificationSubsystem` đã rõ ràng, dễ bảo trì chưa?
- [ ] **Ưu tiên Reuse -> Extend -> New:** Đã giữ nguyên toàn bộ 15 API cũ và chỉ thêm trạng thái `'reserved'` lên bảng `slots` chưa?
- [ ] **State Transition:** Việc tách trạng thái `dispatching` (đang gửi thông báo) khỏi `pending` (đã gửi thành công và bắt đầu đếm ngược `15/5 phút`) đã giải quyết triệt để yêu cầu `Q8` chưa?
- [ ] **Điểm "Cần xác nhận" tồn đọng:** (1) `staff` có được khóa `PUT /slots/:id` khi slot đang `reserved` không? (2) Thời hạn chờ `staff` xử lý trạng thái `delivery_failed` trước khi nhả slot? (3) Có bật Cascading `SlotReleased` cho slot cũ bị hủy ở Bước 7 không?