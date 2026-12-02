const test = require("node:test");
const assert = require("node:assert/strict");
const { createWaitingListService } = require("../src/services/waitingListService");

function buildMockDeps(overrides = {}) {
  const calls = {
    createArgs: null,
    cancelArgs: null,
  };

  const defaultDoctor = {
    id: 10,
    name: "BS. Nguyễn Văn A",
    title: "Bác sĩ chuyên khoa II",
    room: "P201",
    specializationId: 2,
  };

  const defaultEntry = {
    id: 101,
    patientId: 1,
    doctorId: 10,
    doctorName: "BS. Nguyễn Văn A",
    doctorTitle: "Bác sĩ chuyên khoa II",
    room: "P201",
    specializationId: 2,
    specialization: "Tim mạch",
    preferredDate: "2026-12-10",
    priority: "high", // cố ý đặt 'high' để kiểm chứng toPatientDto luôn ẩn priority
    status: "waiting",
    declineCount: 0,
    replaceAppointmentId: null,
    createdAt: "2026-12-02 10:00",
  };

  const deps = {
    nowProvider: () => new Date("2026-12-02T12:00:00.000Z"),
    doctorRepository: {
      async findById(id) {
        return id === 10 ? defaultDoctor : null;
      },
    },
    slotRepository: {
      async listAvailableByDoctor() {
        return [];
      },
    },
    appointmentRepository: {
      async findById() {
        return null;
      },
    },
    waitingListRepository: {
      async findActiveDuplicate() {
        return null;
      },
      async create(payload) {
        calls.createArgs = payload;
        return {
          ...defaultEntry,
          ...payload,
          priority: "normal",
          status: "waiting",
          declineCount: 0,
        };
      },
      async listByPatient(patientId) {
        return [{ ...defaultEntry, patientId }];
      },
      async findById(id) {
        return id === 101 ? { ...defaultEntry } : null;
      },
      async cancelWaitingById(id, patientId) {
        calls.cancelArgs = { id, patientId };
        return { id };
      },
      async findDetailedById(id) {
        return { ...defaultEntry, id, status: "cancelled" };
      },
    },
    ...overrides,
  };

  return { deps, calls, defaultEntry };
}

test("AC-01.1 / Q10: đăng ký chờ thành công khi hết slot trống và ẩn trường priority khỏi DTO bệnh nhân", async () => {
  const { deps, calls } = buildMockDeps();
  const service = createWaitingListService(deps);

  const result = await service.registerWaitingList({
    patientId: 1,
    doctorId: 10,
    preferredDate: "2026-12-10",
  });

  assert.equal(result.created, true);
  assert.equal(result.redirect, false);
  assert.equal(calls.createArgs.specializationId, 2);
  assert.equal(result.entry.status, "waiting");
  assert.equal(result.entry.declineCount, 0);
  assert.equal("priority" in result.entry, false);
});

test("AC-01.2 / BR#7: trả về redirect và danh sách slot trống khi bác sĩ còn slot available", async () => {
  let createCalled = false;
  const availableSlots = [
    { id: 50, doctorId: 10, date: "2026-12-10", startTime: "09:00", endTime: "09:30", status: "available" },
  ];
  const { deps } = buildMockDeps({
    slotRepository: {
      async listAvailableByDoctor() {
        return availableSlots;
      },
    },
    waitingListRepository: {
      async findActiveDuplicate() {
        return null;
      },
      async create() {
        createCalled = true;
        return null;
      },
    },
  });
  const service = createWaitingListService(deps);

  const result = await service.registerWaitingList({
    patientId: 1,
    doctorId: 10,
    preferredDate: "2026-12-10",
  });

  assert.equal(result.created, false);
  assert.equal(result.redirect, true);
  assert.deepEqual(result.availableSlots, availableSlots);
  assert.equal(createCalled, false);
});

test("AC-01.3: từ chối đăng ký trùng đang hoạt động với HTTP 409", async () => {
  const { deps } = buildMockDeps({
    waitingListRepository: {
      async findActiveDuplicate() {
        return { id: 99, status: "waiting" };
      },
    },
  });
  const service = createWaitingListService(deps);

  await assert.rejects(
    () =>
      service.registerWaitingList({
        patientId: 1,
        doctorId: 10,
        preferredDate: "2026-12-10",
      }),
    (err) => err.statusCode === 409 && /đã đăng ký danh sách chờ/.test(err.message),
  );
});

test("AC-01.3 / Nguyên tắc V: xử lý race condition vi phạm unique index PostgreSQL (23505) thành HTTP 409", async () => {
  const { deps } = buildMockDeps({
    waitingListRepository: {
      async findActiveDuplicate() {
        return null;
      },
      async create() {
        const pgError = new Error("duplicate key value violates unique constraint");
        pgError.code = "23505";
        throw pgError;
      },
    },
  });
  const service = createWaitingListService(deps);

  await assert.rejects(
    () =>
      service.registerWaitingList({
        patientId: 1,
        doctorId: 10,
        preferredDate: "2026-12-10",
      }),
    (err) => err.statusCode === 409 && !/unique constraint/i.test(err.message),
  );
});

test("AC-01.4: từ chối ngày trong quá khứ hoặc ngày không hợp lệ với HTTP 400", async () => {
  const { deps } = buildMockDeps();
  const service = createWaitingListService(deps);

  await assert.rejects(
    () =>
      service.registerWaitingList({
        patientId: 1,
        doctorId: 10,
        preferredDate: "2026-12-01",
      }),
    (err) => err.statusCode === 400,
  );

  await assert.rejects(
    () =>
      service.registerWaitingList({
        patientId: 1,
        doctorId: 10,
        preferredDate: "2026-02-31",
      }),
    (err) => err.statusCode === 400,
  );
});

test("AC-01.4: từ chối doctorId không tồn tại với HTTP 404", async () => {
  const { deps } = buildMockDeps();
  const service = createWaitingListService(deps);

  await assert.rejects(
    () =>
      service.registerWaitingList({
        patientId: 1,
        doctorId: 999,
        preferredDate: "2026-12-10",
      }),
    (err) => err.statusCode === 404,
  );
});

test("AC-01.4 / BR#9 / Q9: kiểm tra replaceAppointmentId (hợp lệ -> lưu, sai chủ -> 403, đã hủy -> 409)", async () => {
  const { deps: okDeps, calls } = buildMockDeps({
    appointmentRepository: {
      async findById(id) {
        return { id, patientId: 1, slotId: 5, status: "booked" };
      },
    },
  });
  const okService = createWaitingListService(okDeps);
  const res = await okService.registerWaitingList({
    patientId: 1,
    doctorId: 10,
    preferredDate: "2026-12-10",
    replaceAppointmentId: 77,
  });
  assert.equal(res.created, true);
  assert.equal(calls.createArgs.replaceAppointmentId, 77);

  const { deps: wrongOwnerDeps } = buildMockDeps({
    appointmentRepository: {
      async findById(id) {
        return { id, patientId: 2, slotId: 5, status: "booked" };
      },
    },
  });
  const wrongOwnerService = createWaitingListService(wrongOwnerDeps);
  await assert.rejects(
    () =>
      wrongOwnerService.registerWaitingList({
        patientId: 1,
        doctorId: 10,
        preferredDate: "2026-12-10",
        replaceAppointmentId: 77,
      }),
    (err) => err.statusCode === 403,
  );

  const { deps: cancelledDeps } = buildMockDeps({
    appointmentRepository: {
      async findById(id) {
        return { id, patientId: 1, slotId: 5, status: "cancelled" };
      },
    },
  });
  const cancelledService = createWaitingListService(cancelledDeps);
  await assert.rejects(
    () =>
      cancelledService.registerWaitingList({
        patientId: 1,
        doctorId: 10,
        preferredDate: "2026-12-10",
        replaceAppointmentId: 77,
      }),
    (err) => err.statusCode === 409,
  );
});

test("US-04 / Q10: listMyWaitingList trả về danh sách của bệnh nhân và không lộ priority", async () => {
  const { deps } = buildMockDeps();
  const service = createWaitingListService(deps);

  const list = await service.listMyWaitingList(1);
  assert.equal(list.length, 1);
  assert.equal(list[0].patientId, 1);
  assert.equal("priority" in list[0], false);
});

test("US-05 / BR#9: bệnh nhân hủy thành công bản ghi waiting của chính mình", async () => {
  const { deps, calls } = buildMockDeps();
  const service = createWaitingListService(deps);

  const cancelled = await service.cancelMyWaitingList({ entryId: 101, patientId: 1 });
  assert.deepEqual(calls.cancelArgs, { id: 101, patientId: 1 });
  assert.equal(cancelled.status, "cancelled");
  assert.equal("priority" in cancelled, false);
});

test("US-05 / BR#9: chặn bệnh nhân hủy bản ghi chờ của người khác với HTTP 403", async () => {
  const { deps } = buildMockDeps();
  const service = createWaitingListService(deps);

  await assert.rejects(
    () => service.cancelMyWaitingList({ entryId: 101, patientId: 2 }),
    (err) => err.statusCode === 403,
  );
});

test("US-05 / Nguyên tắc V: trả HTTP 409 khi bản ghi không ở trạng thái waiting hoặc bị race condition khi hủy", async () => {
  const { deps: offeredDeps, defaultEntry } = buildMockDeps({
    waitingListRepository: {
      async findById() {
        return { ...defaultEntry, status: "offered" };
      },
    },
  });
  const offeredService = createWaitingListService(offeredDeps);
  await assert.rejects(
    () => offeredService.cancelMyWaitingList({ entryId: 101, patientId: 1 }),
    (err) => err.statusCode === 409,
  );

  const { deps: raceDeps } = buildMockDeps();
  raceDeps.waitingListRepository.cancelWaitingById = async () => null;
  const raceService = createWaitingListService(raceDeps);
  await assert.rejects(
    () => raceService.cancelMyWaitingList({ entryId: 101, patientId: 1 }),
    (err) => err.statusCode === 409,
  );
});

test("Review Fix (REV-01/02): từ chối ID không nguyên dương (vd: '10abc', -1) với HTTP 400 và bản ghi không tồn tại với HTTP 404", async () => {
  const { deps } = buildMockDeps();
  const service = createWaitingListService(deps);

  await assert.rejects(
    () =>
      service.registerWaitingList({
        patientId: 1,
        doctorId: "10abc",
        preferredDate: "2026-12-10",
      }),
    (err) => err.statusCode === 400,
  );

  await assert.rejects(
    () =>
      service.registerWaitingList({
        patientId: 1,
        doctorId: 10,
        preferredDate: "2026-12-10",
        replaceAppointmentId: -5,
      }),
    (err) => err.statusCode === 400,
  );

  await assert.rejects(
    () =>
      service.registerWaitingList({
        patientId: 1,
        doctorId: 10,
        preferredDate: "2026-12-10",
        replaceAppointmentId: 9999,
      }),
    (err) => err.statusCode === 404,
  );

  await assert.rejects(
    () => service.cancelMyWaitingList({ entryId: "101xyz", patientId: 1 }),
    (err) => err.statusCode === 400,
  );

  await assert.rejects(
    () => service.cancelMyWaitingList({ entryId: 9999, patientId: 1 }),
    (err) => err.statusCode === 404,
  );
});
