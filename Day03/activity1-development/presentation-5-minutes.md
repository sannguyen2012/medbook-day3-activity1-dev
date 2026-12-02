# Bài Trình Bày 5 Phút — Activity 1: AI-Assisted Development (MedBook Waiting List)

> **Thời lượng:** 5 phút (chia 5 phần rõ ràng, mỗi phần ~1 phút)  
> **Đối tượng nghe:** Giảng viên, các nhóm khác & nhóm QA (Activity 2)  
> **Tính năng:** *Dynamic Appointment Rescheduling & Waiting List Management* (`TASK-02`)  
> **Tài liệu nguồn:** `Day03/activity1-development/` (`task-plan.md`, `development-context.md`, `coding-log.md`, `unit-test-report.md`, `review-report.md`, `api-specification.md`, `development-handoff.md`)

---

## 1. Task thực hiện (~1 phút)
**Câu hỏi:** *User Story được phân rã thành những task nào và nhóm đã chọn task nào?*

### Phân rã Feature thành 7 Coding Tasks độc lập
Dựa trên Architecture Blueprint (Day 2), nhóm phân rã toàn bộ tính năng thành **7 coding tasks** theo thứ tự phụ thuộc:
1. **`TASK-01`**: Database Schema Foundation & Slot `reserved` Extension (`BR#3`, `BR#7`, `Q7`)
2. **`TASK-02`** *(ĐƯỢC CHỌN)*: **Patient Waiting List Registration & Self-Service Management** (`US-01`: `AC-01.1`–`01.4`, `US-04`, `US-05`)
3. **`TASK-03`**: Staff Waiting List Management & Priority Triage (`US-07`, `US-08`)
4. **`TASK-04`**: Slot Release Hook & Matching Candidate Engine (`US-06`)
5. **`TASK-05`**: Offer Lifecycle, Atomic Accept & Decline APIs (`US-03`)
6. **`TASK-06`**: Outbox Background Worker, Notification Adapter & Timeout Sweeper (`US-02`, `US-09`)
7. **`TASK-07`**: Frontend UI Integration (`public/js/views/`)

### Lý do chọn `TASK-02` cho Workshop (35 phút)
- **Độc lập hoàn toàn:** Không bị chặn bởi Outbox Worker hay trạng thái `slots.reserved`, triển khai trọn vẹn end-to-end từ DB → Repository → Service → REST API → Unit Tests.
- **Đúng trọng tâm MVP:** Bao phủ đầy đủ **4/4 Acceptance Criteria** của `US-01` (Must Have) cùng `US-04`, `US-05`, kiểm chứng được cả bảo mật (`BR#9` ownership, `Q10` ẩn `priority`) và đồng thời (partial unique index).
- **An toàn tuyệt đối:** Không sửa 16 endpoint hiện hữu, không thêm dependency runtime.

---

## 2. Implementation Summary (~1 phút)
**Câu hỏi:** *Những component hoặc file chính nào được tạo mới hoặc thay đổi?*

Nhóm tuân thủ nghiêm ngặt kiến trúc phân lớp **`Route → Service → Repository`** (không nhảy tầng, không gọi chéo service, 100% SQL thuần tham số hóa):

| Nhóm | File | Hành động | Vai trò chính |
|---|---|---|---|
| **Database** | `src/db/migrate.js` | **Extend** | Thêm bảng `waiting_list_entries` + partial unique index `one_active_waitlist_per_patient_doctor_date` (idempotent). |
| **Repository** | `src/repositories/waitingListRepository.js` | **New** | SQL tham số hóa cho CRUD & cập nhật có điều kiện `WHERE status = 'waiting'` khi hủy. |
| **Repository** | `src/repositories/doctorRepository.js`, `appointmentRepository.js` | **Extend** | Bổ sung `findById(id)` để xác thực bác sĩ và `replaceAppointmentId` không cần gọi chéo service. |
| **Service** | `src/services/waitingListService.js` | **New** | Toàn bộ business logic (`registerWaitingList`, `listMyWaitingList`, `cancelMyWaitingList`), `toPatientDto()` ẩn `priority`, bắt lỗi PG `23505 → 409`, hỗ trợ DI để unit test. |
| **API / Routes** | `src/routes/waitingList.routes.js`, `server.js` | **New / Extend** | 3 API mới cho `patient`: `POST /api/waiting-list`, `GET /api/my-waiting-list`, `DELETE /api/my-waiting-list/:id` (tái sử dụng `demoAuth`, `requireRole`). |
| **Unit Tests** | `tests/waitingList.unit.test.js` | **New** | 12 Unit Tests bằng `node:test` + `node:assert/strict` (không thêm thư viện ngoài). |

**Thành phần tái sử dụng giữ nguyên:** `demoAuth`, `requireRole`, `httpError`, `validate`, `slotRepository.listAvailableByDoctor`, và toàn bộ 16 API cũ.

---

## 3. Verification — Unit Tests & Code Review (~1 phút)
**Câu hỏi:** *Unit Tests và Code Review phát hiện điều gì?*

### Kết quả Unit Testing (`tests/waitingList.unit.test.js`)
- Thiết kế **12 test cases** kiểm thử hành vi theo đúng AC (không test chi tiết cài đặt), mock toàn bộ Repository & `nowProvider`:
  - `AC-01.1` + `Q10`: Đăng ký thành công, `priority` bị ẩn tuyệt đối khỏi DTO bệnh nhân.
  - `AC-01.2` + `BR#7`: Còn slot trống → không insert DB, trả `HTTP 200` (`redirect: true`, `availableSlots`).
  - `AC-01.3` + `Nguyên tắc V`: Trùng lặp & race condition `23505` → trả `HTTP 409`, không lộ lỗi SQL.
  - `AC-01.4` + `BR#9`: Ngày sai/quá khứ (`400`), bác sĩ không tồn tại (`404`), `replaceAppointmentId` sai chủ (`403`) / đã hủy (`409`).
  - `US-04` & `US-05`: Xem danh sách cá nhân, hủy hợp lệ, chặn hủy của người khác (`403`), chặn hủy khi không phải `waiting` hoặc race condition (`409`).

### Phát hiện giá trị từ AI-Assisted Code Review (`review-report.md`)
Code Review phát hiện **5 vấn đề** (`2 Major`, `3 Minor`), nhóm đã sửa ngay **4/5 vấn đề**:
1. **`REV-01` (Major — Đã sửa):** `parseInt("10abc")` chấp nhận ngầm chuỗi lỗi thành `10` → thay bằng `parsePositiveInt()` kiểm tra chặt số nguyên dương (`/^[1-9]\d*$/`).
2. **`REV-02` (Major — Đã sửa):** Thiếu guard phòng thủ `if (!patientId)` ở tầng Service → bổ sung trả `403` sớm.
3. **`REV-03` (Minor — Đã sửa):** Bắt lỗi DB khác `23505` bị nuốt log gốc → bổ sung `console.error(...)` phía server, vẫn giữ message tiếng Việt an toàn cho client.
4. **`REV-04` (Minor — Đã sửa):** Bổ sung thêm test case phủ các nhánh ID lỗi (`"10abc"`, `-5`) và `404` không tìm thấy.
5. **`REV-05` (Minor — Giữ nguyên có chủ đích):** Đề xuất đổi `serial` sang UUIDv4 → **từ chối trong MVP** để đồng bộ với 6 bảng hiện hữu, bù bằng kiểm tra ownership bắt buộc ở Service layer.

---

## 4. Human–AI Collaboration (~1 phút)
**Câu hỏi:** *AI làm tốt gì và Human phải điều chỉnh hoặc quyết định điều gì?*

| Vai trò | Đóng góp cụ thể trong Activity 1 |
|---|---|
| **AI làm tốt nhất** | • Phân rã feature thành 7 tasks có đồ thị phụ thuộc rõ ràng.<br>• Chắt lọc đúng `development-context.md` cho `TASK-02`, không bê toàn bộ hệ thống.<br>• Sinh code chuẩn kiến trúc phân lớp (`Route → Service → Repo`), SQL tham số hóa và hỗ trợ DI để mock.<br>• Sinh 12 Unit Tests bám sát từng AC và phát hiện lỗi tinh tế ở Code Review (`parseInt("10abc")`, nuốt log lỗi 500).<br>• Tổng hợp nhanh trọn bộ 7 tài liệu Development Package. |
| **Human phải quyết định & kiểm soát** | • **Chốt phạm vi:** Chọn `TASK-02` để đảm bảo hoàn thành chất lượng trong 35 phút.<br>• **Chặn AI tự bịa quy tắc:** Giữ nguyên các điểm `[Cần xác nhận]` (bắt buộc `doctorId`, chưa tự mở `doctor_id IS NULL`; trả `409` nếu hủy khi đang `offered` thay vì tự chế logic hủy offer).<br>• **Quyết định Code Review:** Chấp nhận sửa `REV-01`–`REV-04`, nhưng **từ chối `REV-05` (UUIDv4)** để giữ tính nhất quán với schema MedBook.<br>• **Chịu trách nhiệm cổng Quality Gate** và ghi nhận trung thực giới hạn môi trường chạy test. |

---

## 5. Quality Gate Decision (~1 phút)
**Câu hỏi:** *Task đã sẵn sàng chuyển sang QA chưa? Vì sao?*

### Quyết định: **`PASS – Ready for QA (có điều kiện xác minh runtime)`**

- **Vì sao ĐẠT bàn giao sang Activity 2 (QA):**
  1. Đúng phạm vi `TASK-02`, giữ nguyên 100% 16 API cũ và không thêm dependency runtime.
  2. Đáp ứng đủ `US-01` (`AC-01.1`–`01.4`), `US-04`, `US-05`, bảo vệ chặt bảo mật (`BR#9`, `Q10`) và đồng thời (`one_active_waitlist_per_patient_doctor_date`, conditional update).
  3. Không còn **Critical** hay **Major Issue** nào chưa xử lý sau Code Review.
  4. Bộ bàn giao **Development Package đầy đủ 7 tài liệu** (`task-plan.md`, `development-context.md`, `coding-log.md`, `unit-test-report.md`, `review-report.md`, `api-specification.md`, `development-handoff.md`).

- **Điều kiện & Rủi ro bàn giao rõ cho QA lưu ý:**
  1. **Xác minh thực thi runtime:** Do máy cục bộ chưa có `Node.js` và `PostgreSQL`, QA cần chạy ngay `node --test tests/waitingList.unit.test.js` và `npm test` (14 test cũ) trên môi trường có Node.js 20 + PostgreSQL 16.
  2. **Integration & Concurrency Test:** QA cần kiểm thử 2 request `POST /api/waiting-list` đồng thời trên PostgreSQL thật để xác nhận partial unique index trả `201` + `409`.
  3. **Rủi ro múi giờ (`HT-GAP-23`):** Kiểm tra ngày quá khứ đang dùng UTC, cần lưu ý khung giờ `00:00–06:59 UTC+7`.

---

### Câu kết ngắn khi thuyết trình
> *"Tóm lại, nhóm đã hoàn thành trọn vẹn `TASK-02` từ thiết kế ngữ cảnh, triển khai mã nguồn sạch, viết 12 unit tests, vá 4 lỗi qua Code Review và đóng gói đủ 7 tài liệu Development Package. Task đạt **PASS – Ready for QA** kèm danh sách rõ ràng các điểm QA cần kiểm chứng trên môi trường PostgreSQL thật ở Activity 2. Xin cảm ơn!"*

---

## 6. Phụ lục chi tiết từng Bước thực hiện (Đầu vào · Prompt · Lưu ý · Đầu ra)

Phần này tổng hợp cụ thể quy trình **Bước 0 → Bước 5** của Activity 1 để tiện đối chiếu hoặc trả lời Q&A khi trình bày.

### Bước 0 — Task Planning & Decomposition
- **Đầu vào (Input):**
  - `Day02/step_4_architecture_blueprint.md` (Architecture Blueprint: 9 components, API & Data Model)
  - `Day02/step_5_1_security_and_reliability_review.md` (Đánh giá rủi ro bảo mật & đồng thời)
  - `Day02/step_5_2_requirement_traceability_review.md` (Ma trận truy vết US/AC/BR & Open Questions)
  - `context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md` (8 nguyên tắc bất biến của MedBook)
- **Prompt sử dụng:**
  > *"Bạn là Technical Lead đang lập kế hoạch phát triển chức năng Dynamic Appointment Rescheduling & Waiting List Management cho MedBook. Dựa trên Architecture Blueprint (`Day02/step_4_architecture_blueprint.md`), Security & Traceability Review (`step_5_1`, `step_5_2`) và 8 nguyên tắc dự án (`10-nguyen-tac-va-rang-buoc.md`), hãy phân rã feature thành các coding tasks độc lập. **Không sinh mã nguồn.** Với mỗi task, nêu rõ: Mục tiêu, US/AC/BR liên quan, Thành phần ảnh hưởng, Phụ thuộc, Ưu tiên và Độ phức tạp (Low/Medium/High). Cuối cùng đề xuất 01 task phù hợp nhất cho thời lượng workshop 35 phút và giải thích lý do. Ghi kết quả vào `Day03/activity1-development/task-plan.md`."*
- **Lưu ý quan trọng:**
  - Tuyệt đối **không sinh code** ở bước này; mỗi lần chỉ triển khai **01 coding task độc lập**.
  - Kiểm tra kỹ không để task vượt phạm vi MVP/Release 1 (loại trừ `US-11`, `US-13`, `US-14`).
  - **Human chốt:** Phê duyệt danh sách 7 tasks (`TASK-01` → `TASK-07`) và chọn **`TASK-02`** vì độc lập hoàn toàn với Outbox/Worker.
- **Đầu ra (Output):**
  - `Day03/activity1-development/task-plan.md` (Danh sách 7 coding tasks, đồ thị phụ thuộc Mermaid, lý do chọn `TASK-02` và Human Review Checklist).

---

### Bước 1 — Xây dựng Development Context
- **Đầu vào (Input):**
  - `Day03/activity1-development/task-plan.md` (chỉ lấy `TASK-02`)
  - `Day02/step_4_architecture_blueprint.md`, `Day02/step_5_1_security_and_reliability_review.md`, `Day02/step_5_2_requirement_traceability_review.md`
  - Source code hiện có liên quan: `server.js`, `src/db/migrate.js`, `src/middleware/demoAuth.js`, `src/middleware/requireRole.js`, `src/repositories/slotRepository.js`, `src/repositories/doctorRepository.js`, `src/repositories/appointmentRepository.js`, `src/utils/validate.js`, `src/errors.js`
  - `context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md`
- **Prompt sử dụng:**
  > *"Bạn là Senior Full-Stack Software Engineer chuẩn bị triển khai `TASK-02: Patient Waiting List Registration & Self-Service Management` (`US-01`, `US-04`, `US-05`). Dựa trên các tài liệu đầu vào đã chỉ định, hãy xây dựng Task Context vào `Day03/activity1-development/development-context.md`. **Không sinh mã nguồn và không lập kế hoạch coding.** Chỉ trích xuất thông tin liên quan trực tiếp đến `TASK-02`: US/AC, Business Rules, thành phần Reuse/Extend/New, Data Entity & Patient DTO, file hiện có cần xem xét, coding conventions, rủi ro kỹ thuật và các mục chưa rõ. **Ràng buộc:** Không tự tạo thêm Business Rule/API mới; nội dung chưa đủ căn cứ bắt buộc đánh dấu `[Cần xác nhận]`."*
- **Lưu ý quan trọng:**
  - Nguyên tắc **"Ngữ cảnh trước, mã nguồn sau"**: chỉ chắt lọc đúng phạm vi `TASK-02`, không tóm tắt toàn bộ hệ thống làm nhiễu AI.
  - Phải ưu tiên **Reuse → Extend → New** (tái sử dụng `demoAuth`, `requireRole`, `slotRepository.listAvailableByDoctor`).
  - **Human chốt 3 mục `[Cần xác nhận]`:** (1) Bắt buộc `doctorId` (`NOT NULL`), chưa mở `doctor_id IS NULL`; (2) Hủy khi đang `offered` trả `409` trong `TASK-02`; (3) Ghi nhận rủi ro múi giờ UTC (`HT-GAP-23`).
- **Đầu ra (Output):**
  - `Day03/activity1-development/development-context.md`.

---

### Bước 2 — AI-Assisted Coding
- **Đầu vào (Input):**
  - `Day03/activity1-development/development-context.md` (đã Human duyệt)
  - Source code hiện có (`server.js`, `src/db/migrate.js`, `src/repositories/*`, `src/services/appointmentService.js`, `src/routes/appointments.routes.js`)
  - `context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md`
- **Prompt sử dụng:**
  > *"Bạn là Senior Full-Stack Software Engineer đang hiện thực hóa `TASK-02` cho MedBook. Dựa trên `Day03/activity1-development/development-context.md`, source code hiện có và 8 nguyên tắc trong `10-nguyen-tac-va-rang-buoc.md`, hãy: (1) Tóm tắt thành phần Reuse/Extend/New và BR sẽ hiện thực; (2) Triển khai migration `waiting_list_entries`, repository, service (hỗ trợ DI cho unit test, ẩn `priority` qua `toPatientDto`, kiểm tra ownership ở tầng service), và 3 route cho `patient`; (3) Ghi nhật ký triển khai vào `Day03/activity1-development/coding-log.md`. **Ràng buộc:** Không phá 16 endpoint cũ, không thêm dependency runtime, không để service gọi chéo service, 100% SQL tham số hóa `$1, $2...`, thông báo lỗi tiếng Việt không lộ SQL."*
- **Lưu ý quan trọng:**
  - Tuân thủ tuyệt đối kiến trúc 4 lớp (`Route → Service → Repository → PostgreSQL`).
  - `migrate.js` phải **idempotent** (`CREATE TABLE IF NOT EXISTS`, `CREATE UNIQUE INDEX IF NOT EXISTS`).
  - Hủy bản ghi chờ dùng **atomic conditional update** (`UPDATE ... WHERE id = $1 AND patient_id = $2 AND status = 'waiting' RETURNING id`) theo Nguyên tắc V.
  - Không mở rộng code ngoài `development-context.md`.
- **Đầu ra (Output):**
  - **Source code tạo mới:** `src/repositories/waitingListRepository.js`, `src/services/waitingListService.js`, `src/routes/waitingList.routes.js`
  - **Source code mở rộng:** `src/db/migrate.js`, `src/repositories/doctorRepository.js`, `src/repositories/appointmentRepository.js`, `server.js`
  - **Tài liệu:** `Day03/activity1-development/coding-log.md`.

---

### Bước 3 — AI-Assisted Unit Testing
- **Đầu vào (Input):**
  - `Day03/activity1-development/development-context.md`
  - Source code vừa triển khai (`src/services/waitingListService.js`, `src/repositories/waitingListRepository.js`, `src/routes/waitingList.routes.js`)
  - `tests/api.test.js` (tham khảo chuẩn `node:test` và `node:assert/strict` của repo)
- **Prompt sử dụng:**
  > *"Bạn là Senior Software Engineer & Test Engineer. Dựa trên `development-context.md`, source code vừa triển khai và các AC/BR của `TASK-02`, hãy xây dựng Unit Tests vào `tests/waitingList.unit.test.js` bằng `node:test` và `node:assert/strict` (không thêm thư viện). Tập trung kiểm thử hành vi (behavior) của `waitingListService` thông qua mock repository (`createWaitingListService(deps)`). Với mỗi test case, ghi rõ Scenario, US/AC/BR liên quan, Expected behavior và Dependency mock vào `Day03/activity1-development/unit-test-report.md`, đồng thời nêu rõ các trường hợp chưa bao phủ và hạn chế môi trường."*
- **Lưu ý quan trọng:**
  - Nguyên tắc VIII: **Kiểm thử từ Acceptance Criteria**, không test chi tiết cài đặt nội bộ.
  - Bắt buộc có test chứng minh: ẩn `priority` (`Q10`), chặn truy cập chéo tài khoản (`BR#9` → `403`), redirect slot trống (`AC-01.2`), và xử lý race condition `23505 → 409` không lộ SQL.
  - Ghi nhận trung thực giới hạn môi trường cục bộ (máy chưa cài `Node.js`/`PostgreSQL` nên chưa chạy live `node --test`).
- **Đầu ra (Output):**
  - `tests/waitingList.unit.test.js` (11 test cases ban đầu, nâng lên 12 sau Bước 4)
  - `Day03/activity1-development/unit-test-report.md`.

---

### Bước 4 — AI-Assisted Code Review
- **Đầu vào (Input):**
  - `Day03/activity1-development/development-context.md`
  - Toàn bộ Source Code đã tạo/sửa ở Bước 2 & `tests/waitingList.unit.test.js`
  - `context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md`
- **Prompt sử dụng:**
  > *"Bạn là Senior Full-Stack Software Engineer đang review mã nguồn và Unit Tests của `TASK-02`. Hãy đánh giá theo 6 khía cạnh: Functional correctness, Business Rule compliance, Maintainability, Reliability, Security và Unit Test quality. Với mỗi vấn đề, trình bày: Vị trí, Mức độ (`Critical / Major / Minor`), Tác động và Đề xuất cải thiện. **Không tự ý sửa mã nguồn trước khi Human xác nhận.** Ghi báo cáo vào `Day03/activity1-development/review-report.md`, sau khi được duyệt mới sửa các issue được chấp nhận và cập nhật lại Unit Tests."*
- **Lưu ý quan trọng:**
  - **AI chỉ đề xuất — Human quyết định** chấp nhận, điều chỉnh hoặc từ chối từng issue.
  - Kết quả thực tế: phát hiện 5 issues (`REV-01`–`REV-05`); Human chấp nhận sửa **4 issues** (`parsePositiveInt` chặn `"10abc"`, guard `patientId`, log lỗi 500 phía server, bổ sung test `400`/`404`) và **từ chối `REV-05`** (giữ `serial` thay vì đổi sang UUIDv4 trong MVP).
- **Đầu ra (Output):**
  - `src/services/waitingListService.js` & `tests/waitingList.unit.test.js` (đã cập nhật sau review)
  - `Day03/activity1-development/review-report.md`.

---

### Bước 5 — Development Quality Gate & API Specification
- **Đầu vào (Input):**
  - Toàn bộ artifacts từ Bước 0 → Bước 4: `task-plan.md`, `development-context.md`, `coding-log.md`, `unit-test-report.md`, `review-report.md`
  - Source code & Unit Tests phiên bản cuối (`src/routes/waitingList.routes.js`, `src/services/waitingListService.js`, `tests/waitingList.unit.test.js`)
- **Prompt sử dụng:**
  > *"Bạn là Technical Lead của dự án MedBook. Dựa trên toàn bộ artifacts từ Bước 0 đến Bước 4, hãy: (1) Chuẩn hóa đặc tả 3 REST API mới (method, path, role, request, response, error codes) vào `Day03/activity1-development/api-specification.md`; (2) Đánh giá 6 tiêu chí Development Quality Gate (Đạt / Chưa đạt kèm bằng chứng), tổng hợp Known Issues & rủi ro cho QA, và đề xuất `PASS – Ready for QA` hoặc `FAIL – Not Ready for QA` vào `Day03/activity1-development/development-handoff.md`. **Để trống mục Quyết định cuối cùng cho Human ký duyệt.**"*
- **Lưu ý quan trọng:**
  - Không được giấu hạn chế: nêu rõ điều kiện QA cần chạy `node --test tests/waitingList.unit.test.js` + `npm test` (14 test cũ) và test đồng thời trên PostgreSQL 16 thật.
  - Đảm bảo đủ **7 tệp chuẩn** trong `Day03/activity1-development/` làm đầu vào trực tiếp cho Activity 2 (QA).
- **Đầu ra (Output):**
  - `Day03/activity1-development/api-specification.md`
  - `Day03/activity1-development/development-handoff.md`
  - `Day03/activity1-development/presentation-5-minutes.md` & `MedBook_Day3_Activity1_Presentation.pptx` (Deliverables trình bày 5 phút).
