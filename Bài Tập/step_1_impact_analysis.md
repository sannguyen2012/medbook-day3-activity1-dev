# Step 1: Impact Analysis — MedBook Dynamic Appointment Rescheduling & Waiting List Management

> **Vai trò:** Software Architect  
> **Đầu vào:** Requirement Context (6 tệp Markdown từ Activity 1) + Current System Context (MedBook 6 bảng PostgreSQL, 15 REST API, 12 Business Rules)  
> **Nguyên tắc:** Không đề xuất phương án kiến trúc ở bước này; không thiết kế lại toàn bộ hệ thống; không tự tạo Business Rule mới. Các điểm còn thiếu thông tin được đánh dấu rõ **"Cần xác nhận"**.

---

## 1. Task-Specific Context (Ngữ cảnh chuyên biệt cho Impact Analysis)

### 1.1. User Stories & Acceptance Criteria trọng tâm (Phạm vi MVP - Release 1)
- **Must Have (7 US):**
  - `US-01` (Patient đăng ký danh sách chờ) — kiểm thử bởi `AC-01.1`, `AC-01.2`, `AC-01.3`, `AC-01.4`.
  - `US-02` (Patient nhận thông báo đề xuất slot sớm nhất trong `<= 2` phút).
  - `US-03` (Patient phản hồi chấp nhận / từ chối / hết hạn offer) — kiểm thử bởi `AC-03.1`, `AC-03.2`, `AC-03.3`, `AC-03.4`, `AC-03.5`.
  - `US-06` (Hệ thống tự động lọc & xếp hạng ứng viên cho slot trống; Staff xem danh sách) — kiểm thử bởi `AC-06.1`, `AC-06.2`, `AC-06.3`, `AC-06.4`.
  - `US-07` (Staff thêm bệnh nhân đăng ký qua quầy/điện thoại vào danh sách chờ).
  - `US-08` (Staff cập nhật mức độ khẩn cấp `normal/medium/high` cho hồ sơ chờ).
  - `US-10` (Staff xác nhận lịch hẹn `booked -> confirmed` từ đề xuất đổi lịch).
- **Should Have có tác động trực tiếp đến thiết kế dữ liệu/vận hành MVP (4 US):**
  - `US-04`, `US-05` (Patient xem trạng thái / tự hủy yêu cầu chờ), `US-09` (Staff theo dõi trạng thái offer & `delivery_failed`), `US-12` (Thông báo bác sĩ — trong MVP áp dụng quy trình thủ công thay thế để tuân thủ `BR#4`).
- **Out of Scope trong Release 1:** `US-11` (Could Have), `US-13`, `US-14` (Won't Have — vai trò `admin`, cấu hình động và báo cáo BI lùi sang Release 2 theo `Q2`).

### 1.2. Business Rules & Quyết định nghiệp vụ liên quan
- **Ràng buộc cốt lõi hiện hữu:** `BR#1` (1 lịch - 1 bác sĩ), `BR#2` (không trùng giờ khám), `BR#3` (1 slot tối đa 1 bệnh nhân), `BR#4` (báo bác sĩ khi xác nhận — dùng workaround thủ công ở MVP), `BR#5` (nhân viên đổi lịch), `BR#7` (chỉ đặt slot hợp lệ, lỗi `HTTP 409`), `BR#8` (đồng bộ trạng thái `appointments` & `slots`), `BR#9` (phân quyền sở hữu dữ liệu), `BR#10` (chỉ `staff` xác nhận `booked -> confirmed`, không thao tác trên `cancelled`), `BR#11` (không mở lại slot còn lịch hoạt động), `BR#12` (giữ 2 vai trò `patient/staff`).
- **Quyết định mới đã chốt (`Q1`–`Q12`):**
  - `BR#6` mở rộng có phạm vi (`Q12`): bệnh nhân được chấp nhận/từ chối offer hợp lệ; bước xác nhận cuối giữ ở `staff` (`Q3`, `BR#10`).
  - Xếp hạng ứng viên (`Q1`, `Q5`): `priority (high > medium > normal)` -> `created_at ASC` -> `waiting_list_id ASC`; gửi offer tuần tự từng người cho **01 slot sớm nhất** (`Q6`).
  - Tạm giữ slot (`Q7`) & Timeout (`Q4`): bổ sung trạng thái `slots.status = 'reserved'` với TTL `15 phút` mặc định (`5 phút` nếu giờ khám còn `< 2 giờ`).
  - Thông báo & Độ tin cậy (`Q8`): In-app + SMS/Email; retry tối đa 3 lần trong 2 phút; nếu thất bại chuyển `delivery_failed`, không đếm timeout và cảnh báo `staff`.
  - Đổi lịch nguyên tử (`Q9`): hủy lịch cũ (`cancelled`, nhả slot cũ) và tạo lịch mới (`booked`) trong cùng 1 transaction.
  - Quyền riêng tư (`Q10`): bệnh nhân chỉ thấy yêu cầu của mình; chỉ `staff` được xem/gán nhãn khẩn cấp.

### 1.3. Existing Modules/Services, APIs & Database Entities liên quan
- **Database Entities (PostgreSQL — 6 bảng hiện có):** `patients`, `users`, `specializations`, `doctors`, `slots` (`status: available/booked`), `appointments` (`status: booked/confirmed/cancelled`, index `one_active_appointment_per_slot`).
- **Existing REST APIs (`/api`):**
  - Auth: `GET /demo-users`, `POST /demo-login`, `GET /me`.
  - Doctors & Slots: `GET /specializations`, `GET /doctors`, `GET /doctors/:id/slots`, `GET /slots/available`, `GET /slots`, `POST /slots`, `PUT /slots/:id`.
  - Appointments: `POST /appointments`, `GET /my-appointments`, `GET /appointments`, `POST /appointments/:id/confirm`, `POST /appointments/:id/cancel`.

### 1.4. Technical, Security & Privacy Constraints
- **Data Consistency & Concurrency (`R-05`):** Không phá vỡ partial unique index `one_active_appointment_per_slot`; chống race condition khi chấp nhận offer đồng thời hoặc sát mốc hết hạn.
- **SLA & Audit (`Q11`, `R-09`):** Thời gian từ lúc hủy lịch đến lúc phát đề xuất `<= 2 phút`; bắt buộc lưu audit log mọi chuyển đổi trạng thái `slots` và `offers`.
- **Security & Privacy (`BR#9`, `Q10`, `R-10`):** Ngăn truy cập trái phép (BOLA/IDOR) giữa các bệnh nhân; không trả trường `priority` trong API response của vai trò `patient`.
- **Backward Compatibility:** Toàn bộ 15 REST API hiện có phải tiếp tục hoạt động bình thường với luồng đặt/hủy/xác nhận lịch truyền thống.

### 1.5. Open Questions / Assumptions cần lưu ý trước khi thiết kế kiến trúc
1. **Quy tắc tạm dừng sau 3 lần từ chối (`paused`):** Đã nêu ở `AC-03.2` và `R-07`, nhưng chưa được đồng bộ vào `BusinessRules.md` — **Cần xác nhận** cơ chế mở lại từ `paused -> waiting` (bệnh nhân tự kích hoạt hay phải qua `staff`?).
2. **Đăng ký chờ theo Chuyên khoa (`specialization_id`) không chỉ định Bác sĩ (`doctor_id IS NULL`):** `US-01` cho phép chọn "bác sĩ hoặc chuyên khoa", nhưng `AC-01.2` và `AC-01.3` mới mô tả kiểm tra trùng/còn slot theo bác sĩ — **Cần xác nhận** luật kiểm tra trùng lặp và kiểm tra slot khả dụng khi bệnh nhân chỉ chọn chuyên khoa.
3. **Hiệu ứng dây chuyền (Cascading Slot Release) tại `AC-03.1`:** Khi bệnh nhân chấp nhận slot sớm hơn và hệ thống hủy lịch cũ để trả slot cũ về `available` (`Q9`), **Cần xác nhận** slot cũ vừa giải phóng có tự động kích hoạt ngay một chu trình lọc danh sách chờ mới (`US-06`) hay không.
4. **Cơ sở hạ tầng kênh gửi SMS/Email thực tế (`Q8`):** Chưa có thông tin nhà cung cấp (SMTP/Twilio/Mock gateway cho môi trường workshop) — **Cần xác nhận** trước giai đoạn triển khai.

---

## 2. Phân loại Tác động (Reuse / Extend / New)

### 2.1. Thành phần hiện có có thể Reuse
- **Auth Module (`users`, `GET /me`, `POST /demo-login`):** Tái sử dụng hoàn toàn 2 vai trò `patient` và `staff` (`BR#12`, `Q2`).
- **Master Data Module (`patients`, `doctors`, `specializations` và các GET API):** Tái sử dụng để tra cứu thông tin bệnh nhân, bác sĩ, chuyên khoa khi đăng ký chờ và lọc ứng viên (`US-01`, `US-06`, `US-07`).
- **Appointment Confirmation API (`POST /appointments/:id/confirm`):** Tái sử dụng trực tiếp để `staff` xác nhận lịch được tạo từ offer (`US-10`, `BR#10`, `Q3`).
- **Partial Unique Index `one_active_appointment_per_slot`:** Tái sử dụng làm tuyến phòng thủ cuối cùng ở tầng Database chống double-booking (`BR#3`, `AC-03.4`).

### 2.2. Thành phần hiện có cần Extend / Modify
- **Slot Management Module (`slots` table, `GET /slots/available`, `PUT /slots/:id`, `POST /appointments`):**
  - Mở rộng enum/check constraint `slots.status` từ `('available', 'booked')` thành `('available', 'reserved', 'booked')` (`Q7`, `R-03`).
  - Đảm bảo `GET /slots/available` và `POST /appointments` không trả về / không cho đặt trực tiếp slot đang ở trạng thái `reserved` (`BR#7`, `AC-06.4`).
  - Kiểm tra ràng buộc `BR#11` trên `PUT /slots/:id` không cho đánh dấu bận hoặc mở lại slot đang `reserved` cho offer hợp lệ (hoặc phải hủy offer trước — **Cần xác nhận** quy tắc ưu tiên khi `staff` khóa slot đang `reserved`).
- **Appointment Service (`POST /appointments/:id/cancel`):**
  - Mở rộng hook/event ngay sau khi hủy lịch thành công (`appointment = 'cancelled'`, slot trở về khả dụng) để kích hoạt luồng tìm kiếm ứng viên danh sách chờ (`US-06`, `AC-06.1`).
  - Mở rộng khả năng tạo lịch hẹn nội bộ (từ luồng chấp nhận offer) kèm hủy lịch hẹn cũ (`replace_appointment_id`) trong cùng 1 DB transaction (`US-03`, `Q9`, `AC-03.1`).

### 2.3. Thành phần mới cần bổ sung
- **Waiting List Module (`waiting_list_entries` table + REST APIs):** Quản lý đăng ký chờ của `patient` (`US-01`, `US-04`, `US-05`), đăng ký tại quầy (`US-07`), gán nhãn khẩn cấp (`US-08`).
- **Matching & Offer Orchestration Engine (`reschedule_offers` table + REST APIs + Timeout Worker):** Lọc, xếp hạng ứng viên (`US-06`), khóa slot `reserved`, phát offer tuần tự (`Q5`, `Q6`), tiếp nhận phản hồi (`US-03`), xử lý hết hạn `15/5 phút` (`Q4`, `AC-03.3`), chuyển tiếp ứng viên kế tiếp.
- **Notification Subsystem (`notifications` table + Delivery/Retry Worker):** Gửi thông báo In-app và SMS/Email (`US-02`), thực hiện cơ chế retry 3 lần trong 2 phút, ghi nhận `delivery_failed` và cảnh báo `staff` (`Q8`, `US-09`).
- **Audit Log Component (`audit_logs` table):** Ghi nhận bất biến mọi chuyển đổi trạng thái của `slots`, `waiting_list_entries`, `reschedule_offers`, `appointments` (`R-09`).

### 2.4. Business Flows & Integration Points bị ảnh hưởng
1. **Cancellation-to-Rescheduling Flow:** `POST /appointments/:id/cancel` -> kích hoạt Matching Engine -> khóa `slots.status = 'reserved'` -> gửi Notification -> chờ phản hồi.
2. **Offer Acceptance & Atomic Swap Flow:** Patient accept offer -> validate `BR#2`, `BR#3`, `BR#7`, `BR#9`, TTL -> tạo `appointment (booked)` + cập nhật `slot (booked)` + (nếu có) hủy `replace_appointment_id` & giải phóng slot cũ -> Staff xác nhận qua `POST /appointments/:id/confirm` -> Staff thông báo thủ công bác sĩ (`BR#4` workaround).
3. **Timeout / Decline / Delivery-Failure Escalation Flow:** Offer hết hạn hoặc bị từ chối -> chuyển ứng viên kế tiếp (hoặc nhả slot về `available`). Nếu gửi lỗi sau 3 lần retry -> dừng đếm timeout và cảnh báo `staff` (`Q8`).

---

## 3. Ma trận Impact Analysis (Traceability Matrix)

| Requirement | Module / Component Impact | Loại thay đổi | API / Data liên quan | Mức độ |
|---|---|---|---|---|
| `US-01` / `AC-01.1`–`01.4` / `BR#2`, `Q10` | Auth, Master Data (`doctors`, `specializations`) | **Reuse** | `GET /doctors`, `GET /specializations`, `GET /me` | Low |
| `US-01`, `US-07`, `US-08` / `AC-01.1`–`01.4` / `Q1`, `Q9`, `Q10` | Waiting List Module | **New** | Bảng mới `waiting_list_entries`; API mới `POST /waiting-list`, `POST /staff/waiting-list`, `PATCH /staff/waiting-list/:id/priority` | High |
| `US-01` / `AC-01.2` / `BR#7` | Slot Service | **Reuse / Extend** | Kiểm tra `slots` còn `available` theo bác sĩ/chuyên khoa & ngày trước khi cho đăng ký chờ | Medium |
| `US-06` / `AC-06.1`–`06.4` / `BR#2`, `BR#7`, `BR#8`, `Q1`, `Q5`, `Q7` | Appointment Service (`cancel`), Slot Service | **Extend** | `POST /appointments/:id/cancel` (phát sự kiện slot trống); mở rộng `slots.status` thêm `'reserved'`; bảo vệ `POST /appointments` & `GET /slots/available` | High |
| `US-06` / `AC-06.1`–`06.4` / `Q1`, `Q5`, `Q6`, `Q11` | Matching & Offer Engine | **New** | Bảng mới `reschedule_offers`; API `GET /staff/slots/:id/candidates`; dịch vụ lọc & xếp hạng ứng viên (`<= 2 phút`) | High |
| `US-02` / `Q6`, `Q8`, `Q11`, `R-09` | Notification Subsystem | **New** | Bảng mới `notifications`; API in-app `GET /my-notifications`; bộ gửi & retry SMS/Email (3 lần/2 phút) | High |
| `US-03` / `AC-03.1`–`03.5` / `BR#2`, `BR#3`, `BR#6 (Q12)`, `BR#7`, `BR#9`, `Q3`, `Q4`, `Q9` | Offer Orchestration & Appointment Service | **New / Extend** | API `POST /offers/:id/accept`, `POST /offers/:id/decline`; transaction nguyên tử cập nhật `reschedule_offers`, `waiting_list_entries`, `slots`, `appointments` (tạo mới + hủy lịch cũ nếu có); Timeout Scheduler (`15/5 phút`) | High |
| `US-10` / `BR#4`, `BR#10`, `Q3` | Appointment Service (`confirm`) | **Reuse** | `POST /appointments/:id/confirm` (giữ nguyên luồng `booked -> confirmed`) | Low |
| `US-04`, `US-05` / `BR#9`, `Q10` (Should Have) | Waiting List Module | **New** | API `GET /my-waiting-list`, `DELETE /my-waiting-list/:id` (ẩn `priority` với `patient`) | Medium |
| `US-09` / `Q4`, `Q8` (Should Have) | Offer Monitoring & Notification | **New** | API `GET /staff/offers` lọc theo trạng thái (`pending`, `delivery_failed`, `expired`) | Medium |
| `US-12` / `BR#4`, `Q2`, `Q8` (Should Have) | Notification Subsystem / Quy trình vận hành | **New (Post-MVP)** | MVP áp dụng quy trình thủ công báo bác sĩ sau `US-10`; Release 1.1 bổ sung gửi email/SMS tự động khi `confirmed` | Low (MVP) |
| `R-09` / `Q11` (NFR) | Audit Log Component | **New** | Bảng mới `audit_logs` ghi vết chuyển đổi trạng thái `slots`, `offers`, `waiting_list_entries`, `appointments` | Medium |

---

## 4. Human Checkpoint (Rà soát Bước 1)

- [ ] **Task-specific Context:** Đã trích xuất đủ 7 US Must Have, 13 AC, 12 BR và 12 quyết định Q1–Q12 chưa?
- [ ] **Phân loại Reuse / Extend / New:** Việc mở rộng `slots.status` thêm `'reserved'` và tái sử dụng `POST /appointments/:id/confirm` có hợp lý và giảm thiểu xáo trộn hệ thống hiện tại chưa?
- [ ] **Rủi ro & Tác động ngược:** Có API hiện hữu nào bị phá vỡ tương thích ngược khi thêm trạng thái `'reserved'` trên `slots` không (ví dụ: giao diện Dashboard của `staff` đếm số slot trống)?
- [ ] **4 Open Questions kỹ thuật:** Nhóm cần xác nhận quy tắc cho (1) mở khóa trạng thái `paused`, (2) `doctor_id` nullable khi chọn chuyên khoa, (3) cascading slot release ở `AC-03.1`, và (4) nhà cung cấp SMS/Email trước khi chốt thiết kế chi tiết.