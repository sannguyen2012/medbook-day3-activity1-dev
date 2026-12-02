# API Specification — TASK-02: Patient Waiting List APIs

> **Base URL:** `/api`  
> **Authentication:** Demo header `X-Demo-User-Id: <userId>` (qua `demoAuth` middleware)  
> **Authorization:** `role = 'patient'` (qua `requireRole("patient")` middleware; `staff` hoặc thiếu header bị từ chối bằng `403` / `401`)  
> **Backward Compatibility:** Toàn bộ **16 REST endpoints hiện hữu** được giữ nguyên 100% contract, payload và mã lỗi (`Nguyên tắc I`).

---

## 1. `POST /api/waiting-list` — Đăng ký danh sách chờ (`US-01`)

- **Role:** `patient`
- **Headers:**
  - `Content-Type: application/json`
  - `X-Demo-User-Id: <patient_user_id>`

### Request Body
```json
{
  "doctorId": 1,
  "preferredDate": "2026-12-10",
  "replaceAppointmentId": 5
}
```
| Trường | Kiểu | Bắt buộc | Mô tả |
|---|---|---|---|
| `doctorId` | `integer (> 0)` | Có | ID bác sĩ muốn đăng ký chờ (`BR#1`). |
| `preferredDate` | `string (YYYY-MM-DD)` | Có | Ngày khám mong muốn, phải là ngày lịch hợp lệ và không nhỏ hơn ngày hiện tại. |
| `replaceAppointmentId` | `integer (> 0) \| null` | Không | ID lịch hẹn đang hoạt động (`booked`/`confirmed`) của chính bệnh nhân sẽ được thay thế nguyên tử khi nhận offer (`Q9`). |

### Responses

#### `201 Created` — Đăng ký chờ thành công (`AC-01.1`)
> **Lưu ý bảo mật (`Q10`):** Trường `priority` bị ẩn hoàn toàn khỏi response.
```json
{
  "data": {
    "id": 1,
    "patientId": 1,
    "doctorId": 1,
    "doctorName": "BS. Nguyễn Minh Anh",
    "doctorTitle": "ThS.BS",
    "room": "P201",
    "specializationId": 1,
    "specialization": "Nội tổng quát",
    "preferredDate": "2026-12-10",
    "status": "waiting",
    "declineCount": 0,
    "replaceAppointmentId": 5,
    "createdAt": "2026-12-02 19:00"
  }
}
```

#### `200 OK` — Bác sĩ vẫn còn khung giờ trống (`AC-01.2`)
```json
{
  "redirect": true,
  "message": "Bác sĩ hiện còn khung giờ trống trong ngày này",
  "availableSlots": [
    {
      "id": 12,
      "doctorId": 1,
      "doctorName": "BS. Nguyễn Minh Anh",
      "title": "ThS.BS",
      "room": "P201",
      "specializationId": 1,
      "specialization": "Nội tổng quát",
      "date": "2026-12-10",
      "startTime": "09:00",
      "endTime": "09:30",
      "status": "available"
    }
  ]
}
```

#### Error Codes
| HTTP Status | Điều kiện | Ví dụ Response |
|---|---|---|
| `400 Bad Request` | Thiếu `doctorId`/`preferredDate`, ID không nguyên dương, sai định dạng ngày hoặc ngày trong quá khứ (`AC-01.4`). | `{ "error": "preferredDate phải đúng định dạng YYYY-MM-DD" }` |
| `401 Unauthorized` | Thiếu hoặc sai `X-Demo-User-Id`. | `{ "error": "Thiếu tài khoản demo" }` |
| `403 Forbidden` | Vai trò không phải `patient`, hoặc `replaceAppointmentId` thuộc bệnh nhân khác (`BR#9`). | `{ "error": "Không đủ quyền" }` |
| `404 Not Found` | `doctorId` hoặc `replaceAppointmentId` không tồn tại. | `{ "error": "Không tìm thấy bác sĩ" }` |
| `409 Conflict` | Đã có đăng ký chờ hoạt động (`waiting`/`offered`) cho cùng bác sĩ & ngày (`AC-01.3`), hoặc `replaceAppointmentId` đã bị hủy. | `{ "error": "Bạn đã đăng ký danh sách chờ cho bác sĩ và ngày khám này" }` |

---

## 2. `GET /api/my-waiting-list` — Xem danh sách chờ cá nhân (`US-04`)

- **Role:** `patient`
- **Headers:** `X-Demo-User-Id: <patient_user_id>`

### Response `200 OK`
```json
{
  "data": [
    {
      "id": 1,
      "patientId": 1,
      "doctorId": 1,
      "doctorName": "BS. Nguyễn Minh Anh",
      "doctorTitle": "ThS.BS",
      "room": "P201",
      "specializationId": 1,
      "specialization": "Nội tổng quát",
      "preferredDate": "2026-12-10",
      "status": "waiting",
      "declineCount": 0,
      "replaceAppointmentId": null,
      "createdAt": "2026-12-02 19:00"
    }
  ]
}
```
- **Error Codes:** `401 Unauthorized`, `403 Forbidden` (nếu gọi bằng vai trò `staff`).

---

## 3. `DELETE /api/my-waiting-list/:id` — Hủy yêu cầu danh sách chờ (`US-05`)

- **Role:** `patient`
- **Headers:** `X-Demo-User-Id: <patient_user_id>`
- **Path Parameter:** `id` (`integer > 0`) — Mã bản ghi `waiting_list_entries`.

### Response `200 OK`
```json
{
  "data": {
    "id": 1,
    "patientId": 1,
    "doctorId": 1,
    "doctorName": "BS. Nguyễn Minh Anh",
    "doctorTitle": "ThS.BS",
    "room": "P201",
    "specializationId": 1,
    "specialization": "Nội tổng quát",
    "preferredDate": "2026-12-10",
    "status": "cancelled",
    "declineCount": 0,
    "replaceAppointmentId": null,
    "createdAt": "2026-12-02 19:00"
  }
}
```

### Error Codes
| HTTP Status | Điều kiện | Ví dụ Response |
|---|---|---|
| `400 Bad Request` | `:id` không phải số nguyên dương. | `{ "error": "Mã đăng ký chờ không hợp lệ" }` |
| `401 Unauthorized` | Thiếu hoặc sai `X-Demo-User-Id`. | `{ "error": "Thiếu tài khoản demo" }` |
| `403 Forbidden` | Vai trò không phải `patient`, hoặc bản ghi thuộc bệnh nhân khác (`BR#9`). | `{ "error": "Không đủ quyền" }` |
| `404 Not Found` | Không tìm thấy bản ghi chờ theo `:id`. | `{ "error": "Không tìm thấy đăng ký danh sách chờ" }` |
| `409 Conflict` | Bản ghi không ở trạng thái `'waiting'` (đã `cancelled`, `fulfilled`, `paused`, hoặc đang `offered`). | `{ "error": "Chỉ có thể hủy đăng ký đang ở trạng thái chờ" }` |
