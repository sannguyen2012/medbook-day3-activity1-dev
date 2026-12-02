const defaultWaitingListRepository = require("../repositories/waitingListRepository");
const defaultDoctorRepository = require("../repositories/doctorRepository");
const defaultSlotRepository = require("../repositories/slotRepository");
const defaultAppointmentRepository = require("../repositories/appointmentRepository");
const { required } = require("../utils/validate");
const { httpError } = require("../errors");

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const POSITIVE_INT_PATTERN = /^[1-9]\d*$/;

function parsePositiveInt(value) {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === "string" && POSITIVE_INT_PATTERN.test(value.trim())) {
    const parsed = Number(value.trim());
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

function isValidCalendarDate(dateString) {
  if (typeof dateString !== "string" || !ISO_DATE_PATTERN.test(dateString)) {
    return false;
  }
  const [year, month, day] = dateString.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function formatUtcDate(date) {
  return date.toISOString().slice(0, 10);
}

// Q10 / R-SEC-01: Ẩn tuyệt đối trường priority khỏi mọi dữ liệu trả về cho bệnh nhân.
function toPatientDto(entry) {
  if (!entry) return null;
  return {
    id: entry.id,
    patientId: entry.patientId,
    doctorId: entry.doctorId,
    doctorName: entry.doctorName,
    doctorTitle: entry.doctorTitle,
    room: entry.room,
    specializationId: entry.specializationId,
    specialization: entry.specialization,
    preferredDate: entry.preferredDate,
    status: entry.status,
    declineCount: entry.declineCount,
    replaceAppointmentId: entry.replaceAppointmentId ?? null,
    createdAt: entry.createdAt,
  };
}

function createWaitingListService(deps = {}) {
  const waitingListRepository = deps.waitingListRepository || defaultWaitingListRepository;
  const doctorRepository = deps.doctorRepository || defaultDoctorRepository;
  const slotRepository = deps.slotRepository || defaultSlotRepository;
  const appointmentRepository = deps.appointmentRepository || defaultAppointmentRepository;
  const nowProvider = deps.nowProvider || (() => new Date());

  async function registerWaitingList({ patientId, doctorId, preferredDate, replaceAppointmentId }) {
    if (!patientId) {
      throw httpError(403, "Không đủ quyền");
    }

    const normalizedDoctorId = parsePositiveInt(required(doctorId, "doctorId"));
    if (!normalizedDoctorId) {
      throw httpError(400, "doctorId không hợp lệ");
    }

    const normalizedDate = String(required(preferredDate, "preferredDate")).trim();
    if (!isValidCalendarDate(normalizedDate)) {
      throw httpError(400, "preferredDate phải đúng định dạng YYYY-MM-DD");
    }

    const today = formatUtcDate(nowProvider());
    if (normalizedDate < today) {
      throw httpError(400, "Không thể đăng ký danh sách chờ cho ngày trong quá khứ");
    }

    let normalizedReplaceAppointmentId = null;
    if (replaceAppointmentId !== undefined && replaceAppointmentId !== null && replaceAppointmentId !== "") {
      normalizedReplaceAppointmentId = parsePositiveInt(replaceAppointmentId);
      if (!normalizedReplaceAppointmentId) {
        throw httpError(400, "replaceAppointmentId không hợp lệ");
      }
    }

    const doctor = await doctorRepository.findById(normalizedDoctorId);
    if (!doctor) {
      throw httpError(404, "Không tìm thấy bác sĩ");
    }

    if (normalizedReplaceAppointmentId !== null) {
      const appointment = await appointmentRepository.findById(normalizedReplaceAppointmentId);
      if (!appointment) {
        throw httpError(404, "Không tìm thấy lịch hẹn cần thay thế");
      }
      if (appointment.patientId !== patientId) {
        throw httpError(403, "Không đủ quyền");
      }
      if (!["booked", "confirmed"].includes(appointment.status)) {
        throw httpError(409, "Lịch hẹn cần thay thế không còn hoạt động");
      }
    }

    // AC-01.2: Nếu bác sĩ vẫn còn slot trống trong ngày này -> không tạo waiting list, trả danh sách slot để đặt trực tiếp.
    const availableSlots = await slotRepository.listAvailableByDoctor(normalizedDoctorId, normalizedDate);
    if (availableSlots.length > 0) {
      return {
        created: false,
        redirect: true,
        message: "Bác sĩ hiện còn khung giờ trống trong ngày này",
        availableSlots,
      };
    }

    // AC-01.3: Chặn đăng ký trùng đang hoạt động (waiting/offered) cho cùng bệnh nhân + bác sĩ + ngày.
    const duplicate = await waitingListRepository.findActiveDuplicate({
      patientId,
      doctorId: normalizedDoctorId,
      preferredDate: normalizedDate,
    });
    if (duplicate) {
      throw httpError(409, "Bạn đã đăng ký danh sách chờ cho bác sĩ và ngày khám này");
    }

    try {
      const created = await waitingListRepository.create({
        patientId,
        doctorId: normalizedDoctorId,
        specializationId: doctor.specializationId,
        preferredDate: normalizedDate,
        replaceAppointmentId: normalizedReplaceAppointmentId,
      });
      return {
        created: true,
        redirect: false,
        entry: toPatientDto(created),
      };
    } catch (error) {
      if (error && error.code === "23505") {
        throw httpError(409, "Bạn đã đăng ký danh sách chờ cho bác sĩ và ngày khám này");
      }
      console.error("[waitingListService.registerWaitingList]", error);
      throw httpError(500, "Không thể tạo đăng ký danh sách chờ");
    }
  }

  async function listMyWaitingList(patientId) {
    if (!patientId) {
      throw httpError(403, "Không đủ quyền");
    }
    const entries = await waitingListRepository.listByPatient(patientId);
    return entries.map(toPatientDto);
  }

  async function cancelMyWaitingList({ entryId, patientId }) {
    if (!patientId) {
      throw httpError(403, "Không đủ quyền");
    }
    const normalizedId = parsePositiveInt(entryId);
    if (!normalizedId) {
      throw httpError(400, "Mã đăng ký chờ không hợp lệ");
    }

    const existing = await waitingListRepository.findById(normalizedId);
    if (!existing) {
      throw httpError(404, "Không tìm thấy đăng ký danh sách chờ");
    }

    // BR#9 / R-SEC-01: Kiểm tra quyền sở hữu bắt buộc ở tầng Service.
    if (existing.patientId !== patientId) {
      throw httpError(403, "Không đủ quyền");
    }

    if (existing.status !== "waiting") {
      throw httpError(409, "Chỉ có thể hủy đăng ký đang ở trạng thái chờ");
    }

    // Nguyên tắc V: Cập nhật có điều kiện (atomic conditional update) tránh race condition.
    const cancelled = await waitingListRepository.cancelWaitingById(normalizedId, patientId);
    if (!cancelled) {
      throw httpError(409, "Chỉ có thể hủy đăng ký đang ở trạng thái chờ");
    }

    const updated = await waitingListRepository.findDetailedById(normalizedId);
    return toPatientDto(updated);
  }

  return {
    registerWaitingList,
    listMyWaitingList,
    cancelMyWaitingList,
  };
}

const defaultService = createWaitingListService();

module.exports = {
  ...defaultService,
  createWaitingListService,
  toPatientDto,
  isValidCalendarDate,
};
