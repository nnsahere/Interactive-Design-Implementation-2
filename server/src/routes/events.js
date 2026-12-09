// =============================================================
// routes/events.js — event PUBLIK (tanpa login).
// Hanya pengajuan berstatus "Disetujui" yang dikirim, jadi begitu
// admin menekan Setujui, event otomatis tayang di Beranda.
// =============================================================
import { Router } from "express";
import { pool } from "../db.js";
import { fail, ok, wrap } from "../util.js";

export const eventsRouter = Router();

// Hanya kolom yang aman ditampilkan ke publik (tanpa email/pembayaran).
const toPublic = (row) => ({
  id: row.id,
  title: row.title,
  category: row.category,
  fee: row.fee,
  date: row.event_date,
  time: row.event_time,
  place: row.place,
  description: row.description,
  posterDataUrl: row.poster_data ?? null,
  organizerName: row.organizer_name,
  organizerPhone: row.organizer_phone, // nomor contact person (memang untuk dihubungi publik)
  plan: row.plan,
  requirements: row.requirements ?? "",
  registrationUrl: row.registration_url ?? "",
  organizerEmail: row.organizer_email ?? "",
  audience: row.audience ?? "",
  eventMode: row.event_mode ?? "",
});

// GET /api/events -> semua event yang sudah disetujui (Featured di atas)
eventsRouter.get(
  "/",
  wrap(async (req, res) => {
    const [rows] = await pool.query(
      "SELECT * FROM submissions WHERE status = 'Disetujui' ORDER BY plan = 'Featured' DESC, id DESC",
    );
    res.set("Cache-Control", "no-store");
    return ok(res, rows.map(toPublic));
  }),
);

// GET /api/events/:id -> satu event yang sudah disetujui
eventsRouter.get(
  "/:id",
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return fail(res, 400, "ID event tidak valid.");
    const [rows] = await pool.execute(
      "SELECT * FROM submissions WHERE id = ? AND status = 'Disetujui' LIMIT 1",
      [id],
    );
    if (!rows[0]) return fail(res, 404, "Event tidak ditemukan.");
    res.set("Cache-Control", "no-store");
    return ok(res, toPublic(rows[0]));
  }),
);
