import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { fail, ok, str, wrap } from "../util.js";

export const authRouter = Router();

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SELF_REGISTER_ROLES = ["Mahasiswa", "Penyelenggara"];

// Hash palsu supaya waktu proses sama baik email ada maupun tidak.
const DUMMY_HASH = bcrypt.hashSync("tidak-dipakai", 10);

// Pembatas percobaan login: maksimal 5 kali gagal per 15 menit untuk kombinasi IP + email.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 5;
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
