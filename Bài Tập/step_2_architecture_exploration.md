# Step 2: Architecture Exploration — 03 Phương án Mở rộng Kiến trúc MedBook

> **Vai trò:** Software Architect  
> **Đầu vào:** Task-specific Context & Impact Analysis Matrix (`Step1_ImpactAnalysis.md`) + Current System Context  
> **Nguyên tắc:** Đề xuất 03 phương án khác nhau thực sự về cách tổ chức và phối hợp thành phần (architectural approach), ưu tiên Reuse -> Extend -> New, duy trì backward compatibility, **không lựa chọn phương án cuối cùng ở bước này**.

---

## 1. Tổng quan 03 Phương án Kiến trúc

1. **Option A — Synchronous Modular Monolith + DB-Polling Scheduler (Monolith đồng bộ, lập lịch quét DB):** Bổ sung các module nghiệp vụ trực tiếp trong mã nguồn MedBook hiện tại, dùng chung PostgreSQL, phối hợp các luồng xử lý bằng lời gọi hàm đồng bộ trong tiến trình (in-process) và một cron job định kỳ quét DB để xử lý timeout/retry.
2. **Option B — Event-Driven Modular Monolith + Transactional Outbox & Background Worker (Monolith hướng sự kiện với Outbox):** Giữ nguyên kiến trúc 1 cơ sở dữ liệu PostgreSQL và codebase hợp nhất (modular monolith), nhưng tách biệt luồng đồng bộ (HTTP API) khỏi luồng nền (Matching, Offer Escalation, Timeout, Notification Retry, Cascading Slot Release) thông qua bảng **Transactional Outbox** và **Background Worker** chạy tách biệt.
3. **Option C — Extracted Rescheduling & Notification Microservices + Message Broker (Tách dịch vụ độc lập):** Giữ nguyên MedBook Core làm hệ thống quản lý lịch hẹn gốc, tách toàn bộ Waiting List, Offer Engine và Notification thành các microservice độc lập có DB riêng, giao tiếp với MedBook Core qua Message Broker (RabbitMQ/Kafka) và REST API/Webhooks.

---

## 2. Phân tích chi tiết từng Phương án

### Option A: Synchronous Modular Monolith + DB-Polling Scheduler
- **Ý tưởng kiến trúc chính:** Nhúng trực tiếp `WaitingListModule`, `MatchingOfferModule` và `NotificationModule` vào ứng dụng MedBook hiện tại. Khi `POST /appointments/:id/cancel` chạy xong, gọi đồng bộ hàm tìm ứng viên và gửi thông báo ngay trong vòng đời request (hoặc fire-and-forget trong memory). Một tiến trình cron job (chạy mỗi 30–60 giây) quét bảng `reschedule_offers` và `notifications` để xử lý hết hạn (`15/5 phút`) và gửi lại thông báo lỗi.
- **Reuse:** Auth (`users`), Master Data (`patients`, `doctors`, `specializations`), `POST /appointments/:id/confirm`, toàn bộ 15 API và PostgreSQL hiện có.
- **Extend / New:**
  - *Extend:* `slots` (thêm trạng thái `'reserved'`), `POST /appointments/:id/cancel` (gọi trực tiếp `MatchingOfferService`).
  - *New:* 4 bảng (`waiting_list_entries`, `reschedule_offers`, `notifications`, `audit_logs`), các API Waiting List/Offer, 1 Cron Scheduler in-process.
- **Cách tích hợp:** Gọi trực tiếp qua function/service layer trong cùng process và cùng PostgreSQL connection pool; dùng DB transaction chuẩn (`ACID`) cho thao tác chấp nhận offer + hủy lịch cũ (`Q9`).
- **Thay đổi API / Data / Interaction:** Mở rộng `slots.status`; bổ sung API `/waiting-list`, `/offers/:id/accept|decline`. Request hủy lịch (`cancel`) bị kéo dài độ trễ do chờ lọc ứng viên và gọi cổng SMS/Email đồng bộ.
- **Requirement / AC / BR giải quyết:** Đáp ứng đầy đủ 7 US Must Have (`US-01`, `02`, `03`, `06`, `07`, `08`, `10`), `BR#1`–`BR#12` (gồm cập nhật `BR#6`), giao dịch nguyên tử `AC-03.1`.
- **Ưu điểm:**
  - Triển khai nhanh nhất, độ phức tạp hạ tầng thấp nhất (không thêm Broker hay Worker server riêng).
  - Giao dịch nguyên tử (`Q9`, `BR#3`) rất dễ đảm bảo vì dùng chung 1 DB PostgreSQL.
  - Phù hợp tối đa với kiến trúc MedBook hiện hữu, dễ debug và rollback.
- **Hạn chế:**
  - Độ trễ và tính sẵn sàng của `POST /appointments/:id/cancel` bị phụ thuộc vào tốc độ mạng của cổng SMS/Email (rủi ro timeout request hủy lịch của bệnh nhân).
  - Nếu có **Cascading Slot Release** (`AC-03.1` — **Cần xác nhận**), gọi đồng bộ nhiều tầng trong cùng transaction dễ gây deadlock hoặc kéo dài khóa bảng `slots`.
  - Khi scale ngang nhiều instance backend, in-process cron job dễ chạy trùng lặp gây gửi offer kép nếu không khóa phân tán (`SELECT FOR UPDATE SKIP LOCKED`).
- **Trade-off & Rủi ro chính:** Đánh đổi **tính tách rời (decoupling) và khả năng chịu lỗi khi tải cao** để lấy **tốc độ triển khai và chi phí vận hành tối thiểu**.

---

### Option B: Event-Driven Modular Monolith + Transactional Outbox & Background Worker
- **Ý tưởng kiến trúc chính:** Vẫn giữ cấu trúc Modular Monolith trên chung 1 PostgreSQL để tận dụng ACID transaction và hạn chế thay đổi hệ thống hiện hữu, nhưng áp dụng mô hình **Transactional Outbox**. Mọi thay đổi trạng thái quan trọng (`SlotReleased`, `OfferCreated`, `OfferDeclined`, `OfferExpired`, `OldSlotCascaded`) được ghi vào bảng `outbox_events` trong **cùng transaction** với nghiệp vụ chính. Một tiến trình **Background Worker** đọc Outbox (dùng `SELECT ... FOR UPDATE SKIP LOCKED` trên PostgreSQL hoặc đẩy sang hàng đợi nhẹ) để xử lý bất đồng bộ: lọc ứng viên (`US-06`), gửi & retry thông báo (`Q8`), và quét timeout chính xác (`Q4`).
- **Reuse:** Auth, Master Data, 15 REST API hiện có, `POST /appointments/:id/confirm`, PostgreSQL và index `one_active_appointment_per_slot`.
- **Extend / New:**
  - *Extend:* `slots` (thêm `'reserved'`), `POST /appointments/:id/cancel` (chỉ ghi thêm 1 dòng `SlotReleased` vào `outbox_events` trong cùng transaction — không gọi SMS/Matching đồng bộ).
  - *New:* 5 bảng (`waiting_list_entries`, `reschedule_offers`, `notifications`, `audit_logs`, `outbox_events`), 3 module nghiệp vụ mới (Waiting List, Offer Orchestration, Notification), 1 Background Worker process (có thể chạy từ cùng codebase với cờ `--worker`).
- **Cách tích hợp:** Tích hợp bất đồng bộ đáng tin cậy qua PostgreSQL Transactional Outbox (đảm bảo *at-least-once delivery* kết hợp idempotency key). Giao dịch chấp nhận offer & hủy lịch cũ (`AC-03.1`) vẫn chạy nguyên tử cục bộ trên 1 DB.
- **Thay đổi API / Data / Interaction:** Tương tự Option A về bề mặt REST API, nhưng API `cancel` và `accept` phản hồi tức thời (không bị nghẽn bởi SMS/Email hay hiệu ứng dây chuyền nhả slot cũ).
- **Requirement / AC / BR giải quyết:** Đáp ứng trọn vẹn 7 US Must Have, tất cả 13 AC (`AC-01.1`..`AC-03.5`), SLA phát đề xuất `<= 2 phút` (`Q11`), retry 3 lần/2 phút (`Q8`), không bị deadlock nếu bật Cascading Slot Release, và dễ mở rộng sang `US-11`, `US-12` sau này.
- **Ưu điểm:**
  - Tách biệt hoàn toàn luồng đặt/hủy lịch lõi khỏi lỗi của cổng SMS/Email bên thứ ba (tăng độ tin cậy).
  - Bảo toàn 100% tính nguyên tử DB (`AC-03.1`, `BR#3`) mà không cần distributed transaction (Saga).
  - An toàn khi scale nhiều instance backend/worker nhờ cơ chế khóa hàng `SKIP LOCKED` của PostgreSQL; xử lý mượt mà cả retry lẫn timeout `15/5 phút`.
  - Chưa cần triển khai thêm hạ tầng Message Broker nặng (Kafka/RabbitMQ) ở Release 1.
- **Hạn chế:**
  - Phức tạp hơn Option A ở khâu thiết kế Outbox, cơ chế idempotency và giám sát độ trễ hàng đợi worker (worker lag).
  - Cần quản lý thêm 1 tiến trình worker chạy nền (và xử lý bảng `outbox_events` tăng trưởng theo thời gian bằng cơ chế dọn dẹp/archive).
- **Trade-off & Rủi ro chính:** Chấp nhận **tăng nhẹ độ phức tạp thiết kế (Outbox + Idempotency + Worker)** để đạt được **độ tin cậy cao, không nghẽn API lõi, và sẵn sàng mở rộng** mà không phải trả giá đắt của Microservices.

---

### Option C: Extracted Rescheduling & Notification Microservices + Message Broker
- **Ý tưởng kiến trúc chính:** Giữ MedBook hiện tại làm `Core Appointment Service`. Xây dựng mới 02 dịch vụ tách biệt hoàn toàn (riêng codebase, riêng DB): (1) `WaitingList & Rescheduling Service` và (2) `Notification Service`. Các dịch vụ giao tiếp bất đồng bộ qua Message Broker (RabbitMQ/Kafka) cho sự kiện `SlotReleased` / `OfferAccepted` và gọi REST API hai chiều để khóa slot/tạo lịch hẹn.
- **Reuse:** Giữ nguyên hầu hết mã nguồn và 15 API của MedBook Core; tái sử dụng JWT/Auth token để xác thực chéo.
- **Extend / New:**
  - *Extend:* MedBook Core cần bổ sung cơ chế phát event lên Broker khi hủy lịch, thêm trạng thái `'reserved'` trên `slots`, và mở thêm internal API (reserve slot, atomic swap appointment, release slot) cho service mới gọi.
  - *New:* `WaitingList & Rescheduling Service` (+ DB riêng), `Notification Service` (+ DB riêng), Message Broker (RabbitMQ/Kafka), API Gateway/Reverse Proxy định tuyến.
- **Cách tích hợp:** Event-driven qua Message Broker kết hợp mô hình **Saga (Orchestration/Choreography)** để điều phối thao tác nhận offer -> khóa slot -> tạo lịch mới -> hủy lịch cũ -> cập nhật trạng thái chờ trên nhiều DB khác nhau.
- **Thay đổi API / Data / Interaction:** Thay đổi lớn nhất về hạ tầng và giao tiếp liên dịch vụ; phải bổ sung các internal API có cơ chế bù trừ (compensating transactions) khi một bước trong Saga thất bại.
- **Requirement / AC / BR giải quyết:** Đáp ứng được tất cả US và NFR mở rộng quy mô lớn; đặc biệt tách bạch tốt hạ tầng Notification cho `US-02` và `US-12` (tương lai).
- **Ưu điểm:**
  - Khả năng mở rộng độc lập cao nhất (có thể scale riêng Notification hoặc Matching khi lượng bệnh nhân tăng đột biến).
  - Ranh giới sở hữu mã nguồn và dữ liệu tách biệt hoàn toàn giữa các team lớn.
- **Hạn chế:**
  - **Rủi ro nhất quán dữ liệu cực lớn đối với `AC-03.1` & `Q9`:** Việc tạo lịch mới, hủy lịch cũ, cập nhật slot và đóng yêu cầu chờ nằm trên 2 DB khác nhau nên **không thể dùng 1 ACID transaction**, buộc phải viết Saga bù trừ phức tạp và tồn tại trạng thái nhất quán cuối cùng (eventual consistency).
  - Chi phí hạ tầng, vận hành (Broker, Monitoring, Distributed Tracing), thời gian triển khai và độ khó rollback tăng vọt — **vượt quá quy mô** của hệ thống MedBook hiện tại (vốn chỉ có 6 bảng và đang dùng demo auth).
- **Trade-off & Rủi ro chính:** Đánh đổi **độ đơn giản, tính nhất quán mạnh (strong consistency) và tốc độ ra mắt MVP** để lấy **khả năng mở rộng và tách team ở quy mô doanh nghiệp lớn** (hiện chưa có bằng chứng nhu cầu tải ở mức này — **Cần xác nhận** sản lượng request giờ cao điểm).

---

## 3. Bảng so sánh tổng hợp (Architecture Alternatives)

| Khía cạnh | Option A: Sync Modular Monolith + Cron | Option B: Event-Driven Modular Monolith (Outbox) | Option C: Extracted Microservices + Broker |
|---|---|---|---|
| **Ý tưởng chính** | Gộp module vào Monolith, gọi đồng bộ in-process, dùng Cron quét DB xử lý timeout/retry. | Modular Monolith dùng chung PostgreSQL + bảng Transactional Outbox + Background Worker bất đồng bộ. | Tách Rescheduling Service & Notification Service riêng DB, giao tiếp qua Message Broker & Saga. |
| **Reuse** | Toàn bộ 6 bảng, 15 API, Auth, `confirm` API, index DB hiện có. | Toàn bộ 6 bảng, 15 API, Auth, `confirm` API, index DB hiện có. | MedBook Core codebase & 15 public API (cần thêm internal API). |
| **Extend / New** | *Extend:* `slots`, `cancel` API.<br>*New:* 4 bảng, 3 module, 1 Cron job. | *Extend:* `slots`, `cancel` API (ghi Outbox).<br>*New:* 5 bảng (gồm `outbox_events`), 3 module, 1 Worker. | *Extend:* MedBook Core (Broker producer, internal reserve/swap API).<br>*New:* 2 Microservices, 2 DB, Broker, API Gateway. |
| **Integration Approach** | In-process synchronous calls + ACID DB transaction. | PostgreSQL Transactional Outbox (async at-least-once) + ACID DB transaction cho lõi. | Message Broker (Kafka/RabbitMQ) + REST internal APIs + Distributed Saga. |
| **Requirement (US/AC/BR)** | Đạt 7 US MVP, `AC-03.1` ACID; rủi ro vi phạm SLA `Q8`/`Q11` khi SMS chậm hoặc nhiều instance. | Đạt trọn 7 US MVP, 13 AC, `Q4`/`Q8`/`Q9`/`Q11`, an toàn với `BR#2`/`BR#3`/`BR#7` & cascading release. | Đạt đủ US về mặt tính năng nhưng khó bảo đảm giao dịch nguyên tử tuyệt đối `AC-03.1`/`Q9` (phải dùng Saga). |
| **Trade-off** | Nhanh, rẻ nhất <-> API hủy lịch bị ghép chặt với SMS/Matching, dễ nghẽn/deadlock. | Thêm độ phức tạp Outbox/Worker <-> Độ tin cậy cao, tách biệt lỗi SMS, vẫn giữ ACID 1 DB. | Scale độc lập tối đa <-> Hạ tầng nặng, độ phức tạp distributed transaction rất lớn, chậm MVP. |
| **Risk / Assumption** | Giả định lưu lượng thấp và chạy 1 instance; rủi ro deadlock nếu bật Cascading Release (**Cần xác nhận**). | Cần đảm bảo idempotency cho Worker và giám sát độ trễ Outbox; giả định PostgreSQL đủ tải (**Cần xác nhận** QPS cao điểm). | Rủi ro hỏng dữ liệu giữa chừng (partial failure) trong Saga; giả định đội ngũ có năng lực vận hành DevOps/Broker (**Cần xác nhận**). |

---

## 4. Human Checkpoint (Rà soát Bước 2)

- [ ] **Tính khác biệt kiến trúc:** 3 phương án đã thực sự khác biệt về cách tổ chức và phối hợp (Sync Monolith vs. Async Outbox Monolith vs. Distributed Microservices), không chỉ khác chi tiết thư viện chưa?
- [ ] **Mức độ Reuse:** Cả 3 phương án có tận dụng tối đa hệ thống MedBook hiện có (Auth, Master Data, `POST /appointments/:id/confirm`) chưa?
- [ ] **Kiểm soát Over-engineering:** Có thành phần mới nào trong Option B hoặc C bị thừa so với bài toán không?
- [ ] **Assumptions ảnh hưởng tính khả thi:** Cần xác nhận quy mô tải giờ cao điểm (QPS/số slot hủy mỗi giờ) và năng lực vận hành của đội ngũ để làm cơ sở chấm điểm ở Bước 3.