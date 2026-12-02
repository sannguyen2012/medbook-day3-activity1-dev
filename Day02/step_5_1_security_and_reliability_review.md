# Step 5.1: Security and Reliability Review

> **Vai trò:** Software Architect & Security/Reliability Reviewer  
> **Đầu vào:** Requirement Context (Business Rules, AC, Security/Privacy/NFR) + Design Context (`Step3_ArchitectureEvaluationAndDecision.md`, `Step4_ArchitectureBlueprint.md`)  
> **Nguyên tắc:** Đánh giá thiết kế theo 4 góc nhìn (Security & Privacy, Concurrency & Data Consistency, Failure Handling & Recovery, Business Risks) và bắt buộc phân tích sâu 03 tình huống cố định theo yêu cầu workshop. Không tự ý sửa Business Rules.

---

## 1. Phân tích 03 Tình huống Rủi ro Bắt buộc (Mandatory Scenarios)

### Tình huống 1: Hai bệnh nhân chấp nhận cùng một slot gần như đồng thời
- **Góc nhìn:** Concurrency & Data Consistency (`BR#3`, `BR#7`, `AC-03.4`, `R-05`).
- **Thành phần / Luồng bị ảnh hưởng:** `MatchingOfferEngine` (`POST /offers/:id/accept`), `AppointmentService`, `slots`, `appointments`, `reschedule_offers`.
- **Phân tích nguyên nhân & Tác động (Mức độ: High):**
  - Nhờ thiết kế gửi offer **tuần tự** (`Q5`) và partial unique index `one_active_offer_per_slot`, thông thường chỉ có 1 bệnh nhân giữ offer `pending` trên 1 slot. Tuy nhiên, race condition vẫn có thể xảy ra ở 2 trường hợp biên: (a) Bệnh nhân 1 gửi `accept` đúng mili-giây offer của mình vừa hết hạn và Worker đã cấp offer cho Bệnh nhân 2; hoặc (b) Bệnh nhân 1 chấp nhận offer đồng thời một bệnh nhân vãng lai gọi `POST /appointments` khi slot chưa kịp khóa chặt.
  - Nếu không có khóa đồng thời ở tầng DB, cả hai request có thể vượt qua bước kiểm tra đọc (`read`) và dẫn đến ghi đè lịch khám (double-booking).
- **Biện pháp giảm thiểu trong Thiết kế:**
  1. Khóa bi quan hàng dữ liệu (`SELECT ... FROM slots WHERE id = $1 FOR UPDATE`) ngay đầu transaction của cả `POST /offers/:id/accept`, `POST /appointments`, và Timeout Sweeper.
  2. Kiểm tra lại điều kiện `offers.status = 'pending' AND NOW() <= offers.expires_at AND slots.status = 'reserved'` *sau khi đã giữ khóa*.
  3. Tuyến phòng thủ cuối cùng ở tầng Database: partial unique index `one_active_appointment_per_slot` và `one_active_offer_per_slot` đảm bảo PostgreSQL từ chối bản ghi thứ 2, hệ thống rollback và trả về `HTTP 409 Conflict` (`AC-03.4`) hoặc `HTTP 410 Gone` (`AC-03.5`), giữ nguyên trạng thái `waiting` cho người thất bại.
- **Human cần quyết định:** Không (đã tuân thủ tuyệt đối `BR#3`, `BR#7`, `AC-03.4`).

### Tình huống 2: Notification gửi thất bại nhưng offer vẫn đang đếm thời gian
- **Góc nhìn:** Failure Handling & Recovery + Fairness (`Q8`, `R-05`, `R-10`).
- **Thành phần / Luồng bị ảnh hưởng:** `NotificationSubsystem`, `BackgroundWorker`, `reschedule_offers`, `slots`.
- **Phân tích nguyên nhân & Tác động (Mức độ: High):**
  - Nếu đặt `expires_at = created_at + 15 phút` ngay khi tạo offer, khi cổng SMS/Email bị gián đoạn hoặc chậm 2–5 phút, bệnh nhân sẽ mất quyền lợi phản hồi dù chưa hề nhận được thông báo. Tệ hơn, bệnh nhân còn có nguy cơ bị hiểu nhầm là không phản hồi.
  - Ngược lại, nếu chuyển sang `delivery_failed` và giữ slot ở trạng thái `reserved` vô thời hạn chờ `staff` xử lý, khung giờ khám sẽ bị "treo chết" và bỏ trống khi sát giờ khám.
- **Biện pháp giảm thiểu trong Thiết kế:**
  1. Tách rõ 2 trạng thái `dispatching` (chưa có `expires_at`, chưa đếm ngược) và `pending` (chỉ chuyển sang khi gửi thành công ít nhất kênh SMS/Email hoặc in-app theo quy tắc xác nhận, lúc đó mới gán `sent_at` và tính `expires_at = sent_at + 15m/5m`).
  2. Retry tự động 3 lần trong vòng 2 phút (backoff 20s, 40s, 60s). Nếu thất bại cả 3 lần: chuyển `offers.status = 'delivery_failed'`, **không tính timeout**, không tăng `decline_count`, và phát cảnh báo khẩn cho `staff` (`US-09`).
  3. **Open Question cần chốt:** Nếu `staff` không kịp can thiệp khi giờ khám đã rất gần (ví dụ còn `< 30 phút` trước `start_time`), hệ thống có được tự động hủy `delivery_failed` để nhả slot sang ứng viên kế tiếp hay không?
- **Human cần quyết định:** **Có** — chốt tiêu chí "gửi thành công" (chỉ cần in-app hay bắt buộc cả SMS/Email?) và chốt ngưỡng tự động giải phóng slot `delivery_failed` sát giờ khám.

### Tình huống 3: Bệnh nhân chấp nhận offer sau khi offer đã hết hạn
- **Góc nhìn:** Concurrency & Data Consistency + UX (`Q4`, `AC-03.3`, `AC-03.5`, `R-05`).
- **Thành phần / Luồng bị ảnh hưởng:** `MatchingOfferEngine` (`POST /offers/:id/accept`), `Timeout Sweeper`, `reschedule_offers`.
- **Phân tích nguyên nhân & Tác động (Mức độ: High):**
  - Khoảng trễ (lag) giữa thời điểm thực `NOW() > expires_at` và thời điểm `Timeout Sweeper` chạy (ví dụ trễ 10–30 giây) tạo ra cửa sổ rủi ro: trong DB `offers.status` vẫn đang là `'pending'`, nên nếu API `accept` chỉ kiểm tra `status == 'pending'` mà quên kiểm tra `NOW() <= expires_at`, bệnh nhân hết hạn vẫn đặt được lịch sai quy định `Q4`.
- **Biện pháp giảm thiểu trong Thiết kế:**
  1. API `POST /offers/:id/accept` **bắt buộc** kiểm tra kép ngay trong DB transaction (dùng thời gian chuẩn từ PostgreSQL `NOW()`, không tin đồng hồ client): `offers.status = 'pending' AND NOW() <= offers.expires_at`.
  2. Nếu `NOW() > offers.expires_at`, API từ chối ngay với `HTTP 410 Gone` ("Đề xuất đã hết hạn"), đồng thời chủ động cập nhật `offers.status = 'expired'` và phát `OfferEscalationRequested` nếu Sweeper chưa kịp chạy (lazy expiration + active sweeper).
  3. Đảm bảo không thay đổi dữ liệu `slots` hay `appointments` và ghi `audit_logs`.
- **Human cần quyết định:** Không (đã cố định theo `Q4` và `AC-03.5`), chỉ cần xác nhận dung sai thời gian (grace period = 0 giây hay vài giây độ trễ mạng?).

---

## 2. Đánh giá Rủi ro Bổ sung theo 4 Góc nhìn

### 2.1. Security & Privacy
- **R-SEC-01 — Truy cập trái phép chéo tài khoản (BOLA/IDOR) & Rò rỉ nhãn khẩn cấp (`BR#9`, `Q10`):** Bệnh nhân A có thể đoán `offer_id` hoặc `waiting_list_id` (nếu dùng integer tuần tự) để gọi `POST /offers/:id/accept` hoặc xem trạng thái chờ của Bệnh nhân B; hoặc API trả thừa trường `priority` về frontend của bệnh nhân.
  - *Mitigation:* Dùng UUIDv4 cho `offer_id` / `waiting_list_id` (dùng cột `sequence_no BIGSERIAL` nội bộ chỉ cho tie-breaker `Q5` để không lộ số thứ tự); kiểm tra bắt buộc `offer.patient_id === currentUser.patient_id` ở tầng Service; dùng DTO/Serializer tách biệt hoàn toàn giữa `PatientView` (ẩn `priority`, ẩn người khác) và `StaffView`.
- **R-SEC-02 — Leo thang đặc quyền từ `patient` sang API `staff` (`BR#10`, `Q10`):** Lạm dụng endpoint `PATCH /staff/waiting-list/:id/priority` để tự nâng mức `high`.
  - *Mitigation:* Middleware kiểm tra nghiêm ngặt `role === 'staff'` trên toàn bộ nhóm route `/api/staff/*`; ghi `audit_logs` kèm `actor_id` cho mọi thay đổi `priority`.

### 2.2. Concurrency & Data Consistency
- **R-CON-01 — Deadlock khi thực hiện Atomic Swap & Cascading Release (`AC-03.1`, `Q9`):** Hai bệnh nhân cùng đổi chéo khung giờ với nhau hoặc transaction `accept` khóa đồng thời 2 dòng trong bảng `slots` (slot mới và slot cũ) theo thứ tự khác nhau có thể gây PostgreSQL deadlock.
  - *Mitigation:* Khi cần khóa nhiều dòng trong bảng `slots` trong cùng 1 transaction, luôn `SELECT ... FROM slots WHERE id IN ($old, $new) ORDER BY id ASC FOR UPDATE`. Ngoài ra, việc kích hoạt lọc danh sách chờ cho slot cũ vừa nhả ra **phải** chạy bất đồng bộ qua `outbox_events` (không chạy lồng trong transaction `accept`).
- **R-CON-02 — Double-submit từ phía Bệnh nhân:** Bệnh nhân nhấn nút "Chấp nhận" hoặc "Từ chối" nhiều lần khi mạng yếu có thể vô tình tăng `decline_count` nhiều lần.
  - *Mitigation:* Bắt buộc `Idempotency-Key` trên `POST /offers/:id/accept|decline` và kiểm tra trạng thái hợp lệ trong transaction.

### 2.3. Failure Handling & Recovery
- **R-REL-01 — Outbox Backlog / Poison Pill & Crash Worker:** Sự kiện lỗi dữ liệu không thể xử lý lặp đi lặp lại làm tắc Worker hoặc làm trễ SLA `<= 2 phút` (`Q11`).
  - *Mitigation:* Giới hạn tối đa 5 lần retry cho worker event; sau đó chuyển sang `status = 'dead_letter'` và bắn cảnh báo vận hành; cấu hình job dọn dẹp (`archive/delete`) các bản ghi `processed` cũ hơn 30 ngày; theo dõi metric `outbox_lag_seconds`.
- **R-REL-02 — Mất trạng thái giữ chỗ nếu Worker chết giữa chừng:** Nếu `Timeout Sweeper` ngừng hoạt động, các slot `reserved` sẽ không được trả về `available`.
  - *Mitigation:* Healthcheck & auto-restart cho tiến trình Worker; bổ sung bước kiểm tra `reserved_until < NOW()` dự phòng trong `GET /slots/available` hoặc cơ chế cảnh báo nếu `Sweeper` không cập nhật heartbeat sau 60 giây.

### 2.4. Business Risks
- **R-BIZ-01 — Rủi ro vi phạm `BR#4` do quên quy trình thủ công trong MVP (`US-12`):** Khi `US-12` (tự động báo bác sĩ) ở mức Should Have và chưa vào MVP, nếu `staff` xác nhận lịch ở `US-10` nhưng quên gọi/nhắn nội bộ cho bác sĩ, bác sĩ sẽ bị bất ngờ với ca khám mới.
  - *Mitigation:* Hiển thị hộp thoại nhắc việc bắt buộc (checklist confirmation modal: *"Tôi đã thông báo cho Bác sĩ X"*) ngay trên UI sau khi `POST /appointments/:id/confirm` thành công, và ưu tiên đẩy `US-12` lên Sprint đầu tiên sau MVP.
- **R-BIZ-02 — Lạm dụng hủy/đăng ký lại để lách giới hạn 3 lần từ chối (`paused`):** Bệnh nhân bị `paused` có thể hủy bản ghi cũ và tạo yêu cầu chờ mới để reset bộ đếm từ chối.
  - *Mitigation:* **Open Question** — cần chốt chính sách: bộ đếm từ chối tính theo từng `waiting_list_entry` hay theo `patient_id` trong 1 khoảng thời gian (ví dụ 7 ngày)?

---

## 3. Bảng tổng hợp Top Risk Review

| ID | Tình huống rủi ro | Mức độ | Tác động | Mitigation đề xuất | Human cần quyết định? |
|---|---|---|---|---|---|
| **RISK-01** | Hai bệnh nhân chấp nhận cùng một slot gần như đồng thời *(Bắt buộc)* | High | Double-booking vi phạm `BR#3`, xung đột lịch khám thực tế của bệnh viện. | Row-level `SELECT FOR UPDATE` trên `slots` + `one_active_appointment_per_slot` + `one_active_offer_per_slot` + trả `HTTP 409`. | ☐ (Đã rõ theo `BR#3`) |
| **RISK-02** | Notification gửi thất bại nhưng offer vẫn đếm timeout *(Bắt buộc)* | High | Mất công bằng cho bệnh nhân (`R-10`) hoặc treo chết slot `reserved` sát giờ khám. | Tách trạng thái `dispatching -> pending` (chỉ đếm giờ khi `sent_at` thành công); retry 3 lần/2 phút -> `delivery_failed` báo `staff`; cần chốt ngưỡng tự nhả slot sát giờ khám. | ☑ |
| **RISK-03** | Bệnh nhân chấp nhận offer sau khi offer đã hết hạn *(Bắt buộc)* | High | Chiếm dụng slot đã hết quyền (`Q4`), gây xung đột với ứng viên kế tiếp. | Kiểm tra kép `status='pending' AND NOW() <= expires_at` bằng giờ DB trong Tx; lazy expiration; trả `HTTP 410 Gone`. | ☐ (Đã rõ theo `Q4`) |
| **RISK-04** | Deadlock khi Atomic Swap (`AC-03.1`) & Cascading Slot Release | High | Lỗi giao dịch chấp nhận offer, giảm tỷ lệ lấp đầy slot giờ cao điểm. | Khóa nhiều dòng `slots` theo thứ tự `ORDER BY id ASC FOR UPDATE`; tách Cascading Release sang bất đồng bộ qua `outbox_events`. | ☑ (Chốt bật/tắt Cascade) |
| **RISK-05** | BOLA/IDOR & Rò rỉ mức độ khẩn cấp (`BR#9`, `Q10`) | High | Lộ dữ liệu y tế nhạy cảm, bệnh nhân thao tác trái phép lên offer người khác. | Dùng UUID cho ID công khai, tách DTO `PatientView`/`StaffView`, ép kiểm tra `patient_id` & `role` ở tầng middleware/service. | ☐ (Bắt buộc theo `Q10`) |
| **RISK-06** | Poison Pill / Worker chết làm nghẽn Outbox & trễ SLA `<= 2 phút` | Medium | Bỏ trống slot hủy, không đạt KPI `>= 70%` và `<= 2 phút` (`Q11`). | Cơ chế DLQ (`dead_letter`), heartbeat monitor, auto-restart Worker và job dọn dẹp Outbox định kỳ. | ☐ (Kỹ thuật chuẩn) |
| **RISK-07** | Nhân viên quên quy trình thủ công báo bác sĩ trong MVP (`BR#4`) | Medium | Vi phạm `BR#4`, bác sĩ không nắm lịch khám mới xác nhận. | Bắt buộc hộp thoại xác nhận nhắc việc sau `US-10` trên giao diện `staff`; ưu tiên tự động hóa `US-12` ở Release 1.1. | ☑ |
| **RISK-08** | Lách trạng thái `paused` (3 lần từ chối) bằng cách hủy & tạo mới | Low | Làm nhiễu hàng đợi ưu tiên và tăng tỷ lệ offer bị từ chối. | Chốt phạm vi tính `decline_count` (theo bản ghi chờ hay theo `patient_id`/tuần) và quy trình mở khóa `paused`. | ☑ |