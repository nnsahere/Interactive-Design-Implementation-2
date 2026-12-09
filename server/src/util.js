// =============================================================
// util.js — Fungsi bantu server: bungkus async, format respons ok/fail, rapikan teks, ubah baris DB ke JSON.
// =============================================================
// Pembungkus agar error di fungsi async diteruskan ke penangan error Express.
export const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export function ok(res, data, message = "OK", code = 200) {
  return res.status(code).json({ status: true, message, data });
}

export function fail(res, code, message) {
  return res.status(code).json({ status: false, message });
}

/** Ambil teks, rapikan spasi, batasi panjang. Selain teks jadi string kosong. */
export function str(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/** Ubah baris database jadi bentuk yang dipakai frontend. */
export function toSubmissionDto(row) {
  return {
    id: row.id,
    reference: row.reference,
    title: row.title,
    category: row.category,
    fee: row.fee,
    date: row.event_date,
    time: row.event_time,
    place: row.place,
    description: row.description,
    posterDataUrl: row.poster_data ?? null,
    requirements: row.requirements ?? "",
    registrationUrl: row.registration_url ?? "",
    organizerEmail: row.organizer_email ?? "",
    audience: row.audience ?? "",
    eventMode: row.event_mode ?? "",

    organizerName: row.organizer_name,
    organizerPhone: row.organizer_phone,
    plan: row.plan,
    status: row.status,
    rejectReason: row.reject_reason,
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at,
  };
}
