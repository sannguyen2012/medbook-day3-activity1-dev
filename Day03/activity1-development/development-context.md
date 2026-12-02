# Development Context — TASK-02: Patient Waiting List Registration & Self-Service Management

> **Bước:** Bước 1 — Xây dựng Development Context (Activity 1, Day 3)  
> **Task ID:** `TASK-02`  
> **Task Name:** Patient Waiting List Registration & Self-Service Management  
> **Task Objective:** Triển khai bảng `waiting_list_entries` và 3 REST API tự phục vụ cho bệnh nhân (`POST /api/waiting-list`, `GET /api/my-waiting-list`, `DELETE /api/my-waiting-list/:id`) đáp ứng đầy đủ `US-01`, `US-04`, `US-05` và các quy tắc bảo mật/dữ liệu liên quan.  
> **Related User Stories:** `US-01` (Must Have), `US-04` (Should Have), `US-05` (Should Have)

---

## 1. Requirements, User Stories & Acceptance Criteria liên quan

| Mã | Nội dung yêu cầu / Tiêu chí chấp nhận | Cách áp dụng trong `TASK-02` |
|---|---|---|
| **US-01** | Bệnh nhân đăng ký vào danh sách chờ khi bác sĩ không còn khung giờ trống trong ngày mong muốn. | Endpoint `POST /api/waiting-list` (`role: patient`). |
| **AC-01.1** *(Happy Path)* | **Given** bác sĩ tồn tại và không còn slot `available` trong `preferredDate`, bệnh nhân chưa có đăng ký chờ hoạt động cho bác sĩ & ngày đó. **When** bệnh nhân gửi `POST /api/waiting-list`. **Then** hệ thống tạo bản ghi `waiting_list_entries` với `priority = 'normal'`, `status = 'waiting'`, `decline_count = 0` và trả `HTTP 201` (không chứa trường `priority`). | `waitingListService.registerWaitingList()` → `waitingListRepository.create()`. |
| **AC-01.2** *(Alternative — Slot Available)* | **Given** bác sĩ vẫn còn ít nhất 1 slot `status = 'available'` trong `preferredDate`. **When** bệnh nhân gửi `POST /api/waiting-list`. **Then** hệ thống **không** tạo bản ghi chờ; trả `HTTP 200` kèm danh sách `availableSlots` và cờ `redirect: true` để bệnh nhân đặt lịch trực tiếp. | Kiểm tra `slotRepository.listAvailableByDoctor(doctorId, preferredDate)` trước khi tạo. |
| **AC-01.3** *(Exception — Duplicate)* | **Given** bệnh nhân đã có bản ghi chờ đang hoạt động (`status IN ('waiting', 'offered')`) cho cùng `doctorId` và `preferredDate`. **When** gửi đăng ký lặp lại. **Then** từ chối với `HTTP 409 Conflict`. | Kiểm tra ứng dụng + ràng buộc cuối tại DB bằng partial unique index `one_active_waitlist_per_patient_doctor_date`. |
| **AC-01.4** *(Validation & Replace Appointment)* | **Given** thiếu trường bắt buộc, `preferredDate` sai định dạng hoặc trong quá khứ → trả `HTTP 400`. Nếu `doctorId` không tồn tại → `HTTP 404`. Nếu truyền `replaceAppointmentId`: phải tồn tại (`404`), thuộc chính bệnh nhân đang gọi (`403`), và đang ở trạng thái hoạt động `booked`/`confirmed` (`409` nếu đã `cancelled`). | Validate đầu vào tại `waitingListService`, truy vấn `doctorRepository.findById` và `appointmentRepository.findById`. |
| **US-04** | Bệnh nhân xem danh sách các yêu cầu chờ của chính mình và trạng thái từng yêu cầu. | Endpoint `GET /api/my-waiting-list` (`role: patient`), chỉ trả bản ghi của `req.user.patientId`, ẩn `priority`. |
| **US-05** | Bệnh nhân tự hủy yêu cầu chờ đang ở trạng thái `waiting` của chính mình. | Endpoint `DELETE /api/my-waiting-list/:id` (`role: patient`), kiểm tra quyền sở hữu ở tầng service (`403`), cập nhật có điều kiện `status = 'waiting' -> 'cancelled'`. |

---

## 2. Business Rules cần hiện thực

| Mã BR / Q | Nội dung quy tắc | Nguồn | Nơi thực thi trong `TASK-02` |
|---|---|---|---|
| **BR#1** | Một lịch khám / đăng ký chờ thuộc về 1 bác sĩ (và chuyên khoa tương ứng của bác sĩ đó). | `WB-3`, `Step4` | Lấy `specialization_id` trực tiếp từ bản ghi `doctors` trong DB (không tin giá trị client gửi). |
| **BR#7** | Chỉ coi slot đang ở trạng thái `'available'` là khả dụng để đặt trực tiếp. | `WB-3`, `HT-BR` | Tái sử dụng `slotRepository.listAvailableByDoctor()` (đã lọc `s.status = 'available'`). |
| **BR#9** | Bệnh nhân chỉ được thao tác trên dữ liệu của chính mình (chống BOLA/IDOR). | `WB-3`, `R-SEC-01`, `10-nguyen-tac` | Kiểm tra `appointment.patientId === patientId` và `entry.patientId === patientId` bắt buộc tại tầng Service; trả `403`. |
| **Q1 / Q10** | Đăng ký mới của bệnh nhân mặc định `priority = 'normal'`; trường `priority` phải bị **ẩn hoàn toàn** khỏi mọi response trả về cho vai trò `patient`. | `Step4`, `Step5.1` (`R-SEC-01`) | Hàm `toPatientDto()` trong `waitingListService` chỉ whitelist các trường được phép trả về cho bệnh nhân. |
| **Q9** | Cho phép gắn `replace_appointment_id` (lịch hẹn hiện tại sẽ được thay thế nguyên tử khi chấp nhận offer sau này). | `Step4`, `AC-01.4` | Xác thực và lưu `replace_appointment_id` (nullable) khi đăng ký `US-01`. |

---

## 3. Thành phần, Service, API và Utility liên quan

| Thành phần | Trạng thái | Mối liên hệ với `TASK-02` | Cách sử dụng / thay đổi |
|---|---|---|---|
| `src/middleware/demoAuth.js` | **Reuse** | Xác thực `X-Demo-User-Id` và gán `req.user`. | Gắn trực tiếp vào các route mới, không sửa đổi. |
| `src/middleware/requireRole.js` | **Reuse** | Chặn vai trò không phải `patient` (`HTTP 403`). | Gắn `requireRole("patient")` cho 3 endpoint mới. |
| `src/errors.js` (`httpError`) | **Reuse** | Chuẩn hóa lỗi HTTP (`statusCode`, `message` tiếng Việt). | Dùng trong `waitingListService`. |
| `src/utils/validate.js` (`toInt`, `required`) | **Reuse** | Parse và kiểm tra tham số bắt buộc. | Dùng trong `waitingListService`. |
| `src/repositories/slotRepository.js` | **Reuse** | Đã có sẵn `listAvailableByDoctor(doctorId, date)`. | Gọi trực tiếp từ `waitingListService` cho `AC-01.2`. |
| `src/repositories/doctorRepository.js` | **Extend** | Chưa có hàm tìm 1 bác sĩ theo `id`. | Bổ sung `findById(id)` (SQL tham số hóa, trả `id, name, specializationId`). |
| `src/repositories/appointmentRepository.js` | **Extend** | Chưa có hàm lấy nhanh `id, patientId, slotId, status` theo `id` không cần join nặng. | Bổ sung `findById(id)` (SQL tham số hóa) phục vụ kiểm tra `replaceAppointmentId` (`AC-01.4`). |
| `src/db/migrate.js` | **Extend** | Cần tạo bảng `waiting_list_entries` và partial unique index. | Thêm `CREATE TABLE IF NOT EXISTS waiting_list_entries` và `CREATE UNIQUE INDEX IF NOT EXISTS one_active_waitlist_per_patient_doctor_date` (idempotent). |
| `src/repositories/waitingListRepository.js` | **New** | Truy cập dữ liệu bảng `waiting_list_entries`. | Chứa thuần SQL tham số hóa (`$1, $2, ...`), không chứa logic nghiệp vụ hay mã HTTP. |
| `src/services/waitingListService.js` | **New** | Xử lý toàn bộ nghiệp vụ `US-01`, `US-04`, `US-05`. | Hỗ trợ dependency injection qua `createWaitingListService(deps)` để Unit Test mock repository dễ dàng; không gọi service khác (`Nguyên tắc III`). |
| `src/routes/waitingList.routes.js` | **New** | Khai báo 3 REST endpoint cho bệnh nhân. | Chỉ nhận/trả HTTP và gọi `waitingListService`. |
| `server.js` | **Extend** | Mount router mới vào `/api`. | Thêm `app.use("/api", waitingListRoutes)` trước handler 404 `/api`. |

---

## 4. Data Entity, DTO & Trạng thái dữ liệu

### 4.1. Bảng mới: `waiting_list_entries` (PostgreSQL)

```sql
create table if not exists waiting_list_entries (
  id serial primary key,
  patient_id integer not null references patients(id),
  doctor_id integer not null references doctors(id),
  specialization_id integer not null references specializations(id),
  preferred_date date not null,
  priority varchar(20) not null default 'normal' check (priority in ('normal', 'medium', 'high')),
  status varchar(20) not null default 'waiting' check (status in ('waiting', 'offered', 'fulfilled', 'cancelled', 'paused')),
  decline_count integer not null default 0 check (decline_count >= 0),
  replace_appointment_id integer references appointments(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists one_active_waitlist_per_patient_doctor_date
  on waiting_list_entries(patient_id, doctor_id, preferred_date)
  where status in ('waiting', 'offered');
```

### 4.2. Patient DTO (`toPatientDto`)
Trường trả về cho `patient`: `id`, `patientId`, `doctorId`, `doctorName`, `specializationId`, `specialization`, `preferredDate` (`YYYY-MM-DD`), `status`, `declineCount`, `replaceAppointmentId`, `createdAt`.  
**Tuyệt đối không trả về:** `priority` (`Q10`, `R-SEC-01`).

### 4.3. State Transitions trong phạm vi `TASK-02`
- Tạo mới (`POST /api/waiting-list`): `-> waiting` (với `priority = 'normal'`, `decline_count = 0`).
- Hủy bởi bệnh nhân (`DELETE /api/my-waiting-list/:id`): `waiting -> cancelled` (cập nhật có điều kiện `WHERE status = 'waiting'`).

---

## 5. Source Code hiện có đã xem xét

- `server.js` (mount routes tại dòng 26–28, error middleware dòng 38–42).
- `src/db/migrate.js` (cấu trúc 6 bảng hiện hữu, migration idempotent).
- `src/repositories/slotRepository.js` (`listAvailableByDoctor` dòng 39–47).
- `src/repositories/doctorRepository.js`, `src/repositories/appointmentRepository.js`.
- `src/services/appointmentService.js`, `src/services/slotService.js` (mẫu error handling, ownership check).
- `src/routes/appointments.routes.js` (mẫu route + `demoAuth` + `requireRole`).
- `tests/api.test.js` (chuẩn test dùng `node:test` và `node:assert/strict`).

---

## 6. Coding Conventions & Technical Constraints (từ `10-nguyen-tac-va-rang-buoc.md`)

1. **Nguyên tắc I:** Giữ nguyên 100% hợp đồng của 16 endpoint cũ và 14 integration test hiện có.
2. **Nguyên tắc II:** **Không thêm dependency runtime** (chỉ dùng `express`, `pg`, và `node:test` / `node:assert/strict`).
3. **Nguyên tắc III:** Phân lớp nghiêm ngặt `Route -> Service -> Repository`. Service **không** gọi service khác; chỉ gọi repository.
4. **Nguyên tắc IV:** SQL thuần tham số hóa (`$1, $2, ...`), không ORM, không nối chuỗi giá trị người dùng.
5. **Nguyên tắc V:** Chuyển trạng thái đơn lẻ (`DELETE /api/my-waiting-list/:id`) dùng câu lệnh cập nhật có điều kiện (`WHERE id = $1 AND patient_id = $2 AND status = 'waiting' RETURNING id`); bảo vệ chống trùng bằng partial unique index ở DB.
6. **Thông báo lỗi:** Tiếng Việt, ngắn gọn, tuyệt đối không lộ tên bảng/SQL/stack trace PostgreSQL.
7. **Idempotent migration:** `migrate.js` chạy lại nhiều lần không lỗi và không ghi đè dữ liệu.

---

## 7. Dependencies, Technical Risks & Các mục `[Cần xác nhận]`

### 7.1. Technical Risks
- **Rủi ro múi giờ (`HT-GAP-23`):** Server chạy UTC trong khi bệnh viện vận hành tại Việt Nam (`UTC+7`). So sánh `preferredDate` với ngày hiện tại cần dùng ngày UTC hoặc hàm chuẩn hóa nhất quán (và ghi nhận rủi ro lệch ngày trong khoảng `00:00–07:00 UTC+7`).
- **Rủi ro ID tuần tự (`R-SEC-01`):** Hệ thống hiện tại dùng `serial primary key` đồng nhất trên cả 6 bảng cũ; `TASK-02` giữ `serial` để nhất quán schema demo nhưng bắt buộc kiểm tra ownership `entry.patientId === patientId` tại Service layer để chống IDOR.

### 7.2. Các điểm `[Cần xác nhận]` (không tự đặt quy tắc ngầm)
1. **`[Cần xác nhận]` `doctor_id IS NULL` (đăng ký chỉ theo chuyên khoa):** `Step5.2` (Open Question #1) chưa chốt luật kiểm tra slot trống và chặn trùng khi `doctor_id IS NULL`. **Trong phạm vi `TASK-02`**, yêu cầu bắt buộc `doctorId` (`NOT NULL`) theo đúng `BR#1`; nếu mở rộng đăng ký theo chuyên khoa sẽ bổ sung sau khi Human chốt.
2. **`[Cần xác nhận]` Hủy yêu cầu chờ khi đang có offer `pending` (`status = 'offered'`):** `Step5.2` (Missing Requirement #2) nêu cần hủy đồng thời offer và nhả slot `reserved`, nhưng bảng `reschedule_offers` thuộc `TASK-01`/`TASK-05`. **Trong phạm vi `TASK-02`**, `DELETE /api/my-waiting-list/:id` chỉ cho hủy khi `status = 'waiting'` và trả `HTTP 409` nếu đang `'offered'` (sẽ mở rộng tích hợp khi `TASK-05` hoàn thành).
3. **`[Cần xác nhận]` Ranh giới múi giờ cho `preferredDate`:** Hiện dùng ngày hiện tại theo định dạng `YYYY-MM-DD` (có thể inject `nowProvider` trong service để hỗ trợ test và dễ chuyển sang múi giờ `Asia/Ho_Chi_Minh` khi chốt).

---

## 8. Human Review Checklist (Bước 1)

- [x] Task Context bám đúng `TASK-02`, không đưa thông tin thừa từ `TASK-04`/`TASK-05`/`TASK-06`.
- [x] User Story (`US-01`, `US-04`, `US-05`), Acceptance Criteria (`AC-01.1`–`01.4`) và Business Rules (`BR#1`, `BR#7`, `BR#9`, `Q1`, `Q9`, `Q10`) đã được xác định đầy đủ.
- [x] Ưu tiên tái sử dụng `demoAuth`, `requireRole`, `httpError`, `validate`, `slotRepository.listAvailableByDoctor`.
- [x] Data entity và Patient DTO nhất quán với API Contract và yêu cầu ẩn `priority`.
- [x] Mọi điểm chưa chốt đã được đánh dấu rõ `[Cần xác nhận]` thay vì tự suy luận.
- [x] Đủ điều kiện chuyển sang **Bước 2: AI-Assisted Coding**.
