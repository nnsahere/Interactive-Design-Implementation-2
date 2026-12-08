// =============================================================
// auth.js — Middleware: cek token JWT (requireAuth) dan cek peran (requireRole).
// =============================================================
import jwt from "jsonwebtoken";
import { pool } from "../db.js";
import { fail } from "../util.js";

/**
 * Wajib login. Peran selalu dibaca ulang dari database, jadi mengubah isi token
 * atau localStorage di browser tidak bisa menaikkan hak akses.
 */
export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) return fail(res, 401, "Silakan login terlebih dahulu.");

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return fail(res, 401, "Sesi tidak valid atau sudah berakhir. Silakan login lagi.");
    }

    const [rows] = await pool.execute(
      "SELECT id, name, email, role FROM users WHERE id = ? LIMIT 1",
      [Number(payload.sub)],
    );
    if (!rows[0]) return fail(res, 401, "Akun tidak ditemukan.");

    req.user = rows[0];
    next();
  } catch (error) {
    next(error);
  }
}

/** Hanya peran tertentu yang boleh lewat. Pakai setelah requireAuth. */
export const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return fail(res, 403, "Kamu tidak punya akses ke halaman ini.");
    }
    next();
  };
