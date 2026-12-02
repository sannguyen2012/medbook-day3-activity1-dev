# MedBook · Session 3 · Activity 1 — AI-Assisted Software Development

Repo thực hành **Workshop Activity 1** của *Session 3: AI-Driven Development & Quality Engineering* (khóa *AI-Driven Software Development Life-Cycle*). Tách từ [`medbook-speckit-hocvien`](https://github.com/NgDucLoc/medbook-speckit-hocvien), chỉ giữ phần hướng dẫn thuộc Activity 1.

**Mục tiêu:** dùng AI (Spec-Kit + Claude Code) để hiện thực hoá giải pháp thiết kế tính năng **danh sách chờ (waiting list)** vào MedBook, qua 6 bước **Plan & Task Decomposition → Build Context → Implement → Test → AI-Assisted Code Review → Quality Gate**, rồi bàn giao **Development Package** cho QA.

👉 **Hướng dẫn từng bước: [HUONG-DAN-ACTIVITY-1.md](HUONG-DAN-ACTIVITY-1.md)** — mỗi bước có gợi ý viết prompt; học viên tự viết prompt. English version: [GUIDE-ACTIVITY-1.md](GUIDE-ACTIVITY-1.md).

## Vị trí trong chuỗi

```
Session 2                     Activity 1 (repo này)              Activity 2
Specification Package  ──►   AI-Assisted Development     ──►   AI-Assisted QA
spec.md, plan.md, …          Development Package               QA Package
                             bai-nop/day3/activity1-dev/       repo medbook-day3-activity2-qa
```

## Bắt đầu nhanh

```bash
git clone <url-repo-nay> medbook-day3-activity1-dev
cd medbook-day3-activity1-dev

# 1. Chép Specification Package của Session 2 vào repo (hướng dẫn §0.2).
#    Chưa có → làm Phụ lục A của hướng dẫn.

# 2. Chạy baseline MedBook (cần Docker hoặc PostgreSQL)
docker compose up db -d
export DATABASE_URL="postgres://medbook:medbook@localhost:55432/medbook"
npm ci && npm run db:migrate && npm run db:seed
npm test && npm run lint          # 14 test pass, lint sạch

# 3. Làm tiếp theo HUONG-DAN-ACTIVITY-1.md từ Bước 0.4
```

## Đầu vào và đầu ra

| | Nội dung | Vị trí |
| --- | --- | --- |
| **Đầu vào** | AI-Ready Specification Package · Architecture Blueprint · Existing Source Code · Data Model & APIs · Business Rules & Constraints | `specs/001-waiting-list/`, `.specify/memory/constitution.md`, `bai-nop/day2/`, `src/`, `context/boi-canh-chung/` |
| **Đầu ra** | Development Package: `task-plan.md` · `dev-context.md` · `coding-log.md` · `unit-test-report.md` · `review-report.md` · `api-specification.md` · `dev-handoff.md` · `quality-gate.md` + source code & test | `bai-nop/day3/activity1-dev/`, `src/`, `public/`, `tests/` |

Tên file đầu ra khớp đúng danh sách đầu vào của Activity 2 — giữ nguyên tên để nhóm QA dùng được ngay.

## Cấu trúc repo

```
.
├── HUONG-DAN-ACTIVITY-1.md      Hướng dẫn Activity 1
├── GUIDE-ACTIVITY-1.md          Hướng dẫn Activity 1 (tiếng Anh)
├── MEDBOOK.md                   Tài liệu hệ thống MedBook: chạy app, tài khoản demo, API, kiến trúc
├── context/                     Yêu cầu tính năng mới + bối cảnh hệ thống hiện có (chỉ đọc)
├── bai-nop/
│   ├── day2/                    Đầu vào từ Session 2
│   └── day3/activity1-dev/      Nơi nộp Development Package
├── doc/                         Tài liệu kỹ thuật MedBook (ADR, data model, backend flows, CI/CD)
├── src/ public/ tests/          Mã nguồn MedBook (chưa có waiting list)
└── server.js, package.json, docker-compose.yml, …
```

MedBook nằm ngay ở gốc repo (repo gốc để trong thư mục con `medbook/`) vì script của Spec-Kit lấy gốc git làm gốc dự án khi tạo `specs/`.

## Ghi chú cho giảng viên — đối chiếu với `HUONG-DAN-DAY-DU.md` gốc

Bản trong repo này **không có prompt soạn sẵn**: mỗi chỗ trước đây là khối prompt nay là mục **✍️ Gợi ý viết prompt** (gạch đầu dòng), cùng khung viết prompt chung ở mục 1.4 của hướng dẫn. Bản đầy đủ prompt mẫu (đáp án) được giữ riêng, không nằm trong repo học viên.

| Hướng dẫn gốc | Repo này |
| --- | --- |
| Bước 0 — Cài đặt | Bước 0 (thêm 0.2: nhận Specification Package; 0.4: tạo nhánh `feature/waitlist`) |
| Bước 1, 3, 4, 5, 8, 10 (Phần A — Day 2) | Phụ lục A — chạy nhanh khi chưa có Specification Package |
| Bước 2, 6, 7, 9, 11, 12 (Phần A — review tài liệu Day 2) | Không đưa vào (thuộc Session 2) |
| Bước 13, 14, 15 | Bước 1.1–1.3 (Plan & Task Decomposition) |
| — | **Mới** 1.4 — `task-plan.md` (Coding Plan + Selected Task) |
| Bước 16, 17 | Bước 2.1–2.2 (Build Context) |
| — | **Mới** 2.3 — `dev-context.md` |
| Bước 18, 19, 20, 21 | Bước 3.1–3.4 (Implement) |
| — | **Mới** 3.5 — `coding-log.md` |
| Bước 22 | Bước 4.1 (Test) — đầu ra đổi thành `unit-test-report.md` |
| Bước 23 | Bước 5.1 (Code Review) — đầu ra đổi thành `review-report.md`; **mới** 5.2 xử lý issue đã Accept |
| Bước 24 | Bước 6.1 (Converge) |
| Bước 25 | Bước 6.2 — tách thành `api-specification.md` + `dev-handoff.md` |
| — | **Mới** 6.3 — `quality-gate.md` (Development Quality Gate) |
| Bước 26–33 (Phần C — Day 4, tùy chọn) | Không đưa vào (thuộc Session 4) |

Thay đổi cấu trúc so với repo gốc: `medbook/*` → gốc repo; `medbook/README.md` → `MEDBOOK.md`; `bai-nop/day3/` → `bai-nop/day3/activity1-dev/`; bỏ `bai-nop/day4/`. Mã nguồn, `context/`, `doc/` giữ nguyên.

> ⚠️ MedBook là bản demo phục vụ giảng dạy, không phải sản phẩm production (mật khẩu chữ thường, xác thực bằng header giả lập — xem [ADR-002](doc/adr/002-demo-auth.md)).
