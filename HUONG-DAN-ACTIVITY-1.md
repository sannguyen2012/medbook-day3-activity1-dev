# HƯỚNG DẪN HOẠT ĐỘNG 1 — Phát triển phần mềm với sự hỗ trợ của AI

**Buổi 3 · Phát triển phần mềm bằng AI và kỹ thuật đảm bảo chất lượng (AI-Driven Development & Quality Engineering)** — Triển khai tính năng **danh sách chờ (waiting list)** cho MedBook bằng Spec-Kit + Coding Agent.

## 1. Tổng quan

**Mục tiêu** sử dụng AI để chuyển thiết kế thành mã nguồn có thể hoạt động — từ *Bộ tài liệu đặc tả (Specification Package)* của Buổi 2 thành **Bộ sản phẩm phát triển (Development Package)** sẵn sàng bàn giao cho QA (Hoạt động 2).

**Kết quả mong đợi:** mã nguồn có chất lượng, có kiểm thử đơn vị (unit test), đáp ứng các tiêu chí chất lượng đã thống nhất và sẵn sàng để QA thực hiện kiểm thử tích hợp.

### 1.1 Hoạt động 1


| # | Bước                                                                       | AI hỗ trợ như thế nào                                                                 | Lệnh chính                         | Đầu ra (trong`bai-nop/day3/activity1-dev/`)                                      |
| :-: | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------ | ---------------------------------------------------------------------------------- |
| 1 | **Lập kế hoạch và phân rã công việc (Plan & Task Decomposition)**    | Lập kế hoạch và chia tính năng thành các công việc lập trình                   | `/speckit-tasks`, `/speckit-analyze` | `task-plan.md` — Danh sách công việc lập trình và công việc được chọn |
| 2 | **Xây dựng ngữ cảnh (Build Context)**                                    | Xây dựng ngữ cảnh cần thiết cho công việc lập trình được chọn                | Prompt thông thường               | `dev-context.md` — Ngữ cảnh phát triển                                        |
| 3 | **Triển khai (Implement)**                                                  | Lập trình, sinh mã nguồn và gỡ lỗi dựa trên ngữ cảnh                            | `/speckit-implement`                 | Mã nguồn (`src/`, `public/`) + `coding-log.md`                                   |
| 4 | **Kiểm thử (Test)**                                                        | Thiết kế, sinh và chạy các bài kiểm thử đơn vị                                  | Prompt thông thường               | `tests/waitlist.test.js` + `unit-test-report.md`                                   |
| 5 | **Rà soát mã nguồn với sự hỗ trợ của AI (AI-Assisted Code Review)** | Phân tích mã nguồn, tìm vấn đề, đề xuất cải tiến                              | Prompt thông thường               | `review-report.md` — Tổng hợp kết quả rà soát của AI                       |
| 6 | **Đánh giá điều kiện chất lượng (Quality Gate)**                    | Đánh giá theo danh sách tiêu chí; con người quyết định có bàn giao hay không | `/speckit-converge` + prompt         | `api-specification.md`, `dev-handoff.md`, `quality-gate.md`                        |

### 1.2 Development Package — bộ sản phẩm bàn giao cho Hoạt động 2

Hoạt động 2 (QA — đảm bảo chất lượng) tiếp nhận **chính xác các tệp dưới đây**. Giữ nguyên tên tệp và prompt của bạn phải yêu cầu AI ghi kết quả vào đúng các đường dẫn này.


| Thành phần (theo slide)                                  | Tệp                                                    | Được tạo ở bước |
| ---------------------------------------------------------- | ------------------------------------------------------- | :--------------------: |
| Kế hoạch lập trình (Coding Plan)                       | `task-plan.md`                                          |           1           |
| Ngữ cảnh phát triển (Development Context)              | `dev-context.md`                                        |           2           |
| Mã nguồn (Source Code)                                   | `src/`, `public/`, `tests/` + nhật ký `coding-log.md` |           3           |
| Kết quả kiểm thử đơn vị (Unit Test Results)         | `unit-test-report.md`                                   |           4           |
| Tổng hợp kết quả rà soát của AI (AI Review Summary) | `review-report.md`                                      |           5           |
| Các API mới (New APIs)                                   | `api-specification.md`                                  |           6           |
| Tài liệu bàn giao cho QA (Handover to QA)               | `dev-handoff.md`                                        |           6           |
| Quyết định Quality Gate                                 | `quality-gate.md`                                       |           6           |

### 1.3 Nguyên tắc làm việc

- **AI đề xuất — bạn quyết định (👤).** AI: *Phân tích · Sinh nội dung · Đề xuất · Đánh giá*. Con người: *Rà soát · Xác thực · Phê duyệt · Quyết định*.
- **Ngữ cảnh trước, mã nguồn sau.** Chất lượng mã nguồn phụ thuộc vào chất lượng của Development Context.
- **Tài liệu trước, mã nguồn sau** (nguyên tắc VII trong bộ nguyên tắc của dự án — constitution): mọi thay đổi về yêu cầu đều phải được cập nhật vào `spec.md`/`plan.md`/`tasks.md` trước khi thay đổi mã nguồn.
- Kết quả AI tạo ra khác nhau ở mỗi lần chạy — hãy đọc các câu hỏi/báo cáo thực tế trước khi trả lời; không sao chép và dán một cách máy móc. Mỗi lệnh Spec-Kit mất khoảng 3–15 phút (lệnh triển khai mất nhiều thời gian hơn).

### 1.4 Khung viết prompt

Một prompt tốt trong hoạt động này thường trả lời được sáu câu hỏi sau. Hãy áp dụng khung này cho mọi bước;


| # | Câu hỏi                                                                                                        | Ví dụ cách diễn đạt                                                                                                            |
| :-: | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 1 | **Nhiệm vụ / vai trò** — AI cần làm gì, trong vai trò nào?                                              | "Hãy đóng vai người rà soát mã nguồn (Code Reviewer)…", "Hãy phân chia công việc theo…"                               |
| 2 | **Đầu vào** — AI cần đọc *chính xác* những tệp nào?                                                  | Cung cấp đường dẫn cụ thể; tránh yêu cầu "đọc toàn bộ repo"                                                            |
| 3 | **Đầu ra** — cần ghi vào tệp nào, gồm những mục nào?                                                  | Tên tệp chính xác trong bảng 1.2; liệt kê các mục (lấy từ cột OUTPUT — đầu ra — trên slide)                         |
| 4 | **Ràng buộc** — AI KHÔNG được làm gì?                                                                   | Không sửa mã nguồn, không thêm thư viện phụ thuộc, không tự đặt ra quy tắc nghiệp vụ, không xóa bài kiểm thử… |
| 5 | **Phần việc của con người** — AI phải để trống những mục nào hoặc đánh dấu `[CẦN XÁC NHẬN]`? | "Để trống mục … cho tôi điền", "không tự trả lời những nội dung này"                                                  |
| 6 | **Điểm dừng** — khi nào AI cần dừng để bạn rà soát?                                                  | "Dừng sau đợt triển khai này", "Chạy cho đến khi các bài kiểm thử đều đạt, sau đó dừng lại"                      |

**Với các lệnh Spec-Kit:** nhập `/speckit-<command> <description>` — phần mô tả chính là prompt. Spec-Kit đã có quy trình làm việc riêng, nên bạn chỉ cần nêu **phạm vi, thứ tự, trọng tâm và các ràng buộc**; không cần mô tả cách lệnh hoạt động.

# 2. Cấu trúc thư mục

Repo này **chính là thư mục gốc của dự án MedBook** (hãy mở terminal và Claude Code tại thư mục gốc của repo).

```
medbook-day3-activity1-dev/
├── README.md                        ← giới thiệu repo
├── HUONG-DAN-ACTIVITY-1.md          ← tài liệu hướng dẫn này (tiếng Việt)
├── GUIDE-ACTIVITY-1.md              ← tài liệu hướng dẫn này (tiếng Anh)
├── MEDBOOK.md                       ← tài liệu hệ thống MedBook (chạy ứng dụng, API, kiến trúc)
├── context/
│   ├── yeu-cau-chuc-nang-moi.md     ← yêu cầu ban đầu của tính năng danh sách chờ
│   └── boi-canh-chung/              ← hệ thống MedBook hiện tại (chỉ đọc)
├── bai-nop/                         ← bài nộp
│   ├── day2/                        ← ĐẦU VÀO: tài liệu hỗ trợ từ Buổi 2 (bản thiết kế kiến trúc…)
│   └── day3/activity1-dev/          ← ĐẦU RA: Development Package của Hoạt động 1
├── src/ public/ tests/ doc/ …       ← mã nguồn MedBook (chưa có danh sách chờ)
├── .specify/ .claude/skills/        ← Spec-Kit (sao chép từ Buổi 2 hoặc tạo ở Phụ lục A)
└── specs/001-waiting-list/          ← ĐẦU VÀO: Specification Package từ Buổi 2
```

## 3. Đầu vào của Hoạt động 1

Đây cũng là danh sách các tệp bạn sẽ chỉ định cho AI đọc trong prompt.


| Đầu vào                                                                                | Vị trí trong repo                                                                                                                                                                                                                                    |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Bộ tài liệu đặc tả sẵn sàng cho AI sử dụng (AI-Ready Specification Package)** | `specs/001-waiting-list/spec.md` (user story — câu chuyện người dùng, FR — yêu cầu chức năng, AC — tiêu chí chấp nhận theo Given-When-Then, mục Clarifications — các nội dung đã làm rõ), `specs/001-waiting-list/checklists/` |
| **Bản thiết kế kiến trúc (Architecture Blueprint)**                                  | `bai-nop/day2/04-architecture-blueprint.md`, `specs/001-waiting-list/plan.md`, `research.md`                                                                                                                                                           |
| **Mã nguồn và mô-đun hiện có (Existing Source Code & Modules)**                    | `src/`, `public/`, `tests/api.test.js`, `doc/backend-flows.md`, `context/boi-canh-chung/06-thanh-phan-va-luong.md`                                                                                                                                     |
| **Mô hình dữ liệu và API (Data Model & APIs)**                                       | `specs/001-waiting-list/data-model.md`, `contracts/`, `doc/data-model.md`, `context/boi-canh-chung/04-du-lieu.md`, `05-api.md`                                                                                                                         |
| **Quy tắc nghiệp vụ và ràng buộc (Business Rules & Constraints)**                   | `.specify/memory/constitution.md`, `context/boi-canh-chung/02-quy-tac-nghiep-vu.md`, `10-nguyen-tac-va-rang-buoc.md`                                                                                                                                   |

## 4. Bước 0 — Thiết lập môi trường

### 0.1 Sao chép Specification Package từ Buổi 2

Sao chép từ thư mục làm việc của nhóm bạn ở Buổi 2 (thư mục `medbook/` trong repo cũ của khóa học) vào thư mục gốc của repo này:

```bash
DAY2=../MedBook-SpecKit-Course/medbook     # ← thay bằng thư mục làm việc của nhóm bạn ở Buổi 2
cp -R "$DAY2/.specify" "$DAY2/.claude" "$DAY2/specs" .
cp -R "$DAY2/bai-nop/day2/." bai-nop/day2/
git add -A && git commit -m "chore: import Specification Package from Session 2"
```

- Sau khi đã sao chép `.specify/`, **KHÔNG** chạy lại `specify init --force` (lệnh này có thể ghi đè các mẫu tài liệu, bao gồm `constitution.md`). Nếu thiếu `.claude/skills/speckit-*`, hãy sao lưu `.specify/memory/constitution.md` trước, sau đó chạy `specify init --here --integration claude --script sh --force` và sao chép lại tệp constitution đã sao lưu.
- **Chưa có Specification Package** (vắng buổi học trước, làm lại từ đầu…) → thực hiện **[Phụ lục A](#appendix-a--no-specification-package-yet-fast-track-the-session-2-part)** trước, rồi quay lại đây.

**👤 Kiểm tra đầu vào:** có tệp `specs/001-waiting-list/spec.md` (không còn mục `[NEEDS CLARIFICATION]` — cần làm rõ), cùng với `plan.md`, `data-model.md`, `contracts/`, `checklists/` và `.specify/memory/constitution.md`.

<a id="03-run-the-medbook-baseline"></a>

### 0.2 Chạy phiên bản MedBook hiện tại làm mốc đối chiếu

```bash
# Dùng cơ sở dữ liệu riêng cho bài thực hành — các bài kiểm thử XÓA dữ liệu, tuyệt đối không trỏ đến cơ sở dữ liệu chứa dữ liệu thật
docker compose up db -d                      # hoặc sử dụng PostgreSQL cài trực tiếp trên máy
export DATABASE_URL="postgres://medbook:medbook@localhost:55432/medbook"
npm ci && npm run db:migrate && npm run db:seed
npm test && npm run lint                     # mong đợi: 14 bài kiểm thử đều đạt, lint không báo lỗi
```

Nếu không có Docker: sử dụng PostgreSQL trên máy, tạo cơ sở dữ liệu `medbook` và thiết lập `DATABASE_URL` tương ứng. Nếu cổng 55432 đã được sử dụng → đổi cổng trong `docker-compose.yml`.

### 0.3 Tạo nhánh làm việc và mở Claude Code

```bash
git checkout -b feature/waitlist   # Spec-Kit không tạo nhánh; bước 5 rà soát bằng "git diff main"
claude                             # nhập "/" → bạn sẽ thấy các lệnh speckit-*
```

Không thấy các lệnh `speckit-*`: thoát Claude Code, kiểm tra thư mục `.claude/skills/` có tồn tại không, rồi mở lại `claude` tại thư mục gốc của repo.

## 5. Các bước thực hiện và gợi ý viết prompt

### Bước 1 — Lập kế hoạch và phân rã công việc

#### 1.1 Tasks — phân rã công việc triển khai

- **Lệnh:** `/speckit-tasks <description>`
- **Tác dụng:** Chuyển plan (kế hoạch) + spec (đặc tả) thành danh sách công việc có thứ tự: nhóm theo user story (mỗi story có thể kiểm thử độc lập), có mã ID (T001…), đường dẫn tệp, ký hiệu `[P]` cho các công việc có thể làm song song và các công việc kiểm thử cho từng tiêu chí.
- **Kết quả:** `specs/001-waiting-list/tasks.md`
- **👤 Kiểm tra:** Mỗi story có một nhóm công việc; mỗi công việc có đường dẫn tệp.

**✍️ Gợi ý viết prompt:**

- Nêu cách **nhóm** công việc: theo user story, để mỗi story có thể được kiểm thử độc lập.
- Đề xuất **thứ tự triển khai**. Hãy tự hỏi: tầng nào phải có trước để tầng phía trên có thể sử dụng? (dữ liệu → logic cốt lõi để chọn ứng viên/tạo đề nghị đặt lịch → cơ chế kích hoạt khi một khung giờ khám được giải phóng → phản hồi của bệnh nhân → hết hạn → API → UI). Đối chiếu với `plan.md` của nhóm bạn.
- Yêu cầu mỗi công việc có **đường dẫn tệp** và **dẫn chiếu tới AC tương ứng**.
- Đừng quên **các công việc kiểm thử** cho mọi AC — nêu rõ yêu cầu **kiểm thử đồng thời (concurrency)** (tại sao tính năng này cần kiểm thử như vậy?).

#### 1.2 Analyze — bước kiểm tra bắt buộc trước khi lập trình

- **Lệnh:** `/speckit-analyze`
- **Tác dụng:** CHỈ ĐỌC. Đối chiếu `spec.md`, `plan.md`, `tasks.md` và constitution để phát hiện mâu thuẫn, trùng lặp, yêu cầu chưa có công việc tương ứng và vi phạm nguyên tắc; phân loại mức độ từ CRITICAL (nghiêm trọng nhất) → LOW (thấp).
- **Kết quả:** Báo cáo trong cuộc trò chuyện (không ghi ra tệp).
- **👤 Kiểm tra:** Đọc báo cáo; phải xử lý các vấn đề CRITICAL trước khi triển khai.

**✍️ Gợi ý viết prompt:**

- Chỉ cần nhập lệnh, không cần mô tả — lệnh tự đọc spec/plan/tasks/constitution.
- Để xem xét kỹ hơn một nội dung, hãy thêm trọng tâm sau lệnh (ví dụ: những AC nào chưa có công việc tương ứng).

#### 1.3 Xử lý các vấn đề do Analyze phát hiện (chỉ sửa tài liệu)

- **Lệnh:** Prompt thông thường.
- **Tác dụng:** Xử lý các vấn đề CRITICAL/HIGH (nghiêm trọng nhất/cao) bằng cách cập nhật spec/plan/tasks — KHÔNG sửa mã nguồn (tài liệu trước, mã nguồn sau).
- **Kết quả:** `spec.md`/`plan.md`/`tasks.md` được cập nhật.
- **👤 Kiểm tra:** Không còn vấn đề CRITICAL; có thể chạy lại `/speckit-analyze` để xác nhận.

**✍️ Gợi ý viết prompt:**

- Nêu rõ **nguồn**: báo cáo từ lệnh `/speckit-analyze` vừa chạy.
- **Phạm vi sửa:** mức độ nghiêm trọng nào phải xử lý ngay? Những mức độ còn lại được xử lý thế nào (sửa hay chỉ liệt kê)?
- **Nơi được phép sửa:** chỉ được sửa ba tài liệu nào? Nêu tên nguyên tắc trong constitution để AI hiểu vì sao **không được sửa mã nguồn** ở bước này.
- Yêu cầu AI **báo cáo lại**: đối với mỗi vấn đề đã xử lý → sửa tệp nào, mục nào.
- Ngăn AI tự suy diễn: không thêm quy tắc nghiệp vụ ngoài những nội dung đã thống nhất trong **Clarifications**.

#### 1.4 Coding Plan và chọn công việc cho buổi thực hành

- **Lệnh:** Prompt thông thường.
- **Tác dụng:** Tổng hợp kế hoạch thành **Coding Plan (Kế hoạch lập trình)** theo slide, đồng thời đề xuất **Selected Task (Công việc được chọn)** — phạm vi nhóm bạn sẽ lập trình trong buổi học này. Thời gian thực hành có hạn: phạm vi tối thiểu là **user story P1 (MVP — sản phẩm khả dụng tối thiểu) hoạt động từ đầu đến cuối**; các nhóm làm nhanh có thể thực hiện cả 3 đợt triển khai ở bước 3.
- **Kết quả:** `bai-nop/day3/activity1-dev/task-plan.md`
- **👤 Kiểm tra:** Bạn xác nhận phạm vi, thứ tự ưu tiên và các ước lượng; ghi tên người phê duyệt vào mục "Team decision" (Quyết định của nhóm).

**✍️ Gợi ý viết prompt:**

- **Đầu vào:** `tasks.md`, `plan.md`, `spec.md` và bản thiết kế kiến trúc trong `bai-nop/day2/` (nếu có).
- **Đầu ra:** chính xác là `bai-nop/day3/activity1-dev/task-plan.md`.
- **Các mục:** lấy từ cột *OUTPUT — Coding Plan* trên slide "Planning" (phân rã công việc, các mô-đun bị ảnh hưởng, thay đổi API/UI/cơ sở dữ liệu, các phụ thuộc, rủi ro và giả định, chiến lược kiểm thử đơn vị).
- Danh sách công việc nên trình bày dưới dạng **bảng** — tự chọn các cột (gợi ý: ID, story, AC, tệp, phụ thuộc, `[P]`, ước lượng S/M/L — nhỏ/vừa/lớn).
- **Rủi ro** cần nêu rõ: xử lý đồng thời, múi giờ (HT-GAP-23), ngăn việc đặt trùng lịch (HT-GAP-03).
- Yêu cầu AI **đề xuất Selected Task** (tối thiểu là user story P1 từ đầu đến cuối) và chia thành 3 đợt triển khai, kèm lý do.
- Để lại mục **"Team decision"** (phạm vi đã thống nhất, mức độ ưu tiên, người phê duyệt) cho con người điền.
- Ràng buộc: không tự tạo công việc ngoài `tasks.md`; không sửa các endpoint (điểm truy cập API) hiện có.

### Bước 2 — Xây dựng ngữ cảnh

#### 2.1 Rà soát các checklist về chất lượng yêu cầu

- **Lệnh:** Prompt thông thường.
- **Tác dụng:** `/speckit-implement` **TỪ CHỐI CHẠY** nếu còn bất kỳ mục nào trong checklist chưa được đánh dấu. AI kiểm tra từng mục, đánh dấu những mục đã đáp ứng (kèm bằng chứng), xử lý những thiếu sót nhỏ và liệt kê những mục cần con người quyết định. Đây cũng là cách để phát hiện ngữ cảnh còn thiếu trước khi lập trình.
- **Kết quả:** `specs/001-waiting-list/checklists/*.md` (đã đánh dấu) + danh sách câu hỏi.
- **👤 Kiểm tra:** Bạn biết chính xác những mục nào cần mình quyết định.

**✍️ Gợi ý viết prompt:**

- **Phạm vi:** tất cả các tệp trong `specs/001-waiting-list/checklists/`.
- Mỗi mục được kiểm tra đối chiếu với **những tài liệu nào** (spec, plan, data-model, contracts)?
- Đưa ra cho AI **3 hướng xử lý rõ ràng**: đã đáp ứng → đánh dấu + ghi chú vị trí bằng chứng; thiếu sót nhỏ → sửa tài liệu rồi đánh dấu; cần quyết định → giữ nguyên `[ ]` và liệt kê để bạn xử lý.
- Một ràng buộc quan trọng: **không đánh dấu bất kỳ mục nào khi chưa có bằng chứng**.

#### 2.2 Con người quyết định những nội dung còn bỏ ngỏ

- **Lệnh:** Prompt thông thường.
- **Tác dụng:** Bạn trả lời những nội dung mà AI không được phép tự quyết định.
- **Kết quả:** `spec.md` (Clarifications/FRs) + tất cả các mục trong checklist đều được đánh dấu.
- **👤 Kiểm tra:** Mọi mục trong checklist đều là `[x]`.

**✍️ Gợi ý viết prompt:**

- Prompt này chứa **các quyết định của nhóm bạn**, không phải các câu hỏi. Hãy đọc danh sách thực tế do bước 2.1 trả về trước khi viết.
- Viết **theo chủ đề**, không viết theo mã ID `CHK…` (các ID thay đổi ở mỗi lần chạy).
- Mọi quyết định phải **cụ thể**: có làm hay không; các con số (thời gian, ngưỡng); trong hay ngoài phạm vi.
- Các chủ đề thường gặp (đối chiếu với danh sách thực tế của bạn): độ trễ/SLA (cam kết mức dịch vụ) khi hiển thị đề nghị đặt lịch và xử lý hết hạn; lịch sử từ chối/hết hạn để nhân viên theo dõi; trạng thái đã đọc/chưa đọc; bệnh nhân đang có một đề nghị đặt lịch bị trùng với khung giờ mới; các chỉ số đo lường thành công.
- Thêm một câu quy định **mặc định** cho các nội dung còn lại (ví dụ: chọn phương án đơn giản nhất, không thêm quy tắc nghiệp vụ mới).
- Yêu cầu AI **ghi các quyết định vào mục Clarifications** trong `spec.md` (bổ sung FR, công việc và bài kiểm thử nếu cần), sau đó **đánh dấu** các mục checklist tương ứng.

#### 2.3 Development Context cho công việc được chọn

- **Lệnh:** Prompt thông thường.
- **Tác dụng:** Xây dựng **Development Context (Ngữ cảnh phát triển)** cho đúng phạm vi đã chọn ở bước 1.4 — *đúng công việc, đúng thông tin, vừa đủ, có thể truy xuất nguồn gốc*. Tệp này là "bộ nhớ làm việc" cho mọi lệnh triển khai ở bước 3.
- **Kết quả:** `bai-nop/day3/activity1-dev/dev-context.md`
- **👤 Kiểm tra:** Xác minh các giả định, làm rõ các điểm chưa rõ, bổ sung ngữ cảnh còn thiếu; **phê duyệt chiến lược lập trình** (ghi "Approved — name — date", tức "Đã phê duyệt — tên — ngày", ở cuối tệp).

**✍️ Gợi ý viết prompt:**

- **Phạm vi:** dựa trên mục "Team decision" trong `task-plan.md`.
- **Các mục:** lấy từ cột *OUTPUT — AI-Ready Development Context* trên slide "Understanding context" (các mô-đun bị ảnh hưởng, tệp mã nguồn liên quan, các phụ thuộc, quy tắc nghiệp vụ cần áp dụng, chiến lược lập trình, ràng buộc lập trình, quy ước lập trình). Bổ sung mục tiêu/phạm vi và những thiếu sót/giả định.
- Yêu cầu **thông tin cụ thể**: đường dẫn + hàm/dòng mã. Bắt buộc AI **đọc mã nguồn thực tế** trong `src/`, không suy đoán. Chỉ định các ví dụ tốt để AI đọc (`doc/backend-flows.md`, một service hiện có).
- **Quy tắc nghiệp vụ:** cả các BR mới (Business Rules — quy tắc nghiệp vụ) trong spec **lẫn** các HT-BR hiện có không được làm sai lệch (`context/boi-canh-chung/02-quy-tac-nghiep-vu.md`); mỗi quy tắc phải có ID + nguồn.
- **Chiến lược lập trình:** gợi ý các nội dung AI cần trả lời — Offer Engine (bộ máy xử lý đề nghị đặt lịch) được gọi ở đâu, transaction (giao dịch) và row lock (khóa hàng dữ liệu) hoạt động như thế nào, sweeper (tiến trình định kỳ xử lý hết hạn) chạy ra sao.
- **Ràng buộc:** từng nguyên tắc trong 8 nguyên tắc của constitution được áp dụng *cụ thể* như thế nào cho công việc này.
- **Quy ước:** yêu cầu AI rút ra từ mã nguồn hiện có (định dạng phản hồi lỗi, ngôn ngữ thông báo, cách phân tầng, cách viết SQL).
- Nguyên tắc xây dựng ngữ cảnh (context engineering): **ngắn gọn, đầy đủ, mỗi mục đều dẫn nguồn**; các giả định phải đánh dấu `[CẦN XÁC NHẬN]`, AI không được tự trả lời.

### Bước 3 — Triển khai

Chia công việc thành 3 đợt (batch) để có thể rà soát từng phần. **Chỉ thực hiện những đợt nằm trong phạm vi đã thống nhất ở bước 1.4.** Sau mỗi đợt: đọc `git diff`, chạy `npm test && npm run lint`, cập nhật nhật ký (3.5), rồi commit.

**Gợi ý chung cho cả ba đợt chạy `/speckit-implement`:**

- **Giới hạn phạm vi đợt triển khai** bằng cách nêu tên nhóm công việc — nếu không, AI sẽ làm tất cả các công việc còn lại.
- Chỉ định **ngữ cảnh**: `dev-context.md`.
- Nêu tên các **tệp mẫu** để AI làm theo (ví dụ: `src/services/appointmentService.js`, `doc/backend-flows.md`).
- Nhắc lại 2–3 **ràng buộc quan trọng nhất trong constitution** đối với đợt đó.
- Nhắc AI sử dụng **`DATABASE_URL` đã được thiết lập** khi chạy các bài kiểm thử.
- Yêu cầu AI **đánh dấu `[X]`** những công việc đã hoàn thành và **dừng sau đợt triển khai** để bạn rà soát.

#### 3.1 Triển khai đợt 1 — nền tảng dữ liệu và lựa chọn ứng viên

- **Lệnh:** `/speckit-implement <description>`
- **Tác dụng:** Thực hiện các công việc trong `tasks.md`, đánh dấu `[X]` khi hoàn thành. Đợt 1: migration (thay đổi cấu trúc cơ sở dữ liệu), repository (lớp truy cập dữ liệu), Offer Engine (chọn ứng viên, tạo đề nghị đặt lịch). Thiết lập `DATABASE_URL` trỏ đến cơ sở dữ liệu thực hành trước khi chạy các bài kiểm thử.
- **Kết quả:** Mã nguồn trong `src/`, `tests/`; `tasks.md` được đánh dấu.
- **👤 Kiểm tra:** Đọc `git diff`; chạy `npm test`, `npm run lint`.

**✍️ Gợi ý viết prompt:**

- Phạm vi: chỉ các công việc **migration, repository, Offer Engine** (tìm ứng viên phù hợp + tạo đề nghị đặt lịch).
- Những ràng buộc nên nêu trong đợt này: SQL có tham số (parameterised SQL); transaction + row lock; không thêm thư viện phụ thuộc mới.
- Áp dụng tất cả các gợi ý chung ở trên.

#### 3.2 Chạy các bài kiểm thử và tìm nguyên nhân gốc rễ của lỗi

- **Lệnh:** Prompt thông thường.
- **Tác dụng:** Một lỗi thường gặp: `node --test` chạy các tệp kiểm thử SONG SONG trên cùng một cơ sở dữ liệu, gây ra deadlock (khóa chết). Mục tiêu là xử lý nguyên nhân gốc rễ, chứ không phải làm yếu các bài kiểm thử.
- **Kết quả:** Tất cả các bài kiểm thử đều đạt, lint không báo lỗi.
- **👤 Kiểm tra:** Cả 14 bài kiểm thử hiện có và các bài kiểm thử mới đều đạt.

**✍️ Gợi ý viết prompt:**

- Lệnh cần chạy và **cơ sở dữ liệu nào** được sử dụng: dùng `DATABASE_URL` đã thiết lập — không đổi cổng, không động đến các cơ sở dữ liệu khác.
- Yêu cầu **phân tích nguyên nhân gốc rễ**: đọc kỹ lỗi, không suy đoán.
- **Cấm**: xóa bài kiểm thử, nới lỏng các điều kiện kiểm tra (assertion), thay đổi hành vi của 14 bài kiểm thử hiện có.
- **Điều kiện hoàn thành:** tất cả các bài kiểm thử đều đạt **và** lint không báo lỗi.
- Yêu cầu AI **giải thích ngắn gọn nguyên nhân** (vài dòng) để bạn đưa vào nhật ký.

#### 3.3 Triển khai đợt 2 — luồng chấp nhận/từ chối và xử lý đồng thời

- **Lệnh:** `/speckit-implement <description>`
- **Tác dụng:** Bổ sung các điểm kích hoạt (hook) sau khi hủy lịch hẹn/mở lại khung giờ khám, chức năng chấp nhận/từ chối đề nghị đặt lịch, xử lý xung đột lịch và tình huống tranh chấp khi hai bệnh nhân cùng chấp nhận một lúc.
- **Kết quả:** Mã nguồn + các bài kiểm thử.
- **👤 Kiểm tra:** `npm test`, `npm run lint` đều đạt.

**✍️ Gợi ý viết prompt:**

- Phạm vi (4 nhóm công việc): cơ chế kích hoạt **sau khi commit giao dịch** khi hủy lịch hẹn và mở lại khung giờ khám; chấp nhận/từ chối; xung đột lịch; tình huống tranh chấp khi **hai bệnh nhân chấp nhận cùng một lúc**.
- Áp dụng tất cả các gợi ý chung (ngữ cảnh, dừng sau đợt triển khai, `DATABASE_URL`).

#### 3.4 Triển khai đợt 3 — xử lý hết hạn, API, UI

- **Lệnh:** `/speckit-implement <description>`
- **Tác dụng:** Xây dựng sweeper để xử lý các đề nghị đặt lịch đã hết hạn, các endpoint mới và giao diện người dùng (UI) tối thiểu (nhân viên thêm bệnh nhân vào danh sách chờ; bệnh nhân thấy thẻ đề nghị đặt lịch kèm đồng hồ đếm ngược).
- **Kết quả:** Mã nguồn + các bài kiểm thử.
- **👤 Kiểm tra:** Mọi công việc trong phạm vi đã chọn đều được đánh dấu trong `tasks.md`.

**✍️ Gợi ý viết prompt:**

- **Sweeper:** nêu rõ cơ chế hoạt động (theo `plan.md` — thành phần nào chạy tiến trình này định kỳ? Nó đọc trạng thái từ đâu? Chu kỳ chạy được cấu hình như thế nào?).
- **API:** các endpoint mới cần có (đối chiếu với `contracts/`).
- **UI tối thiểu — mô tả theo từng vai trò:** nhân viên có thể làm gì? Bệnh nhân nhìn thấy gì và có thể nhấn vào đâu?
- Nhắc AI sử dụng `DATABASE_URL` khi chạy các bài kiểm thử.

#### 3.5 Nhật ký lập trình (thực hiện sau MỖI đợt triển khai)

- **Lệnh:** Prompt thông thường.
- **Tác dụng:** Ghi lại vòng lặp AI ↔ Lập trình viên ở mỗi đợt: AI đã sinh ra những gì, bạn phát hiện gì khi rà soát, bạn đã yêu cầu AI thay đổi những gì và vì sao. QA ở Hoạt động 2 sử dụng tệp này để biết các vấn đề đã xảy ra ở đâu.
- **Kết quả:** `bai-nop/day3/activity1-dev/coding-log.md` (mỗi đợt thêm một mục mới).
- **👤 Kiểm tra:** Mục "Developer decisions" (Quyết định của lập trình viên) do bạn viết/phê duyệt; sau đó chạy `git add -A && git commit -m "feat(waitlist): batch N"`.

**✍️ Gợi ý viết prompt:**

- Yêu cầu AI **thêm mục "Batch N"** và **không xóa các mục trước đó**.
- Làm theo vòng lặp trên slide "Code generation": AI đã sinh ra những gì → lập trình viên phát hiện gì khi rà soát → những thay đổi đã được yêu cầu và lý do (logic nghiệp vụ, thiết kế, bảo mật, phong cách lập trình) → xác nhận.
- Bổ sung các dữ kiện: ID công việc đã hoàn thành, các tệp được thêm/thay đổi (từ `git diff`), lỗi gặp phải + nguyên nhân gốc rễ, kết quả test/lint (số lượng đạt/không đạt).
- Để lại mục **"Developer decisions"** cho bạn.
- Câu ràng buộc: **chỉ ghi lại những gì thực sự đã xảy ra**, không suy đoán.

### Bước 4 — Kiểm thử

#### 4.1 Bổ sung các bài kiểm thử dựa trên tiêu chí chấp nhận

- **Lệnh:** Prompt thông thường.
- **Tác dụng:** Viết các bài kiểm thử có thể truy xuất về từng AC (luồng thuận lợi, trường hợp biên, hết hạn, xử lý đồng thời) và báo cáo những AC chưa có bài kiểm thử, cùng với độ bao phủ kiểm thử.
- **Kết quả:** `tests/waitlist.test.js`, `bai-nop/day3/activity1-dev/unit-test-report.md`
- **👤 Kiểm tra:** Có bảng đối chiếu AC → bài kiểm thử, không có AC nào trong phạm vi bị bỏ trống; bạn đánh dấu chấp nhận kết quả.

**✍️ Gợi ý viết prompt:**

- **Căn cứ xây dựng bài kiểm thử:** các AC trong `spec.md` và các công việc kiểm thử trong `tasks.md` — *không phải từ mã nguồn* (nguyên tắc VIII). Giới hạn trong phạm vi đã thống nhất.
- Nêu **tệp kiểm thử** và **mẫu phong cách viết kiểm thử** (`tests/api.test.js`, `node --test`); mỗi bài kiểm thử có một chú thích dẫn chiếu đến ID của AC tương ứng.
- Liệt kê **các loại trường hợp cần bao phủ**: luồng thuận lợi, trường hợp biên, trường hợp không hợp lệ, hết hạn, **xử lý đồng thời**. Liệt kê các trường hợp biên từ spec của chính nhóm bạn (danh sách chờ trống? tất cả đều từ chối? trùng lịch hẹn? khung giờ khám sắp bắt đầu?…). Đối với bài kiểm thử đồng thời, nêu **kết quả mong đợi** (bao nhiêu người thành công?).
- Yêu cầu AI chạy kiểm thử và viết **`unit-test-report.md`** với các mục theo cột *OUTPUT — Unit Test Package* trên slide "Unit testing" (các trường hợp kiểm thử, dữ liệu kiểm thử, kết quả kiểm thử, độ bao phủ), cộng thêm **bảng AC → bài kiểm thử** (AC nào chưa có bài kiểm thử?) và nêu những bài kiểm thử AI đã viết đúng/đã phải sửa, cùng lý do.
- Đo độ bao phủ: `node --test --experimental-test-coverage tests/*.test.js`.
- Để lại mục **"Accept results"** (Chấp nhận kết quả) cho bạn.

### Bước 5 — Rà soát mã nguồn với sự hỗ trợ của AI

#### 5.1 Rà soát mã nguồn và kiểm tra bảo mật

- **Lệnh:** Prompt thông thường.
- **Tác dụng:** Rà soát các thay đổi mã nguồn (diff): chất lượng, lỗi, bảo mật, tình huống tranh chấp (race condition), hiệu năng; phân loại các vấn đề thành FIX NOW (Sửa ngay) / TECH DEBT (Nợ kỹ thuật).
- **Kết quả:** `bai-nop/day3/activity1-dev/review-report.md`
- **👤 Kiểm tra:** Có ≥ 3 vấn đề kèm mức độ nghiêm trọng và vị trí `file:line` (tệp:dòng); cột "Decision" (Quyết định — Accept/Reject) do bạn điền.

**✍️ Gợi ý viết prompt:**

- **Nội dung cần rà soát:** diff nào? (`git diff main` trên nhánh `feature/waitlist`).
- **Đầu vào hỗ trợ** theo cột INPUT trên slide "Review Code": kết quả kiểm thử đơn vị, tiêu chuẩn lập trình (constitution), hướng dẫn kiến trúc và quy tắc nghiệp vụ (`dev-context.md`).
- **Các khía cạnh cần rà soát** theo khung "AI will analyse" trên slide: chất lượng mã nguồn, bảo mật, khả năng bảo trì, hiệu năng, quy ước lập trình, tái cấu trúc mã nguồn — đồng thời đối chiếu với từng nguyên tắc I–VIII.
- Về **bảo mật**, hãy đặt các câu hỏi cụ thể cho tính năng này: có nguy cơ SQL injection (chèn mã SQL độc hại) không? Bệnh nhân A có thể chấp nhận đề nghị đặt lịch của bệnh nhân B không? Nhiều bệnh nhân có thể cùng nhận một khung giờ khám không? Các lần chạy sweeper có bị chồng chéo không?
- **Đầu ra:** các mục theo cột OUTPUT trên slide (Code Quality Report — Báo cáo chất lượng mã nguồn, Security Findings — Các vấn đề bảo mật phát hiện được, Maintainability Issues — Các vấn đề về khả năng bảo trì, Refactoring Suggestions — Đề xuất tái cấu trúc mã nguồn, Recommended Actions — Hành động được khuyến nghị). Mỗi vấn đề cần có: ID, mức độ nghiêm trọng, `file:line`, đề xuất, **FIX NOW / TECH DEBT + lý do**, và cột **"Decision"** để trống.
- Yêu cầu AI **nêu rõ những nội dung chưa chắc chắn** hoặc không thể xác minh; **không sửa mã nguồn** ở bước này.

#### 5.2 Xử lý các vấn đề đã được chấp nhận

- **Lệnh:** Prompt thông thường.
- **Tác dụng:** Sửa các vấn đề bạn đã đánh dấu Accept + FIX NOW; các vấn đề TECH DEBT được giữ nguyên và đưa vào dev-handoff ở bước 6.
- **Kết quả:** Mã nguồn đã sửa + `review-report.md` được cập nhật trạng thái.
- **👤 Kiểm tra:** `npm test && npm run lint` đều đạt; không còn vấn đề Critical nào chưa được xử lý.

**✍️ Gợi ý viết prompt:**

- **Phạm vi:** chỉ các vấn đề có Decision = Accept **và** FIX NOW; không động đến Reject / TECH DEBT.
- Với mỗi vấn đề: sửa mã nguồn + **một bài kiểm thử chứng minh lỗi đã được sửa** + cập nhật cột trạng thái trong `review-report.md`.
- Điều kiện hoàn thành: các bài kiểm thử và lint đều đạt. Nhắc AI thêm mục "Fixes from review" (Các sửa đổi từ quá trình rà soát) vào `coding-log.md`.

### Bước 6 — Đánh giá điều kiện chất lượng phát triển (Development Quality Gate)

#### 6.1 Converge — còn thiếu những gì?

- **Lệnh:** `/speckit-converge`
- **Tác dụng:** So sánh mã nguồn hiện tại với spec/plan/tasks và BỔ SUNG vào `tasks.md` các công việc chưa hoàn thành. Nếu có công việc mới (nằm trong phạm vi đã thống nhất) → chạy `/speckit-implement`, sau đó chạy lại `/speckit-analyze`.
- **Kết quả:** `tasks.md` (có thêm các công việc, nếu có).
- **👤 Kiểm tra:** Không còn thiếu sót nào trong phạm vi, hoặc mọi thiếu sót đều có công việc tương ứng / được ghi nhận là ngoài phạm vi.

**✍️ Gợi ý viết prompt:**

- Chỉ cần nhập lệnh, không cần mô tả.

#### 6.2 Hoàn thiện tài liệu đặc tả API và tài liệu bàn giao phát triển

- **Lệnh:** Prompt thông thường.
- **Tác dụng:** Tổng hợp các tài liệu bàn giao cho QA. `api-specification.md` lấy **mã nguồn làm nguồn thông tin chuẩn** (source of truth); `dev-handoff.md` là tài liệu đầu tiên mà nhóm QA cần đọc.
- **Kết quả:** `bai-nop/day3/activity1-dev/api-specification.md`, `dev-handoff.md`
- **👤 Kiểm tra:** Sau khi đọc `dev-handoff.md`, QA biết cần chạy gì, kiểm thử gì và những giới hạn nào cần lưu ý.

**✍️ Gợi ý viết prompt:**

- Hai tệp dành cho **hai đối tượng đọc khác nhau** — hãy viết yêu cầu riêng cho từng tệp, (A) và (B).
- **(A) Đặc tả API:** nguồn thông tin chuẩn là **mã nguồn** (`src/routes`, `src/services`); đối chiếu với `contracts/` và ghi lại mọi điểm không khớp. Mỗi endpoint mới cần có: phương thức (method), đường dẫn (path), vai trò, headers, request (yêu cầu), response (phản hồi) mẫu, mã lỗi. Đừng quên **các endpoint hiện có mà hành vi đã thay đổi** (ví dụ: việc hủy lịch hẹn giờ đây kích hoạt tạo đề nghị đặt lịch).
- **(B) Tài liệu bàn giao phát triển:** hãy tự hỏi *"QA cần biết những gì để có thể bắt đầu mà không phải quay lại hỏi lập trình viên?"* — phạm vi đã làm/chưa làm, các tệp đã thay đổi, các quyết định quan trọng, **cách chạy** (biến môi trường mới, tài khoản demo, cách nhanh chóng thiết lập tình huống "khung giờ khám được giải phóng → đề nghị đặt lịch xuất hiện"), kết quả kiểm thử, các vấn đề đã biết + TECH DEBT, **các khu vực có rủi ro cần kiểm thử kỹ**, những gì AI đã làm đúng/sai.
- Ở cuối tài liệu bàn giao: một **danh mục có liên kết** đến 6 tệp còn lại của Development Package.

#### 6.3 Đánh giá Quality Gate

- **Lệnh:** Prompt thông thường.
- **Tác dụng:** AI kiểm tra checklist, thu thập bằng chứng, phát hiện thiếu sót và **đề xuất** PASS/FAIL. Tech Lead (trưởng nhóm kỹ thuật) / người phê duyệt của nhóm rà soát bằng chứng và đưa ra quyết định cuối cùng.
- **Kết quả:** `bai-nop/day3/activity1-dev/quality-gate.md`
- **👤 Kiểm tra:** Mục "Final decision (Human)" (Quyết định cuối cùng của con người) có PASS/FAIL, người quyết định, lý do, các ngoại lệ được chấp nhận (nếu có).

**✍️ Gợi ý viết prompt:**

- Yêu cầu AI **chạy các bài kiểm thử và lint trước** để có bằng chứng mới nhất.
- **Tiêu chí:** 7 mục trong khung "Quality Checklist" trên slide "Development Quality Gate". Với mỗi tiêu chí, yêu cầu: Met / Not met (Đáp ứng / Chưa đáp ứng) + **bằng chứng** (tệp, số liệu, kết quả đầu ra của lệnh). Gợi ý tệp nào chứng minh tiêu chí nào (ví dụ: kiểm thử đơn vị ↔ `unit-test-report.md`; không có thư viện phụ thuộc mới ↔ `package.json`).
- AI chỉ **đề xuất** PASS/FAIL + danh sách việc cần làm nếu FAIL; để lại mục **"Final decision (Human)"**.
- Câu ràng buộc: **không bao giờ kết luận PASS khi chưa có bằng chứng**.

#### 6.4 Bàn giao

PASS → commit, tạo tag và push repo lên nơi nhóm QA có thể truy cập:

```bash
npm test && npm run lint
git add -A && git commit -m "feat(waitlist): Development Package — Quality Gate PASS"
git tag day3-activity1-done
git push -u origin feature/waitlist --tags   # sau khi thêm remote của nhóm: git remote add origin <url>
```

FAIL → quay lại bước tương ứng trong danh sách việc cần làm của `quality-gate.md`, rồi đánh giá lại theo bước 6.3.

## 6. Nghiệm thu cuối cùng cho Hoạt động 1

```bash
npm test && npm run lint     # 14 bài kiểm thử hiện có + các bài kiểm thử mới đều đạt
npm start                    # http://localhost:4300 (mật khẩu của mọi tài khoản demo: demo123)
```

Kiểm tra thủ công: nhân viên `mai.staff@medbook.local` thêm `an@medbook.local` vào danh sách chờ (mức ưu tiên cao nhất) → một bệnh nhân khác (ví dụ: `linh@medbook.local`) đặt rồi hủy một khung giờ khám → `an@` nhìn thấy thẻ đề nghị đặt lịch → Accept (Chấp nhận) → nhìn thấy lịch hẹn. (Tên các mức ưu tiên và các thao tác tuân theo quyết định của nhóm bạn ở Buổi 2.)

**Checklist bài nộp** — `bai-nop/day3/activity1-dev/` chứa:

- [ ]  `task-plan.md` — mục "Team decision" đã được điền.
- [ ]  `dev-context.md` — chiến lược lập trình đã được phê duyệt.
- [ ]  `coding-log.md` — mỗi đợt triển khai có một mục.
- [ ]  `unit-test-report.md` — bảng AC → bài kiểm thử, độ bao phủ kiểm thử.
- [ ]  `review-report.md` — ≥ 3 vấn đề, cột Decision đã được điền.
- [ ]  `api-specification.md`, `dev-handoff.md`
- [ ]  `quality-gate.md` — quyết định cuối cùng của con người.

## 7. Tổng kết (slide "Activity 1 – Summary")

Trả lời ngắn gọn ở cuối `quality-gate.md` hoặc trong buổi thảo luận nhóm:

1. Development Context của nhóm bạn còn thiếu gì khiến AI tạo ra kết quả sai hoặc phải chỉnh sửa? (*AI cần ngữ cảnh đầy đủ để sinh mã nguồn có chất lượng.*)
2. Coding Plan đã giúp ngăn việc sinh mã nguồn không cần thiết ở đâu? (*Lập kế hoạch trước giúp giảm công việc phải làm lại.*)
3. Quá trình rà soát mã nguồn đã phát hiện lỗi nào mà kiểm thử không phát hiện được? (*AI có thể sinh mã nguồn, nhưng con người phải rà soát.*)
4. Bài kiểm thử nào đã phát hiện lỗi sớm, trước khi tích hợp? (*Kiểm thử đơn vị xác minh hành vi trước khi tích hợp.*)
5. Quality Gate có ngăn việc gì lại không? (*Chỉ nên bàn giao tính năng khi đáp ứng các tiêu chí chất lượng đã thống nhất.*)
6. Prompt nào của bạn phải viết lại nhiều nhất, và còn thiếu mục nào trong khung viết prompt ở phần 1.4?

**Những điều quan trọng cần ghi nhớ:** AI tăng tốc quá trình phát triển nhưng không thay thế kỹ sư phần mềm · chất lượng mã nguồn phụ thuộc vào chất lượng Development Context · AI nên hỗ trợ toàn bộ quy trình phát triển chứ không chỉ viết mã nguồn · Human-in-the-Loop (con người tham gia kiểm soát và quyết định trong quy trình) là yếu tố then chốt · một Development Package đầy đủ là nền tảng của công tác đảm bảo chất lượng (QA).

## 8. Những điều nên biết trước (kinh nghiệm từ các lần chạy thử trước đây)

- `/speckit-implement` **từ chối chạy** nếu `checklists/*.md` còn các mục chưa được đánh dấu — đừng bỏ qua bước 2.1–2.2, nếu không lệnh implement sẽ báo lỗi và dừng lại.
- `node --test` chạy các tệp kiểm thử song song trên cùng một cơ sở dữ liệu, nên đôi khi bạn sẽ gặp deadlock giữa 2 bài kiểm thử — đây là một thiếu sót thực sự trong cách thiết lập kiểm thử, không phải lỗi gõ lệnh của bạn; bước 3.2 nhằm tìm nguyên nhân gốc rễ thay vì xóa bài kiểm thử.
- `/speckit-analyze` có thể phát hiện những sai sót thực sự nghiêm trọng trong spec/plan/tasks của chính nhóm bạn (ví dụ: AC không có công việc tương ứng, một quy tắc được viết khác nhau ở hai nơi) — hãy đọc kỹ báo cáo, đừng bỏ qua.
- Spec-Kit không tạo nhánh Git; bước 0.4 đã tạo nhánh `feature/waitlist` — bước 5 dựa vào `git diff main`.
- Máy chủ chạy theo UTC và thời gian của các khung giờ khám không chứa thông tin múi giờ (HT-GAP-23) — mọi quy tắc dạng "còn bao lâu nữa đến lịch hẹn" đều cần được kiểm thử kỹ.
- Prompt thiếu **ràng buộc** (mục 4 trong khung viết prompt) là lý do phổ biến nhất khiến AI sửa mã nguồn trong khi chỉ được phép sửa tài liệu, hoặc xóa bài kiểm thử để làm cho việc chạy kiểm thử đạt.
- Kết quả AI tạo ra khác nhau ở mỗi lần chạy (tên các mục, số lượng câu hỏi, cách đặt tên biến…) — hãy đọc những gì AI thực sự tạo ra trước khi quyết định.

<a id="appendix-a--no-specification-package-yet-fast-track-the-session-2-part"></a>

## Phụ lục A — Chưa có Specification Package: thực hiện nhanh phần việc của Buổi 2

Chỉ dành cho các nhóm **chưa có** kết quả làm việc ở Buổi 2. Đây là cách rút gọn tối thiểu để có `spec.md`, `plan.md` và `tasks.md` đủ tốt cho Hoạt động 1; các bước rà soát tài liệu của Buổi 2 được bỏ qua.

**A.0 Khởi tạo Spec-Kit** (tại thư mục gốc của repo này, trên nhánh `main`):

```bash
specify check
specify init --here --integration claude --script sh --force   # Windows không có bash: --script ps
git add -A && git commit -m "chore: specify init"
```

**A.1 Constitution (Bộ nguyên tắc của dự án)** — `/speckit-constitution <description>` → `.specify/memory/constitution.md` (có đầy đủ 8 nguyên tắc I–VIII, không còn `[PLACEHOLDER]` — chỗ giữ chỗ chưa được điền).

**✍️ Gợi ý viết prompt:**

- **Nguồn:** `context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md`.
- Yêu cầu **đầy đủ 8 nguyên tắc I–VIII** — tóm tắt từng nguyên tắc bằng một cụm từ ngắn trong prompt để AI không bỏ sót nguyên tắc nào.
- Bổ sung các **ràng buộc kỹ thuật bổ sung** từ tệp nguồn (phiên bản Node/Express/PostgreSQL, frontend thuần, thông báo lỗi bằng tiếng Việt không làm lộ SQL, seed dữ liệu có thể chạy lại, kiểm tra quyền sở hữu ở tầng service…).
- Nêu **phiên bản** (1.0.0) và yêu cầu AI bỏ qua các nội dung dẫn chiếu đến thư mục WB-2 (thư mục này không tồn tại trong repo).

**A.2 Specify (Đặc tả)** — `/speckit-specify <description>` → `specs/001-waiting-list/spec.md`. Lệnh có thể dừng lại để hỏi tối đa 3 câu hỏi: hãy đọc các câu hỏi thực tế và trả lời theo quyết định của nhóm (định dạng `Q1: B, Q2: …`).

**✍️ Gợi ý viết prompt:**

- Diễn đạt lại `context/yeu-cau-chuc-nang-moi.md` bằng lời của chính nhóm bạn: **vấn đề** hiện tại → **tính năng** mong muốn (điều gì kích hoạt tính năng, ai được chọn theo những tiêu chí nào, bệnh nhân phản hồi ra sao, điều gì xảy ra khi từ chối/không phản hồi, xung đột lịch, ai được thông báo).
- Nêu tên các **vai trò** người dùng.
- Yêu cầu **≥ 3 user story** + các AC theo **Given-When-Then** (Cho trước — Khi — Thì), bao phủ luồng thuận lợi và các trường hợp biên — liệt kê những trường hợp biên mà nhóm muốn có.
- Ràng buộc: giữ nguyên hành vi hiện có, tuân thủ constitution. Không bàn về công nghệ (specify chỉ mô tả "cái gì / tại sao").

**A.3 Clarify (Làm rõ)** — `/speckit-clarify` → mục `## Clarifications` trong `spec.md`.

**✍️ Gợi ý viết prompt:**

- Khuyến nghị: **chỉ cần nhập lệnh**, rồi trực tiếp trả lời từng câu hỏi mà Spec-Kit đưa ra.
- Nếu muốn chạy trong một lượt: nêu rõ đây là **các quyết định của con người**, yêu cầu ghi chúng vào Clarifications và không hỏi lại những nội dung đã được trả lời.
- Các chủ đề cần quyết định (mỗi chủ đề có một câu trả lời cụ thể): thời gian phản hồi X (bao lâu, cấu hình như thế nào?); mức ưu tiên y tế (bao nhiêu mức, ai xác định?); thứ tự lựa chọn và cách phân xử khi bằng nhau; thế nào là chuyên khoa/bác sĩ "phù hợp"; những sự kiện nào kích hoạt tính năng; bệnh nhân có lịch hẹn bị trùng; kênh thông báo; cách xử lý từ chối/hết hạn; khoảng thời gian tối thiểu cần còn lại trước giờ hẹn; điều gì xảy ra với khung giờ khám khi danh sách chờ trống.

**A.4 Plan (Lập kế hoạch)** — `/speckit-plan <description>` → `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`.

**✍️ Gợi ý viết prompt:**

- Nêu rõ **bộ công nghệ cố định** theo constitution và cấm thêm thư viện phụ thuộc mới khi chạy ứng dụng (runtime dependencies).
- Yêu cầu `research.md` so sánh **≥ 3 phương án kiến trúc** cho Offer Engine bằng một **ma trận đánh giá có trọng số** — tự chọn các tiêu chí (hiệu năng, độ phức tạp, khả năng bảo trì, khả năng mở rộng, độ tin cậy, khả năng rollback…). Các phương án gợi ý: xử lý đồng bộ bên trong các service hiện có / engine chạy trong cùng tiến trình + sweeper / message broker (bộ trung gian truyền thông điệp) + worker (tiến trình xử lý) riêng.
- Nhóm bạn **chọn** một phương án, giải thích lý do loại các phương án còn lại và nêu rõ **khi nào cần thay đổi lựa chọn này**.
- Những ràng buộc thiết kế nên nêu: offer (đề nghị đặt lịch) là một thực thể riêng; engine chạy sau khi commit giao dịch, bên ngoài transaction của thành phần gọi nó; không lưu trạng thái trong bộ nhớ (in-memory state); engine chỉ gọi xuống các repository.
- Liệt kê các tài liệu/sản phẩm cần tạo; **không sửa các endpoint hiện có**.

**A.5 Checklist (Danh sách kiểm tra)** — `/speckit-checklist <description>` → `specs/001-waiting-list/checklists/<name>.md` (được rà soát ở bước 2.1).

**✍️ Gợi ý viết prompt:**

- Nêu rõ đây là checklist về **chất lượng yêu cầu** (đầy đủ, rõ ràng, nhất quán, đo lường được) — không phải kiểm tra mã nguồn.
- Nêu các **khu vực có rủi ro** cần xem xét: quy tắc lựa chọn ứng viên, vòng đời của offer (các trạng thái của đề nghị đặt lịch), xử lý đồng thời, thông báo, quyền sở hữu dữ liệu.

Hoàn thành: `git add -A && git commit -m "spec package (fast track)"`, sau đó quay lại [Bước 0.3](#03-run-the-medbook-baseline). Trong trường hợp này, `bai-nop/day2/` vẫn để trống; các prompt cần bản thiết kế kiến trúc nên chỉ định cho AI đọc `plan.md`/`research.md`.
