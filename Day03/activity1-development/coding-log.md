# Coding Log — TASK-02: Patient Waiting List Registration & Self-Service Management

> **Bước:** Bước 2 — AI-Assisted Coding (Activity 1, Day 3)  
> **Task ID:** `TASK-02`  
> **Cơ sở:** `Day03/activity1-development/development-context.md`, `context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md`

---

## 1. Coding Task đã thực hiện

Triển khai hoàn chỉnh tầng Database Migration, Repository, Service và REST API cho 3 chức năng tự phục vụ danh sách chờ của bệnh nhân:
- `POST /api/waiting-list` (`US-01`: `AC-01.1`, `AC-01.2`, `AC-01.3`, `AC-01.4`)
- `GET /api/my-waiting-list` (`US-04`)
- `DELETE /api/my-waiting-list/:id` (`US-05`)

---

## 2. Các file và thành phần đã tạo mới / thay đổi

| File | Hành động | Mô tả chi tiết |
|---|---|---|
| `src/db/migrate.js` | **Extend** | Thêm `CREATE TABLE IF NOT EXISTS waiting_list_entries` và partial unique index `one_active_waitlist_per_patient_doctor_date` (`WHERE status IN ('waiting', 'offered')`). Đảm bảo idempotent, không sửa 6 bảng cũ. |
| `src/repositories/doctorRepository.js` | **Extend** | Bổ sung `findById(id)` bằng SQL tham số hóa (`$1`) để xác thực bác sĩ tồn tại và lấy `specializationId` từ DB. |
| `src/repositories/appointmentRepository.js` | **Extend** | Bổ sung `findById(id)` bằng SQL tham số hóa (`$1`) phục vụ kiểm tra `replaceAppointmentId` mà không gọi chéo sang `appointmentService` (`Nguyên tắc III`). |
| `src/repositories/waitingListRepository.js` | **New** | Chứa toàn bộ truy vấn SQL thuần tham số hóa cho `waiting_list_entries`: `findById`, `findDetailedById`, `findActiveDuplicate`, `create`, `listByPatient`, `cancelWaitingById` (atomic conditional update). |
| `src/services/waitingListService.js` | **New** | Chứa toàn bộ business logic, validation ngày hợp lệ/không trong quá khứ, kiểm tra quyền sở hữu ở tầng service (`BR#9`), `toPatientDto()` ẩn tuyệt đối `priority` (`Q10`), xử lý mã lỗi PG `23505` -> `HTTP 409`, và hỗ trợ dependency injection qua `createWaitingListService(deps)`. |
| `src/routes/waitingList.routes.js` | **New** | Khai báo 3 REST endpoint mới sử dụng lại `demoAuth` và `requireRole("patient")`, chỉ xử lý HTTP request/response và ủy quyền xuống `waitingListService`. |
| `server.js` | **Extend** | Mount `app.use("/api", waitingListRoutes)` giữ nguyên toàn bộ 16 endpoint cũ. |

**Thành phần tái sử dụng không cần sửa đổi:**
- `src/middleware/demoAuth.js`, `src/middleware/requireRole.js`
- `src/errors.js` (`httpError`), `src/utils/validate.js` (`toInt`, `required`)
- `src/repositories/slotRepository.js` (`listAvailableByDoctor`)

---

## 3. Business Rules & Acceptance Criteria đã hiện thực

| Mã | Hiện thực tại | Cơ chế bảo vệ |
|---|---|---|
| **AC-01.1** | `waitingListService.registerWaitingList` + `waitingListRepository.create` | Tạo mới với `priority = 'normal'`, `status = 'waiting'`, `decline_count = 0`; trả `HTTP 201`; `toPatientDto()` loại bỏ trường `priority`. |
| **AC-01.2** | `waitingListService.registerWaitingList` + `slotRepository.listAvailableByDoctor` | Nếu còn slot `available` -> không insert DB, trả `HTTP 200` với `redirect: true` và `availableSlots`. |
| **AC-01.3** | `waitingListService.registerWaitingList` + index `one_active_waitlist_per_patient_doctor_date` | Kiểm tra trước qua `findActiveDuplicate` + bắt lỗi PostgreSQL `23505` (tuyến phòng thủ cuối khi gửi đồng thời) -> trả `HTTP 409`. |
| **AC-01.4** | `waitingListService.registerWaitingList` | Kiểm tra định dạng & ngày lịch hợp lệ (`isValidCalendarDate`), không cho ngày quá khứ (`400`), bác sĩ tồn tại (`404`), `replaceAppointmentId` tồn tại (`404`), đúng chủ sở hữu (`403`), đang hoạt động `booked/confirmed` (`409`). |
| **BR#1** | `waitingListService.registerWaitingList` | `specializationId` lấy trực tiếp từ `doctor.specializationId` trong DB. |
| **BR#9 / R-SEC-01** | `waitingListService` (`registerWaitingList`, `cancelMyWaitingList`) | Kiểm tra `patientId` bắt buộc tại tầng Service; trả `HTTP 403` khi truy cập tài nguyên của bệnh nhân khác. |
| **Q10** | `waitingListService.toPatientDto` | Whitelist các trường trả về, ẩn hoàn toàn `priority` với vai trò `patient`. |
| **US-04** | `GET /api/my-waiting-list` | Chỉ truy vấn bản ghi theo `req.user.patientId`, lọc qua `toPatientDto`. |
| **US-05** | `DELETE /api/my-waiting-list/:id` | Kiểm tra tồn tại (`404`), quyền sở hữu (`403`), trạng thái `'waiting'` (`409`), và dùng câu lệnh `UPDATE ... WHERE id = $1 AND patient_id = $2 AND status = 'waiting' RETURNING id` (`Nguyên tắc V`). |

---

## 4. Các giả định & Nội dung ngoài phạm vi (còn lại cho các Task sau)

- **Giả định đã ghi nhận từ `development-context.md`:**
  1. `doctorId` là bắt buộc (`NOT NULL`) trong `TASK-02` vì Open Question `doctor_id IS NULL` chưa được chốt.
  2. Hủy yêu cầu chờ khi đang `status = 'offered'` hiện trả `HTTP 409`; luồng tự động hủy offer & nhả slot `reserved` sẽ tích hợp khi `TASK-05` hoàn thành.
  3. So sánh ngày quá khứ dùng ngày hiện tại theo UTC (`nowProvider`), ghi nhận rủi ro múi giờ `HT-GAP-23`.
- **Nội dung còn lại (thuộc các Task tiếp theo trong `task-plan.md`):**
  - `TASK-03`: API nhân viên đăng ký hộ (`US-07`) và cập nhật `priority` (`US-08`).
  - `TASK-04`–`TASK-06`: Matching Engine, Offer Accept/Decline, Outbox Worker, Notification & Timeout Sweeper.
  - `TASK-07`: Tích hợp giao diện Frontend (`public/js/views/patient.js`).
