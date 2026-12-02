# Step 5.2: Requirement Traceability Review

> **Vai trò:** Software Architecture Reviewer  
> **Đầu vào:** Requirement Context (14 US, 13 AC, 12 BR, 12 Q, 10 R từ Activity 1) + Design Context (`Step3`, `Step4`, `Step5.1`)  
> **Mục tiêu:** Đảm bảo 100% yêu cầu MVP, AC và Business Rules đều có thành phần kiến trúc hỗ trợ, không có component dư thừa, và nhận diện chính xác mọi khoảng trống còn tồn đọng.

---

## 1. Requirement Traceability Matrix

### 1.1. Truy vết User Stories (US-01 đến US-14)

| Requirement | MoSCoW | Component chịu trách nhiệm | Status | Notes |
|---|---|---|---|---|
| **US-01** (Patient đăng ký danh sách chờ) | Must Have | `WaitingListModule`, `SlotManagementService`, `MasterDataModule`, `AuthMiddleware` | **Có** | Đáp ứng `AC-01.1`–`01.4`. **Lưu ý:** Cần chốt luật kiểm tra trùng/slot trống khi `doctor_id IS NULL` (chỉ chọn chuyên khoa). |
| **US-02** (Patient nhận thông báo đề xuất slot sớm nhất) | Must Have | `NotificationSubsystem`, `BackgroundWorker`, `Outbox` | **Có** | Đáp ứng SLA `<= 2 phút` (`Q11`), retry 3 lần/2 phút (`Q8`). Phụ thuộc cấu hình cổng SMS/Email thực tế. |
| **US-03** (Patient chấp nhận / từ chối / timeout offer) | Must Have | `MatchingOfferEngine`, `AppointmentService`, `SlotManagementService`, `BackgroundWorker`, `AuditLogService` | **Có** | Đáp ứng đầy đủ 5 kịch bản `AC-03.1`–`03.5`, gồm giao dịch nguyên tử `Q9`, idempotency, và lazy + active timeout `15/5 phút`. |
| **US-06** (Tự động lọc & xếp hạng ứng viên; Staff xem) | Must Have | `MatchingOfferEngine`, `WaitingListModule`, `AppointmentService (cancel)`, `Outbox` | **Có** | Đáp ứng `AC-06.1`–`06.4`, thứ tự `priority -> created_at -> sequence_no` (`Q1`, `Q5`), chuyển slot sang `reserved` (`Q7`). |
| **US-07** (Staff thêm bệnh nhân qua quầy/điện thoại) | Must Have | `WaitingListModule`, `MasterDataModule`, `AuthMiddleware` | **Có** | Qua `POST /staff/waiting-list`; tái sử dụng bảng `patients`. |
| **US-08** (Staff cập nhật mức độ khẩn cấp) | Must Have | `WaitingListModule`, `AuthMiddleware`, `AuditLogService` | **Có** | Qua `PATCH /staff/waiting-list/:id/priority`; giới hạn `role: staff`, lưu vết thay đổi. |
| **US-10** (Staff xác nhận lịch `booked -> confirmed`) | Must Have | `AppointmentService` (Reuse `POST /appointments/:id/confirm`), `AuthMiddleware` | **Có** | Tái sử dụng hoàn toàn API hiện có; bảo toàn `BR#10`. |
| **US-04** (Patient xem trạng thái chờ cá nhân) | Should Have | `WaitingListModule`, `AuthMiddleware` | **Có (Thiết kế sẵn)** | Đã thiết kế endpoint `GET /my-waiting-list` và DTO ẩn `priority` (`Q10`); lên lịch code sau lõi MVP nếu cần cắt giảm effort. |
| **US-05** (Patient hủy đăng ký chờ) | Should Have | `WaitingListModule`, `AuthMiddleware`, `AuditLogService` | **Có (Thiết kế sẵn)** | Endpoint `DELETE /my-waiting-list/:id`; cần bổ sung kiểm tra nếu đang có offer `pending` thì tự động hủy offer & nhả slot. |
| **US-09** (Staff theo dõi trạng thái offer & lỗi gửi) | Should Have | `MatchingOfferEngine`, `NotificationSubsystem` | **Một phần (MVP)** | MVP đã lưu đầy đủ bảng `reschedule_offers`, `notifications` và cảnh báo `delivery_failed`; màn hình lọc chi tiết `GET /staff/offers` triển khai ở đợt nối tiếp. |
| **US-12** (Tự động thông báo bác sĩ qua email/SMS) | Should Have | `NotificationSubsystem` (Post-MVP) / Quy trình thủ công `staff` (MVP) | **Một phần (Workaround)** | Đã thiết kế sẵn `INotificationProvider` để gắn hook sau `confirm` ở Release 1.1; trong MVP dùng checklist nhắc `staff` báo trực tiếp để tuân thủ `BR#4`. |
| **US-11** (Ghi nhận bác sĩ đổi lịch -> đẩy nhóm ảnh hưởng mức `high`) | Could Have | `SlotManagementService` (`PUT /slots/:id`), `WaitingListModule` | **Chưa có (Out of MVP)** | Trong MVP nhân viên xử lý thủ công bằng `PUT /slots/:id` kết hợp `US-07`/`US-08`; schema `waiting_list_entries` đã hỗ trợ mức `high`. |
| **US-13** (Admin cấu hình tham số động) | Won't Have | N/A (Release 2) | **Chưa có (Out of R1)** | Release 1 dùng hằng số cấu hình qua biến môi trường (`15m`, `5m`, `max_declines=3`). |
| **US-14** (Admin báo cáo BI tỷ lệ lấp đầy) | Won't Have | `AuditLogService` / PostgreSQL (dữ liệu nguồn) | **Một phần (Dữ liệu sẵn sàng)** | Bảng `audit_logs` và `reschedule_offers` đã lưu đủ mốc thời gian để trích xuất SQL báo cáo KPI (`Q11`) định kỳ trong Release 1. |

### 1.2. Truy vết 13 Acceptance Criteria cốt lõi
- **`AC-01.1`, `AC-01.2`, `AC-01.3`, `AC-01.4`:** Hỗ trợ đầy đủ bởi `WaitingListModule` + `SlotManagementService` (trả `201 / redirect / 400 / 409`, gắn `replace_appointment_id`).
- **`AC-06.1`, `AC-06.2`, `AC-06.3`, `AC-06.4`:** Hỗ trợ đầy đủ bởi `MatchingOfferEngine` + `Outbox/Worker` + `SlotManagementService` (`reserved`, `HTTP 409`).
- **`AC-03.1`, `AC-03.2`, `AC-03.3`, `AC-03.4`, `AC-03.5`:** Hỗ trợ đầy đủ bởi `MatchingOfferEngine` + `AppointmentService (bookFromOfferAtomic)` + `Timeout Sweeper` (`HTTP 200 / 403 / 409 / 410`).

### 1.3. Truy vết 12 Business Rules
- **`BR#1`–`BR#3`, `BR#5`–`BR#12`:** Được bảo vệ đầy đủ bởi kiến trúc và ràng buộc Database (`one_active_appointment_per_slot`, `one_active_offer_per_slot`, `FOR UPDATE`, RBAC middleware).
- **`BR#4` (Thông báo bác sĩ):** Đáp ứng ở mức quy trình vận hành có kiểm soát UI (Workaround thủ công trong MVP) và có sẵn kiến trúc mở rộng tự động ở Release 1.1.

---

## 2. Tổng hợp Phát hiện Rà soát (Reviewer Findings)

### 2.1. Missing Requirements (Yêu cầu bị thiếu)
- **Thiếu luồng `staff` can thiệp khi offer ở trạng thái `delivery_failed`:** Thiết kế đã ghi nhận `delivery_failed` và cảnh báo `staff` (`Q8`), nhưng chưa có API thao tác xử lý kết thúc cho `staff` (ví dụ: *"Đánh dấu đã liên hệ điện thoại thành công -> chuyển thành đặt lịch"* hoặc *"Bỏ qua ứng viên này -> chuyển offer cho người kế tiếp"*).
- **Thiếu xử lý khi `patient` hủy đăng ký chờ (`US-05`) đúng lúc đang có offer `pending`:** Cần quy định hủy đồng thời offer đang mở và chuyển sang ứng viên kế tiếp để không treo slot `reserved`.

### 2.2. Missing Acceptance Criteria (AC còn thiếu cho MVP)
- Hiện mới có bộ AC chi tiết cho 3 US cốt lõi (`US-01`, `US-03`, `US-06`). Trước khi giao cho Developer/AI Developer lập trình MVP, cần bổ sung AC kiểm thử được cho **4 US Must Have còn lại**: `US-02` (kịch bản retry 3 lần/2 phút & `delivery_failed`), `US-07` (đăng ký hộ tại quầy cho bệnh nhân chưa có tài khoản `users` hay đã có trong `patients`), `US-08` (phân quyền đổi `priority` & re-ranking), và `US-10` (hiển thị nhắc việc `BR#4` sau xác nhận).

### 2.3. Missing Business Rules (Thiếu đồng bộ Business Rule)
- Quy tắc **giới hạn 3 lần từ chối -> chuyển trạng thái `paused`** (`AC-03.2`, `R-07`) chưa được bổ sung chính thức vào `BusinessRules.md`, cũng chưa có quy tắc mở khóa `paused -> waiting`.
- Chưa có Business Rule cho xung đột giữa `PUT /slots/:id` (nhân viên đánh dấu bận slot) với slot đang ở trạng thái `reserved` cho một offer còn hạn.

### 2.4. Unused Components (Thành phần dư thừa)
- **Không có component dư thừa.** Toàn bộ 9 thành phần (Reuse/Extend/New) trong `Step4_ArchitectureBlueprint.md` đều truy vết trực tiếp về ít nhất 1 User Story Must Have, 1 Business Rule hoặc 1 NFR đã phê duyệt (`R-05`, `R-09`).

### 2.5. Open Questions cần chốt trước khi lập trình
1. **Xử lý `doctor_id IS NULL` (đăng ký theo chuyên khoa):** Luật kiểm tra còn slot trống (`AC-01.2`) và chặn trùng (`AC-01.3`) áp dụng trên toàn bộ bác sĩ thuộc chuyên khoa đó đúng không?
2. **Bật hay tắt Cascading Slot Release (`AC-03.1`):** Slot cũ vừa được giải phóng khi bệnh nhân nhận slot sớm hơn có tự động phát sự kiện `SlotReleased` cho danh sách chờ không? (Kiến trúc Outbox đã sẵn sàng hỗ trợ chỉ bằng 1 cờ cấu hình).
3. **Ngưỡng giải phóng slot `delivery_failed` và API can thiệp của `staff`:** Sau bao lâu (hoặc còn bao nhiêu phút trước giờ khám) thì slot đang kẹt ở `delivery_failed` sẽ tự động chuyển cho ứng viên kế tiếp?
4. **Quy tắc `PUT /slots/:id` trên slot đang `reserved`:** Trả lỗi `409` yêu cầu nhân viên hủy offer trước, hay tự động hủy offer và báo cho bệnh nhân?
5. **Cách tạo tài khoản/hồ sơ cho bệnh nhân đăng ký tại quầy (`US-07`):** Nếu bệnh nhân chỉ có bản ghi trong `patients` (chưa có `users` đăng nhập app), hệ thống gửi đề xuất qua SMS và họ xác nhận lại qua đâu (link ngắn hay nhân viên xác nhận hộ)?

### 2.6. Improvement Suggestions (Đề xuất cải tiến)
1. Bổ sung 01 endpoint vận hành cho `staff`: `POST /staff/offers/:id/resolve` (hỗ trợ 2 hành động: `skip_to_next` và `confirm_by_phone`) để khép kín vòng đời của trạng thái `delivery_failed` và bệnh nhân lớn tuổi đăng ký tại quầy (`US-07`).
2. Chuẩn hóa **OpenAPI 3.0 spec** cho các endpoint mới và **SQL migration script** (`ALTER TABLE slots`, `CREATE TABLE ...`) làm bước chuyển tiếp trực tiếp sang giai đoạn AI-ready Specification.
3. Đồng bộ lại 2 dòng cập nhật nhỏ vào `BusinessRules.md` (quy tắc `paused` sau 3 lần từ chối và quy tắc `reserved` trên `PUT /slots/:id`).

---

## 3. Human Checkpoint (Hoàn tất Activity 2)

- [x] Mọi User Story Must Have (7/7) đều có component và API hỗ trợ rõ ràng.
- [x] Toàn bộ 13 AC cốt lõi và 12 Business Rules đều truy vết được sang thiết kế (bao gồm Workaround có kiểm soát cho `BR#4`).
- [x] Không phát hiện component hoặc bảng DB dư thừa.
- [ ] Nhóm cần xác nhận 5 Open Questions còn lại và bổ sung AC cho `US-02`, `US-07`, `US-08`, `US-10` trước khi bàn giao sang pha lập trình (Coding / AI Developer).