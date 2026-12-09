// =============================================================
// submissions.js — Rute Penyelenggara: simpan pengajuan setelah bayar, lihat pengajuan sendiri.
// =============================================================
import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { fail, ok, str, toSubmissionDto, wrap } from "../util.js";

export const submissionsRouter = Router();

submissionsRouter.use(requireAuth, requireRole("Penyelenggara", "Admin"));

async function findByPayment(paymentReference) {
  const [rows] = await pool.execute(
    "SELECT * FROM submissions WHERE payment_reference = ? LIMIT 1",
    [paymentReference],
  );
  return rows[0] ?? null;
}

// POST /api/submissions  -> simpan pengajuan setelah pembayaran
submissionsRouter.post(
  "/",
  wrap(async (req, res) => {
    const body = req.body ?? {};
    if (body.registrationUrl && !/^https?:\/\/[^\s]+$/i.test(body.registrationUrl)) return fail(res, 422, "Tautan harus menggunakan http atau https.");
    const data = {
      requirements: str(body.requirements, 2000) || null,
      registrationUrl: str(body.registrationUrl, 2000) || null,
      organizerEmail: str(body.organizerEmail, 2000) || null,
      audience: str(body.audience, 2000) || null,
      eventMode: str(body.eventMode, 2000) || null,
      title: str(body.title, 200),
      category: str(body.category, 50),
      fee: str(body.fee, 30) || "Gratis",
      date: str(body.date, 60),
      time: str(body.time, 40),
      place: str(body.place, 200),
      description: str(body.description, 2000) || null,
      posterDataUrl: typeof body.posterDataUrl === "string" && body.posterDataUrl.startsWith("data:image/") ? body.posterDataUrl : null,
      organizerName: str(body.organizerName, 120),
      organizerPhone: str(body.organizerPhone, 30) || null,
      plan: body.plan === "Featured" ? "Featured" : "Standar",
      paymentReference: str(body.paymentReference, 60) || null,
    };

    if (body.posterDataUrl != null && (
      typeof body.posterDataUrl !== "string" ||
      !/^data:image\/(png|jpeg|webp);base64,/.test(body.posterDataUrl) ||
      body.posterDataUrl.length > 7 * 1024 * 1024
    )) return fail(res, 422, "Poster harus PNG, JPG, atau WEBP dengan ukuran maksimal 5 MB.");

    const missing = ["title", "category", "date", "time", "place", "organizerName"].filter(
      (field) => !data[field],
    );
    if (missing.length) {
      return fail(res, 422, `Data belum lengkap: ${missing.join(", ")}.`);
    }

    // Idempotent: referensi pembayaran yang sama tidak membuat pengajuan ganda.
    if (data.paymentReference) {
      const existing = await findByPayment(data.paymentReference);
      if (existing) {
        if (existing.user_id !== req.user.id) {
          return fail(res, 409, "Referensi pembayaran ini sudah dipakai.");
        }
        return ok(res, toSubmissionDto(existing), "Pengajuan sudah tersimpan.");
      }
    }

    let insertId;
    try {
      const [result] = await pool.execute(
        `INSERT INTO submissions
          (user_id, title, category, fee, event_date, event_time, place, description,
           organizer_name, organizer_phone, plan, payment_reference, status, poster_data, requirements, registration_url, organizer_email, audience, event_mode)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          req.user.id,
          data.title,
          data.category,
          data.fee,
          data.date,
          data.time,
          data.place,
          data.description,
          data.organizerName,
          data.organizerPhone,
          data.plan,
          data.paymentReference,
          // Event Admin langsung tayang, Organizer menunggu verifikasi.
          req.user.role === "Admin" ? "Disetujui" : "Menunggu",
          // Poster opsional.
          data.posterDataUrl,
          data.requirements,
          data.registrationUrl,
          data.organizerEmail,
          data.audience,
          data.eventMode,

        ],
      );
      insertId = result.insertId;
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY" && data.paymentReference) {
        const existing = await findByPayment(data.paymentReference);
        if (existing && existing.user_id === req.user.id) {
          return ok(res, toSubmissionDto(existing), "Pengajuan sudah tersimpan.");
        }
        return fail(res, 409, "Referensi pembayaran ini sudah dipakai.");
      }
      throw error;
    }

    const yymm = new Date().toISOString().slice(2, 4) + new Date().toISOString().slice(5, 7);
    const reference = `PGJ-${yymm}-${String(insertId).padStart(4, "0")}`;
    await pool.execute("UPDATE submissions SET reference = ? WHERE id = ?", [reference, insertId]);

    const [rows] = await pool.execute("SELECT * FROM submissions WHERE id = ?", [insertId]);
    return ok(res, toSubmissionDto(rows[0]), "Pengajuan tersimpan.", 201);
  }),
);

// GET /api/submissions/mine  -> hanya milik user yang login
submissionsRouter.get(
  "/mine",
  wrap(async (req, res) => {
    const [rows] = await pool.execute(
      "SELECT * FROM submissions WHERE user_id = ? ORDER BY id DESC",
      [req.user.id],
    );
    return ok(res, rows.map(toSubmissionDto));
  }),
);

// Ambil id dari URL dan pastikan pengajuan itu MILIK user yang login.
async function findOwn(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    fail(res, 400, "ID pengajuan tidak valid.");
    return null;
  }
  // Admin boleh mengakses semua event; Penyelenggara hanya miliknya sendiri
  const [rows] = req.user.role === "Admin"
    ? await pool.execute("SELECT * FROM submissions WHERE id = ?", [id])
    : await pool.execute("SELECT * FROM submissions WHERE id = ? AND user_id = ?", [id, req.user.id]);
  if (!rows[0]) {
    fail(res, 404, "Pengajuan tidak ditemukan.");
    return null;
  }
  return rows[0];
}

// PATCH /api/submissions/:id  -> penyelenggara mengedit event miliknya.
// Setelah diedit, status kembali "Menunggu" supaya admin memeriksa ulang.
submissionsRouter.patch(
  "/:id",
  wrap(async (req, res) => {
    const row = await findOwn(req, res);
    if (!row) return;
    const body = req.body ?? {};
    if (body.posterDataUrl != null && (
      typeof body.posterDataUrl !== "string" ||
      !/^data:image\/(png|jpeg|webp);base64,/.test(body.posterDataUrl) ||
      body.posterDataUrl.length > 7 * 1024 * 1024
    )) return fail(res, 422, "Poster harus PNG, JPG, atau WEBP dengan ukuran maksimal 5 MB.");

    if (body.registrationUrl && !/^https?:\/\/[^\s]+$/i.test(body.registrationUrl)) return fail(res, 422, "Tautan harus menggunakan http atau https.");
    const data = {
      organizerName: str(body.organizerName, 120) || row.organizer_name,
      organizerPhone: typeof body.organizerPhone === "string" ? str(body.organizerPhone, 30) || null : row.organizer_phone,
      requirements: typeof body.requirements === "string" ? str(body.requirements, 2000) || null : row.requirements,
      registrationUrl: typeof body.registrationUrl === "string" ? str(body.registrationUrl, 2000) || null : row.registration_url,
      organizerEmail: typeof body.organizerEmail === "string" ? str(body.organizerEmail, 2000) || null : row.organizer_email,
      audience: typeof body.audience === "string" ? str(body.audience, 2000) || null : row.audience,
      eventMode: typeof body.eventMode === "string" ? str(body.eventMode, 2000) || null : row.event_mode,
      title: str(body.title, 200) || row.title,
      category: str(body.category, 50) || row.category,
      fee: str(body.fee, 30) || row.fee,
      date: str(body.date, 60) || row.event_date,
      time: str(body.time, 40) || row.event_time,
      place: str(body.place, 200) || row.place,
      description: typeof body.description === "string" ? str(body.description, 2000) || null : row.description,
      posterDataUrl: body.posterDataUrl === null ? null :
        typeof body.posterDataUrl === "string" && body.posterDataUrl.startsWith("data:image/") ? body.posterDataUrl : row.poster_data,
    };
    await pool.execute(
      `UPDATE submissions
       SET organizer_name = ?, organizer_phone = ?, title = ?, category = ?, fee = ?, event_date = ?, event_time = ?, place = ?, description = ?, poster_data = ?, requirements = ?, registration_url = ?, organizer_email = ?, audience = ?, event_mode = ?,
           status = ?, reject_reason = ?, reviewed_at = ?, reviewed_by = ?
       WHERE id = ?`,
      [data.organizerName, data.organizerPhone, data.title, data.category, data.fee, data.date, data.time, data.place, data.description, data.posterDataUrl, data.requirements, data.registrationUrl, data.organizerEmail, data.audience, data.eventMode,
        // Admin: status tetap. Penyelenggara: kembali "Menunggu" untuk diperiksa ulang.
        ...(req.user.role === "Admin"
          ? [row.status, row.reject_reason, row.reviewed_at, row.reviewed_by]
          : ["Menunggu", null, null, null]),
        row.id],
    );
    const [rows] = await pool.execute("SELECT * FROM submissions WHERE id = ?", [row.id]);
    return ok(res, toSubmissionDto(rows[0]), "Perubahan disimpan, menunggu verifikasi ulang admin.");
  }),
);

// POST /api/submissions/:id/pay  -> bayar promosi SETELAH admin menyetujui.
// Hanya status "Menunggu Pembayaran" yang boleh dibayar; lunas -> "Disetujui" (event tayang).
submissionsRouter.post(
  "/:id/pay",
  wrap(async (req, res) => {
    const row = await findOwn(req, res);
    if (!row) return;
    if (row.status !== "Menunggu Pembayaran") {
      return fail(res, 409, "Pengajuan belum disetujui admin, atau sudah dibayar.");
    }
    const paymentReference = str(req.body?.paymentReference, 60);
    if (!paymentReference) return fail(res, 422, "Referensi pembayaran wajib diisi.");
    try {
      await pool.execute(
        "UPDATE submissions SET status = 'Disetujui', payment_reference = ? WHERE id = ?",
        [paymentReference, row.id],
      );
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") return fail(res, 409, "Referensi pembayaran ini sudah dipakai.");
      throw error;
    }
    const [rows] = await pool.execute("SELECT * FROM submissions WHERE id = ?", [row.id]);
    return ok(res, toSubmissionDto(rows[0]), "Pembayaran tercatat. Event tayang.");
  }),
);

// DELETE /api/submissions/:id  -> penyelenggara menghapus event miliknya
submissionsRouter.delete(
  "/:id",
  wrap(async (req, res) => {
    const row = await findOwn(req, res);
    if (!row) return;
    await pool.execute("DELETE FROM submissions WHERE id = ?", [row.id]);
    return ok(res, { id: row.id }, "Event dihapus.");
  }),
);
