// =============================================================
// auth.js — Rute akun: daftar, login, Google, data diri, ubah akun, hapus akun.
// =============================================================
import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { pool } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { fail, ok, str, wrap } from "../util.js";

export const authRouter = Router();

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SELF_REGISTER_ROLES = ["Mahasiswa", "Penyelenggara"];

// Hash palsu supaya waktu proses sama baik email ada maupun tidak.
const DUMMY_HASH = bcrypt.hashSync("tidak-dipakai", 10);

// Pembatas percobaan login: maksimal 8 kali gagal per 15 menit untuk kombinasi IP + email.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 8;
const fails = new Map();

function limitKey(req, email) {
  return `${req.ip}|${email}`;
}
function isBlocked(key) {
  const entry = fails.get(key);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    fails.delete(key);
    return false;
  }
  return entry.count >= MAX_FAILS;
}
function recordFail(key) {
  const entry = fails.get(key);
  if (!entry || Date.now() > entry.resetAt) {
    fails.set(key, { count: 1, resetAt: Date.now() + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function signToken(user) {
  return jwt.sign({ role: user.role }, process.env.JWT_SECRET, {
    subject: String(user.id),
    expiresIn: "12h",
  });
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

// POST /api/auth/login
authRouter.post(
  "/login",
  wrap(async (req, res) => {
    const email = str(req.body?.email, 190).toLowerCase();
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!EMAIL_PATTERN.test(email) || !password) {
      return fail(res, 422, "Email dan kata sandi wajib diisi.");
    }

    const key = limitKey(req, email);
    if (isBlocked(key)) {
      return fail(res, 429, "Terlalu banyak percobaan login. Coba lagi dalam 15 menit.");
    }

    const [rows] = await pool.execute(
      "SELECT id, name, email, role, password_hash FROM users WHERE email = ? LIMIT 1",
      [email],
    );
    const user = rows[0];
    const valid = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
    if (!user || !valid) {
      recordFail(key);
      return fail(res, 401, "Email atau kata sandi salah.");
    }

    fails.delete(key);
    return ok(res, { token: signToken(user), user: publicUser(user) }, "Login berhasil.");
  }),
);

// POST /api/auth/register  (hanya peran Mahasiswa / Penyelenggara, Admin tidak bisa daftar sendiri)
authRouter.post(
  "/register",
  wrap(async (req, res) => {
    const name = str(req.body?.name, 120);
    const email = str(req.body?.email, 190).toLowerCase();
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const role = str(req.body?.role, 20) || "Mahasiswa";

    if (!name) return fail(res, 422, "Nama wajib diisi.");
    if (!EMAIL_PATTERN.test(email)) return fail(res, 422, "Format email tidak valid.");
    if (password.length < 8 || password.length > 72) {
      return fail(res, 422, "Kata sandi 8 sampai 72 karakter.");
    }
    if (!SELF_REGISTER_ROLES.includes(role)) {
      return fail(res, 403, "Peran ini tidak bisa dipilih saat mendaftar.");
    }

    const passwordHash = await bcrypt.hash(password, 10);
    try {
      const [result] = await pool.execute(
        "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
        [name, email, passwordHash, role],
      );
      const user = { id: result.insertId, name, email, role };
      return ok(res, { token: signToken(user), user: publicUser(user) }, "Akun dibuat.", 201);
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") return fail(res, 409, "Email sudah terdaftar.");
      throw error;
    }
  }),
);

// GET /api/auth/me
authRouter.get(
  "/me",
  requireAuth,
  wrap(async (req, res) => ok(res, publicUser(req.user))),
);

// POST /api/auth/google  body: { credential, role }
const google = new OAuth2Client();
authRouter.post(
  "/google",
  wrap(async (req, res) => {
    const audience = process.env.GOOGLE_CLIENT_ID;
    if (!audience) return fail(res, 503, "Login Google belum diatur di server.");
    let info;
    try {
      const ticket = await google.verifyIdToken({ idToken: str(req.body?.credential, 5000), audience });
      info = ticket.getPayload();
    } catch {
      return fail(res, 401, "Verifikasi Google gagal.");
    }
    if (!info?.email_verified) return fail(res, 401, "Email Google belum terverifikasi.");

    const email = info.email.toLowerCase();
    const find = () => pool.execute("SELECT id, name, email, role FROM users WHERE email = ? LIMIT 1", [email]);
    let [[user]] = await find();
    if (!user) {
      const role = SELF_REGISTER_ROLES.includes(req.body?.role) ? req.body.role : "Mahasiswa";
      const hash = await bcrypt.hash(randomUUID(), 10);
      await pool.execute("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)", [str(info.name, 120) || email, email, hash, role]);
      [[user]] = await find();
    }
    if (user.role === "Admin") return fail(res, 403, "Akun ini harus masuk dengan kata sandi.");
    return ok(res, { token: signToken(user), user: publicUser(user) }, "Login berhasil.");
  }),
);

// PATCH /api/auth/me  -> ubah nama, peran (bukan Admin), kata sandi
authRouter.patch(
  "/me",
  requireAuth,
  wrap(async (req, res) => {
    const name = str(req.body?.name, 120);
    if (!name) return fail(res, 422, "Nama wajib diisi.");
    const { role } = req.user; // peran tidak bisa diubah
    const next = typeof req.body?.newPassword === "string" ? req.body.newPassword : "";
    if (next) {
      if (next.length < 8 || next.length > 72) return fail(res, 422, "Kata sandi 8 sampai 72 karakter.");
      const [[row]] = await pool.execute("SELECT password_hash FROM users WHERE id = ?", [req.user.id]);
      const valid = await bcrypt.compare(String(req.body?.currentPassword ?? ""), row.password_hash);
      if (!valid) return fail(res, 422, "Kata sandi lama salah.");
      await pool.execute("UPDATE users SET password_hash = ? WHERE id = ?", [await bcrypt.hash(next, 10), req.user.id]);
    }
    await pool.execute("UPDATE users SET name = ?, role = ? WHERE id = ?", [name, role, req.user.id]);
    return ok(res, publicUser({ ...req.user, name, role }), "Akun diperbarui.");
  }),
);

// DELETE /api/auth/me  -> hapus akun sendiri (pengajuannya ikut terhapus)
authRouter.delete(
  "/me",
  requireAuth,
  wrap(async (req, res) => {
    if (req.user.role === "Admin") return fail(res, 403, "Akun admin tidak bisa dihapus dari sini.");
    await pool.execute("DELETE FROM users WHERE id = ?", [req.user.id]);
    return ok(res, null, "Akun dihapus.");
  }),
);
