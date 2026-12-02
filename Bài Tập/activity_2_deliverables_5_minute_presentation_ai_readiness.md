# Activity 2 Deliverables — Tóm tắt Trình bày 5 Phút & Đánh giá Mức độ Sẵn sàng cho AI Developer

> **Mục tiêu:** Tài liệu thuyết trình 5 phút cho Activity 2 (AI-Driven Architecture and System Design) và đánh giá khả năng bàn giao Design Context cho AI Developer triển khai mã nguồn.

---

## 1. Requirement Impact (30 giây)
- **3 Module bị ảnh hưởng nhiều nhất:**
  1. **Slot Management (`slots`):** Phải mở rộng trạng thái thêm `'reserved'` (kèm `reserved_until`) để khóa tạm slot trong `15/5 phút` chờ phản hồi (`Q7`).
  2. **Appointment Service (`cancel` & booking nội bộ):** Mở rộng `POST /appointments/:id/cancel` để phát sự kiện `SlotReleased`, và bổ sung giao dịch nguyên tử tạo lịch mới (`booked`) + hủy lịch cũ (`cancelled`) (`Q9`, `AC-03.1`).
  3. **Tầng điều phối mới (Waiting List + Matching/Offer Engine + Notification):** Phụ trách toàn bộ luồng xếp hạng (`Q1`, `Q5`), gửi đề xuất tuần tự (`Q6`), timeout (`Q4`) và retry thông báo (`Q8`).
- **Tái sử dụng (Reuse):** Toàn bộ Auth 2 vai trò (`patient/staff`), Master Data (`patients`, `doctors`, `specializations`), 15 REST API hiện hữu (đặc biệt là `POST /appointments/:id/confirm` cho `US-10`) và index `one_active_appointment_per_slot`.
- **Bổ sung mới (New):** 5 bảng PostgreSQL (`waiting_list_entries`, `reschedule_offers`, `notifications`, `outbox_events`, `audit_logs`), 1 Background Worker và nhóm REST API `/waiting-list`, `/offers`, `/my-notifications`.

---

## 2. Architecture Decision (1.5 phút)
- **Phương án được chọn:** **Option B — Event-Driven Modular Monolith + Transactional Outbox & Background Worker** (đạt điểm cao nhất **8.10 / 10**, vượt qua Option A Sync Monolith `7.55` và Option C Microservices `5.95`).
- **High-Level Architecture:** Giữ nguyên codebase hợp nhất và 1 cơ sở dữ liệu PostgreSQL; tách biệt luồng HTTP đồng bộ khỏi luồng nền bất đồng bộ (Matching, SMS/Email Retry, Timeout Sweeper, Cascading Release) thông qua bảng `outbox_events` và `BackgroundWorker` dùng `SELECT FOR UPDATE SKIP LOCKED`.
- **Lý do lựa chọn:**
  1. Bảo toàn tuyệt đối **ACID transaction** trên 1 DB cho giao dịch đổi lịch nguyên tử (`AC-03.1`, `Q9`) và chống double-booking (`BR#3`) mà không cần Distributed Saga phức tạp.
  2. Tách rời hoàn toàn API hủy lịch lõi khỏi độ trễ/lỗi của cổng SMS/Email (`Q8`), đạt SLA phát đề xuất `<= 2 phút` (`Q11`).
  3. Không phải dựng thêm hạ tầng Message Broker nặng ở MVP nhưng vẫn đóng gói `INotificationProvider` sạch để dễ tách dịch vụ về sau.
- **Trade-off đã chấp nhận:** Tăng nhẹ độ phức tạp ban đầu cho Outbox, Worker và Idempotency; chấp nhận độ trễ bất đồng bộ vài giây giữa lúc hủy lịch và lúc phát offer (vẫn xa ngưỡng SLA `<= 2 phút`).

---

## 3. Interaction Flow Trọng tâm (1 phút)
**Luồng: Slot trống -> Lọc & Xếp hạng -> Phát Offer -> Phản hồi -> Xác nhận**
1. Hủy lịch (`POST /appointments/:id/cancel`) -> trong 1 Tx: `appointment = 'cancelled'`, `slot = 'available'`, ghi `SlotReleased` vào `outbox_events`.
2. `BackgroundWorker` đọc Outbox -> `MatchingOfferEngine` lọc ứng viên không trùng giờ (`BR#2`), xếp hạng `priority -> created_at -> sequence_no` (`Q1`, `Q5`).
3. Khóa `slots` sang `'reserved'`, tạo `reschedule_offers` ở trạng thái `'dispatching'` (chưa đếm giờ timeout).
4. `NotificationSubsystem` gửi in-app + SMS/Email (retry tối đa 3 lần/2 phút). Khi gửi thành công mới ghi `sent_at`, đặt `expires_at = sent_at + 15m (hoặc 5m)` và chuyển offer sang `'pending'`.
5. Bệnh nhân gọi `POST /offers/:id/accept` (`Idempotency-Key`) -> kiểm tra kép `status='pending' AND NOW() <= expires_at` dưới khóa `FOR UPDATE` -> trong **1 ACID Tx**: tạo lịch mới `booked`, `slot = 'booked'`, `offer = 'accepted'`, `waiting_list = 'fulfilled'`, hủy lịch cũ nguyên tử (nếu có).
6. Nhân viên gọi `POST /appointments/:id/confirm` (Reuse, `BR#10`) + xác nhận checklist báo trực tiếp bác sĩ (`BR#4` workaround).

---

## 4. AI Review Findings & Điều chỉnh của Nhóm (1 phút)
- **3 Phát hiện rủi ro trọng yếu từ AI Review (Step 5.1 & 5.2):**
  1. **Tranh chấp đồng thời & Hết hạn sát nút (`RISK-01`, `RISK-03`):** Nếu chỉ kiểm tra trạng thái ở tầng ứng dụng sẽ dễ double-booking hoặc cho chấp nhận offer quá hạn do sweeper lag. -> **Nhóm đồng ý & chốt:** Bắt buộc khóa hàng `FOR UPDATE` theo thứ tự ID tăng dần, kiểm tra kép `NOW() <= expires_at` bằng giờ DB (lazy expiration), kèm 2 partial unique index (`one_active_appointment_per_slot` & `one_active_offer_per_slot`).
  2. **Lỗi gửi thông báo làm mất quyền lợi hoặc treo slot (`RISK-02`):** Đếm timeout ngay khi tạo offer sẽ bất công khi SMS lỗi; nhưng để `delivery_failed` vô hạn sẽ treo slot. -> **Nhóm đồng ý & điều chỉnh:** Tách trạng thái `dispatching` trước `pending` để chỉ tính giờ sau khi gửi thành công, đồng thời đề xuất thêm API `POST /staff/offers/:id/resolve` cho nhân viên xử lý nhanh.
  3. **Khoảng trống kiểm thử & nghiệp vụ biên (Traceability Step 5.2):** Thiếu AC cho 4 US Must Have còn lại (`US-02`, `07`, `08`, `10`), thiếu quy định cho bệnh nhân đăng ký tại quầy chưa có tài khoản app (`US-07`), và cần đồng bộ quy tắc `paused` (3 lần từ chối) vào `BusinessRules.md`.

---

## 5. Đánh giá: Đã đủ ngữ cảnh để giao cho AI Developer lập trình chưa? (1 phút)

### Kết luận: **Chưa đủ 100% để sinh code production ngay lập tức — đạt khoảng 80% mức độ sẵn sàng (Ready for Detailed Spec, chưa Ready for Blind Code Generation).**

- **Những ngữ cảnh ĐÃ ĐỦ và RÕ RÀNG để AI Developer sử dụng ngay:**
  - Kiến trúc tổng thể (Option B — Modular Monolith + Outbox + Worker) và ranh giới 9 component (`Step4`).
  - Lược đồ thực thể chính (5 bảng mới + 1 bảng mở rộng), máy trạng thái chuẩn (`slots`, `offers`, `waiting_list`), và cơ chế khóa chống race condition (`FOR UPDATE`, unique indexes, `Idempotency-Key`).
  - Bộ 13 Acceptance Criteria định lượng có mã HTTP cho 3 luồng xương sống (`US-01`, `US-03`, `US-06`) và 12 quyết định nghiệp vụ đã chốt (`Q1`–`Q12`).
- **Những thông tin BẮT BUỘC CẦN BỔ SUNG trước khi đưa cho AI Developer viết code (Highlight):**
  1. **Tech Stack & Codebase Structure cụ thể của MedBook hiện tại:** Ngôn ngữ/framework (Node.js/Express, Java/Spring, hay Python/FastAPI?), ORM/Query builder đang dùng, cấu trúc thư mục và cơ chế migration hiện có (chưa được cung cấp trong file `WB-2`).
  2. **Detailed API Contract (OpenAPI/JSON Schema) & SQL DDL chính xác:** Kiểu dữ liệu cột cụ thể, tên field JSON request/response, mã lỗi chuẩn hóa, và khóa ngoại trên schema thật của MedBook.
  3. **Bổ sung AC chi tiết cho 4 US Must Have còn lại (`US-02`, `US-07`, `US-08`, `US-10`)** và endpoint `POST /staff/offers/:id/resolve` để AI Developer không phải tự suy diễn luồng biên.
  4. **Chốt 5 Open Questions nhỏ từ Step 5.2:** (a) Luật khi `doctor_id IS NULL`; (b) Bật/tắt Cascading Slot Release; (c) Ngưỡng tự nhả slot `delivery_failed`; (d) Xử lý `PUT /slots/:id` trên slot `reserved`; (e) Cách bệnh nhân đăng ký tại quầy (`US-07`, không có app) phản hồi offer.
  5. **Cấu hình tích hợp SMS/Email Provider:** Dùng Mock Provider cho workshop hay SDK/API cụ thể nào.