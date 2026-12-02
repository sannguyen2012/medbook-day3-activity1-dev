const { query } = require("../db/pool");

function waitingListSelect(where = "") {
  return `
    select
      w.id,
      w.patient_id as "patientId",
      w.doctor_id as "doctorId",
      d.name as "doctorName",
      d.title as "doctorTitle",
      d.room,
      w.specialization_id as "specializationId",
      sp.name as specialization,
      to_char(w.preferred_date, 'YYYY-MM-DD') as "preferredDate",
      w.priority,
      w.status,
      w.decline_count as "declineCount",
      w.replace_appointment_id as "replaceAppointmentId",
      to_char(w.created_at, 'YYYY-MM-DD HH24:MI') as "createdAt"
    from waiting_list_entries w
    join doctors d on d.id = w.doctor_id
    join specializations sp on sp.id = w.specialization_id
    ${where}
    order by w.created_at desc, w.id desc
  `;
}

async function findById(id) {
  const rows = await query(
    `select
       id,
       patient_id as "patientId",
       doctor_id as "doctorId",
       specialization_id as "specializationId",
       to_char(preferred_date, 'YYYY-MM-DD') as "preferredDate",
       priority,
       status,
       decline_count as "declineCount",
       replace_appointment_id as "replaceAppointmentId"
     from waiting_list_entries
     where id = $1`,
    [id],
  );
  return rows[0] || null;
}

async function findDetailedById(id) {
  const rows = await query(waitingListSelect("where w.id = $1"), [id]);
  return rows[0] || null;
}

async function findActiveDuplicate({ patientId, doctorId, preferredDate }) {
  const rows = await query(
    `select id, status
     from waiting_list_entries
     where patient_id = $1
       and doctor_id = $2
       and preferred_date = $3
       and status in ('waiting', 'offered')
     limit 1`,
    [patientId, doctorId, preferredDate],
  );
  return rows[0] || null;
}

async function create({ patientId, doctorId, specializationId, preferredDate, replaceAppointmentId = null }) {
  const rows = await query(
    `insert into waiting_list_entries (
       patient_id,
       doctor_id,
       specialization_id,
       preferred_date,
       priority,
       status,
       decline_count,
       replace_appointment_id
     )
     values ($1, $2, $3, $4, 'normal', 'waiting', 0, $5)
     returning id`,
    [patientId, doctorId, specializationId, preferredDate, replaceAppointmentId],
  );
  return findDetailedById(rows[0].id);
}

async function listByPatient(patientId) {
  return query(waitingListSelect("where w.patient_id = $1"), [patientId]);
}

async function cancelWaitingById(id, patientId) {
  const rows = await query(
    `update waiting_list_entries
     set status = 'cancelled', updated_at = now()
     where id = $1 and patient_id = $2 and status = 'waiting'
     returning id`,
    [id, patientId],
  );
  return rows[0] || null;
}

module.exports = {
  waitingListSelect,
  findById,
  findDetailedById,
  findActiveDuplicate,
  create,
  listByPatient,
  cancelWaitingById,
};
