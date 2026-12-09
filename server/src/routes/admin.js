// =============================================================
// admin.js — Rute khusus Admin: daftar pengajuan, setujui (lalu menunggu pembayaran), tolak, hapus.
// =============================================================
import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { fail, ok, str, toSubmissionDto, wrap } from "../util.js";

export const adminRouter = Router();

// Semua rute di sini hanya untuk akun berperan Admin (dicek di server).
adminRouter.use(requireAuth, requireRole("Admin"));

const SELECT_WITH_EMAIL = `
  SELECT s.*, u.email AS account_email
  FROM submissions s
  JOIN users u ON u.id = s.user_id
`;

function parseId(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    fail(res, 400, "ID pengajuan tidak valid.");
    return null;
  }
  return id;
}

// GET /api/admin/submissions
adminRouter.get(
  "/submissions",
  wrap(async (req, res) => {
    const [rows] = await pool.query(
      `${SELECT_WITH_EMAIL}
       ORDER BY FIELD(s.status, 'Menunggu', 'Menunggu Pembayaran', 'Disetujui', 'Ditolak'), s.id DESC`,
    );
    return ok(res, rows.map(toSubmissionDto));
  }),
);

async function review(res, id, status, reason, reviewerId, message) {
  const [result] = await pool.execute(
    `UPDATE submissions
     SET status = ?, reject_reason = ?, reviewed_at = NOW(), reviewed_by = ?
     WHERE id = ? AND status = 'Menunggu'`,
    [status, reason, reviewerId, id],
  );
  if (result.affectedRows === 0) return fail(res, 409, "Pengajuan tidak ditemukan atau sudah diproses.");

  const [rows] = await pool.execute(`${SELECT_WITH_EMAIL} WHERE s.id = ?`, [id]);
  return ok(res, toSubmissionDto(rows[0]), message);
}

// PATCH /api/admin/submissions/:id/approve
// Setuju -> "Menunggu Pembayaran". Event baru tayang setelah penyelenggara membayar.
adminRouter.patch(
  "/submissions/:id/approve",
  wrap(async (req, res) => {
    const id = parseId(req, res);
    if (id === null) return;
    if (!Array.isArray(req.body?.checks) || req.body.checks.length !== 5 || !req.body.checks.every(v => v === true)) return fail(res, 422, "Lengkapi checklist verifikasi.");
    const [result] = await pool.execute(
      `UPDATE submissions SET status = 'Menunggu Pembayaran', reject_reason = NULL,
       reviewed_at = NOW(), reviewed_by = ? WHERE id = ? AND status = 'Menunggu'`,
      [req.user.id, id],
    );
    if (result.affectedRows === 0) {
      const [cur] = await pool.execute("SELECT status FROM submissions WHERE id = ?", [id]);
      if (!cur[0]) return fail(res, 404, "Pengajuan tidak ditemukan.");
      return fail(res, 409, "Pengajuan ini sudah diproses. Persetujuan tidak dapat diulang.");
    }
    const [rows] = await pool.execute(`${SELECT_WITH_EMAIL} WHERE s.id = ?`, [id]);
    return ok(res, toSubmissionDto(rows[0]), "Pengajuan disetujui, menunggu pembayaran.");
  }),
);

// DELETE /api/admin/submissions/:id  -> admin menghapus event/pengajuan apa pun
adminRouter.delete(
  "/submissions/:id",
  wrap(async (req, res) => {
    const id = parseId(req, res);
    if (id === null) return;
    const [result] = await pool.execute("DELETE FROM submissions WHERE id = ?", [id]);
    if (result.affectedRows === 0) return fail(res, 404, "Pengajuan tidak ditemukan.");
    return ok(res, { id }, "Event dihapus.");
  }),
);

// PATCH /api/admin/submissions/:id/reject   body: { reason }
adminRouter.patch(
  "/submissions/:id/reject",
  wrap(async (req, res) => {
    const id = parseId(req, res);
    if (id === null) return;
    const reason = str(req.body?.reason, 255);
    if (!reason) return fail(res, 422, "Alasan penolakan wajib diisi.");
    return review(res, id, "Ditolak", reason, req.user.id, "Pengajuan ditolak.");
  }),
);
