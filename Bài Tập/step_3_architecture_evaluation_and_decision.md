# Step 3: Architecture Evaluation and Decision

> **Vai trò:** Software Architect (Đánh giá & Khuyến nghị) + Independent Software Architecture Reviewer (Phản biện độc lập)  
> **Đầu vào:** Impact Analysis (`Step1_ImpactAnalysis.md`), Requirement Context (Activity 1), 03 Architecture Alternatives (`Step2_ArchitectureExploration.md`)

---

## 1. Lựa chọn Tiêu chí Đánh giá phù hợp với Bối cảnh MedBook

Không đánh đồng trọng số mọi tiêu chí; trọng số được phân bổ dựa trực tiếp trên đặc thù của MedBook (hệ thống y tế hiện hành gồm 6 bảng PostgreSQL, yêu cầu tính nhất quán nghiêm ngặt `one_active_appointment_per_slot`, giao dịch hủy lịch cũ nguyên tử `Q9`, SLA phát offer `<= 2 phút`, retry thông báo `Q8`, và mục tiêu ra mắt MVP nhanh):

- **Trọng số cao nhất — Độ tin cậy & Nhất quán dữ liệu (20%):** Bắt buộc không để double-booking (`BR#3`), không mất sự kiện slot trống, không tính nhầm timeout khi gửi SMS lỗi (`Q8`), đảm bảo giao dịch nguyên tử (`AC-03.1`, `Q9`).
- **Trọng số cao — Phù hợp kiến trúc hiện tại (15%):** Hạn chế tối đa thay đổi phá vỡ 15 REST API và 6 bảng PostgreSQL hiện hành.
- **Trọng số khá (mỗi tiêu chí 10%) — Độ đơn giản triển khai, Khả năng bảo trì, Khả năng mở rộng, Security & Privacy, Thời gian triển khai:** Đảm bảo kịp ra mắt MVP, bảo vệ quyền riêng tư y tế (`Q10`), dễ thêm `US-11/US-12` ở đợt kế tiếp.
- **Trọng số bổ trợ (mỗi tiêu chí 5%) — Chi phí vận hành, Khả năng rollback, Mức độ phù hợp với đội ngũ:** Đảm bảo khả thi thực tế với quy mô dự án bệnh viện vừa và nhỏ.

---

## 2. So sánh chuyên sâu 03 Phương án

### 2.1. Option A — Synchronous Modular Monolith + DB-Polling Scheduler
- **Điểm mạnh:** Phù hợp nhất với mã nguồn hiện tại; triển khai và rollback nhanh; giữ trọn ACID transaction trên PostgreSQL cho `AC-03.1` (`Q9`) và `BR#3`.
- **Hạn chế:** Gắn chặt API hủy lịch (`POST /appointments/:id/cancel`) với tiến trình lọc ứng viên và gọi cổng SMS/Email (`Q8`). Nếu cổng SMS chậm 10 giây hoặc chết, API hủy lịch bị ảnh hưởng trực tiếp. Nếu kích hoạt Cascading Slot Release (`AC-03.1`), việc chạy đồng bộ dễ gây khóa chéo (deadlock) trên bảng `slots`.
- **Trade-off chính:** Tốc độ phát triển nhanh nhất nhưng chịu rủi ro suy giảm độ tin cậy và độ trễ ở đúng thời điểm "giờ cao điểm" — chính là bối cảnh Business Problem cần giải quyết.

### 2.2. Option B — Event-Driven Modular Monolith + Transactional Outbox & Background Worker
- **Điểm mạnh:** Giải quyết trực diện điểm yếu của Option A mà không dính nhược điểm hạ tầng của Option C.
  - Ghi sự kiện `SlotReleased` vào `outbox_events` trong cùng transaction với `POST /appointments/:id/cancel` -> **không bao giờ mất sự kiện** (tránh lỗi dual-write), API hủy lịch phản hồi cực nhanh.
  - Background Worker xử lý bất đồng bộ việc lọc ứng viên (`<= 2 phút`, `Q11`), gọi SMS/Email kèm retry 3 lần/2 phút (`Q8`), và quét timeout `15/5 phút` (`Q4`).
  - Giao dịch chấp nhận offer + hủy lịch cũ (`AC-03.1`, `Q9`) vẫn chạy trong **1 ACID transaction trên cùng PostgreSQL**, bảo toàn tuyệt đối `one_active_appointment_per_slot` (`BR#3`).
  - Nếu có Cascading Slot Release, slot cũ chỉ cần ghi thêm 1 event vào Outbox để Worker xử lý ở chu kỳ ngay sau đó -> không bao giờ deadlock.
- **Hạn chế:** Phải xây dựng thêm lớp Outbox Dispatcher, đảm bảo tính **idempotent** cho mọi handler của Worker, và vận hành thêm 1 tiến trình Worker process (cùng codebase).
- **Trade-off chính:** Chấp nhận tăng nhẹ nỗ lực thiết kế ban đầu (~15–20% so với Option A) để đổi lấy độ tin cậy cao, tách biệt lỗi bên thứ ba và đường băng sạch cho Release 1.1/2 (`US-11`, `US-12`).

### 2.3. Option C — Extracted Microservices + Message Broker
- **Điểm mạnh:** Cách ly lỗi ở cấp độ hạ tầng và mở rộng độc lập từng dịch vụ (đặc biệt khi Notification có lưu lượng hàng triệu tin nhắn).
- **Hạn chế:** Phá vỡ lợi thế ACID 1 cơ sở dữ liệu; biến thao tác đổi lịch nguyên tử (`AC-03.1`, `Q9`) thành bài toán Distributed Saga cực kỳ phức tạp với nguy cơ lỗi đồng bộ dữ liệu (inconsistency) cao. Thời gian triển khai, chi phí vận hành (Broker, Tracing, CI/CD nhiều repo) và độ khó rollback không tương xứng với bài toán MedBook hiện tại.
- **Trade-off chính:** Quá mức cần thiết (over-engineering) cho MVP; giải quyết bài toán quy mô chưa tồn tại nhưng lại làm tăng rủi ro chính xác dữ liệu y tế ngay hiện tại.

### 2.4. Khuyến nghị của AI (AI Recommendation)
- **Đề xuất:** **Option B (Event-Driven Modular Monolith + Transactional Outbox & Background Worker)**.
- **Rationale:** Option B là điểm cân bằng tối ưu duy nhất vừa bảo đảm **Strong Consistency (ACID)** cho các ràng buộc y tế cốt lõi (`BR#2`, `BR#3`, `BR#7`, `Q9`), vừa bảo đảm **Reliability & Resilience** cho các tác vụ bất đồng bộ (`Q4` timeout, `Q8` retry 3 lần/2 phút, `Q11` SLA `<= 2 phút`) trên nền tảng PostgreSQL sẵn có của MedBook.

---

## 3. Phản biện Độc lập (Independent Software Architecture Reviewer)

> **Vai trò:** Independent Software Architecture Reviewer — phản biện lại khuyến nghị Option B ở trên.

1. **Giả định chưa hợp lý cần kiểm chứng:**
   - Đánh giá trên giả định *"PostgreSQL chịu tải tốt vai trò vừa là OLTP DB vừa là hàng đợi Outbox/Worker"*. Nếu Worker polling bảng `outbox_events` quá dày (ví dụ mỗi 500ms) với nhiều bản ghi cũ chưa được dọn dẹp, bảng Outbox sẽ gây phình WAL/index bloat và ảnh hưởng trực tiếp tới truy vấn đặt lịch khám (`GET /slots/available`).
   - Đánh giá giả định Option A *buộc phải gọi SMS đồng bộ trong request hủy lịch*, nhưng thực tế Option A vẫn có thể ghi bản ghi `notifications (status='pending')` vào DB và để Cron job quét gửi (DB-as-Queue đơn giản), khi đó ranh giới thực tế giữa Option A (cải tiến) và Option B trở nên gần nhau hơn.
2. **Rủi ro bị bỏ sót ở Option B:**
   - **Poison Pill Event (Sự kiện độc):** Nếu 1 sự kiện trong `outbox_events` bị lỗi logic liên tục không thể xử lý, Worker có thể kẹt vòng lặp vô hạn nếu không có **Dead Letter Queue (DLQ)** / trạng thái `failed_permanently` và cơ chế cảnh báo `staff`.
   - **Đồng bộ đồng hồ Timeout (`Q4`):** Với offer gấp chỉ có **5 phút** (khi giờ khám `< 2 giờ`), nếu độ trễ Outbox + retry SMS (tối đa 2 phút) cộng dồn mà không tính mốc `expires_at` từ thời điểm *gửi thông báo thành công* (`delivered_at`/`sent_at` theo `Q8`), bệnh nhân sẽ bị mất oan thời gian phản hồi.
   - **Duy trì ranh giới module (Modular Discipline):** Trong Monolith, lập trình viên rất dễ truy vấn trực tiếp bảng của module khác (vi phạm encapsulation), khiến Monolith biến thành "Big Ball of Mud" và khó tách microservice trong tương lai.
3. **Trường hợp phương án khác sẽ phù hợp hơn:**
   - **Option A phù hợp hơn** nếu MedBook chỉ phục vụ 1 phòng khám nhỏ (< 500 lượt khám/ngày), thời hạn ra mắt MVP cực gấp (< 2 tuần) và nhóm chỉ cần phiên bản thử nghiệm (pilot) nhanh với 1 server duy nhất.
   - **Option C phù hợp hơn** nếu hệ thống triển khai cho một chuỗi bệnh viện đa chi nhánh có hàng chục nghìn slot biến động mỗi giờ, đã có sẵn hạ tầng Kafka/Kubernetes và có nhiều team kỹ thuật độc lập cần deploy riêng rẽ.
4. **Câu hỏi Software Architect phải trả lời trước khi chốt quyết định:**
   - Đội ngũ đã có sẵn cơ chế dọn dẹp (`TTL/archiving`) cho `outbox_events` và DLQ cho các sự kiện lỗi vĩnh viễn chưa?
   - Nếu sau này cần tách `Notification Service` ra riêng (khi mở rộng `US-12` và đa kênh Zalo/SMS/Email), thiết kế giao diện (interface) của Option B có đảm bảo tách sạch không cần sửa lõi không?
   - Mốc bắt đầu đếm `15/5 phút` (`expires_at`) được chốt chính xác tại sự kiện nào trong vòng đời gửi thông báo?

---

## 4. Ma trận Trade-off (Trade-off Matrix)

*Thang điểm: 1 (Rất kém) đến 10 (Rất tốt). Tổng điểm = $\sum (\text{Trọng số} \times \text{Điểm})$.*

| Tiêu chí | Trọng số | Option A (Sync Monolith) | Option B (Outbox Monolith) | Option C (Microservices) |
|---|---:|---:|---:|---:|
| Phù hợp kiến trúc hiện tại | 15% | 9 (1.35) | 8 (1.20) | 4 (0.60) |
| Độ đơn giản triển khai | 10% | 9 (0.90) | 7 (0.70) | 4 (0.40) |
| Khả năng bảo trì | 10% | 6 (0.60) | 8 (0.80) | 7 (0.70) |
| Khả năng mở rộng | 10% | 5 (0.50) | 8 (0.80) | 9 (0.90) |
| Độ tin cậy (Reliability & Consistency) | 20% | 6 (1.20) | 9 (1.80) | 7 (1.40) |
| Security & Privacy | 10% | 8 (0.80) | 9 (0.90) | 8 (0.80) |
| Chi phí vận hành | 5% | 9 (0.45) | 8 (0.40) | 4 (0.20) |
| Khả năng rollback | 5% | 8 (0.40) | 8 (0.40) | 6 (0.30) |
| Mức độ phù hợp với đội ngũ | 5% | 9 (0.45) | 8 (0.40) | 5 (0.25) |
| Thời gian triển khai | 10% | 9 (0.90) | 7 (0.70) | 4 (0.40) |
| **Tổng điểm** | **100%** | **7.55** | **8.10** | **5.95** |

---

## 5. Quyết định Kiến trúc (Architecture Decision Record - Summary)

| Nội dung | Quyết định của nhóm |
|---|---|
| **Phương án AI đề xuất cao nhất** | **Option B** — Event-Driven Modular Monolith + Transactional Outbox & Background Worker (`8.10 / 10`). |
| **Phương án nhóm lựa chọn** | **Option B** (kèm bổ sung cơ chế DLQ, dọn dẹp Outbox định kỳ, và đóng gói `NotificationAdapter` theo interface chuẩn để sẵn sàng tách dịch vụ nếu cần). |
| **Lý do lựa chọn** | (1) Giữ nguyên ACID transaction trên PostgreSQL cho `AC-03.1`/`Q9` và `one_active_appointment_per_slot` (`BR#3`); (2) Tách rời hoàn toàn API hủy lịch khỏi lỗi/độ trễ SMS/Email (`Q8`); (3) Hỗ trợ an toàn cho Timeout `15/5 phút` (`Q4`), Retry 3 lần/2 phút (`Q8`) và Cascading Slot Release mà không tăng nặng hạ tầng Broker/Microservice. |
| **Trade-off chấp nhận** | Chấp nhận thêm độ phức tạp triển khai ban đầu cho `outbox_events`, Worker process và cơ chế idempotency; chấp nhận độ trễ bất đồng bộ nhỏ (vài giây, vẫn rất xa ngưỡng SLA `<= 2 phút` của `Q11`) giữa lúc hủy lịch và lúc phát offer. |
| **Rủi ro còn lại cần theo dõi** | (1) Nguy cơ phình bảng `outbox_events` nếu thiếu job dọn dẹp; (2) Nguy cơ kẹt sự kiện lỗi (Poison Pill) nếu thiếu cảnh báo DLQ; (3) Cần kỷ luật mã nguồn giữ ranh giới giữa các module trong Monolith; (4) Chưa chốt chính thức 3 câu hỏi nhỏ từ Bước 1 (mở khóa `paused`, `doctor_id` nullable, bật/tắt cascading release). |

---

## 6. Human Checkpoint (Phê duyệt Architecture Decision)

- [x] Đã rà soát cả phân tích khuyến nghị lẫn phản biện độc lập (Independent Reviewer).
- [x] Đã cân nhắc yếu tố thực tế (quy mô MedBook 6 bảng, thời gian ra mắt MVP, năng lực vận hành không cần dựng Kafka/RabbitMQ).
- [x] Phê duyệt **Option B** làm cơ sở chi tiết hóa thành Architecture Blueprint ở Bước 4.
- [x] Ghi nhận rõ 3 biện pháp bổ sung bắt buộc vào Bước 4: tính `expires_at` sau khi gửi thông báo thành công (`Q8`), thêm trạng thái DLQ cho Outbox, và đóng gói interface cho Notification.