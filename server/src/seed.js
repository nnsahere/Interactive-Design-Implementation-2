// =============================================================
// seed.js — Membuat akun admin/penyelenggara/mahasiswa contoh dan data pengajuan awal (aman dijalankan berulang).
// =============================================================
import "dotenv/config";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { pool } from "./db.js";

const randomPassword = () => crypto.randomBytes(9).toString("base64url");

const created = [];

async function ensureUser({ name, email, role, password }) {
  const [rows] = await pool.execute("SELECT id FROM users WHERE email = ? LIMIT 1", [email]);
  if (rows[0]) {
    console.log(`- ${email} sudah ada, dilewati`);
    return rows[0].id;
  }
  const plain = password || randomPassword();
  const hash = await bcrypt.hash(plain, 10);
  const [result] = await pool.execute(
    "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
    [name, email, hash, role],
  );
  created.push({ role, email, password: plain });
  return result.insertId;
}

const adminId = await ensureUser({
  name: "Admin Wikiwave",
  email: (process.env.ADMIN_EMAIL || "admin@wikiwave.test").toLowerCase(),
  role: "Admin",
  password: process.env.ADMIN_PASSWORD,
});
const organizerId = await ensureUser({
  name: "Komunitas Kreatif Depok",
  email: "penyelenggara@wikiwave.test",
  role: "Penyelenggara",
});
await ensureUser({
  name: "Mahasiswa Contoh",
  email: "mahasiswa@wikiwave.test",
  role: "Mahasiswa",
});

// Contoh pengajuan supaya dashboard admin tidak kosong (hanya jika tabel masih kosong).
const [[{ total }]] = await pool.query("SELECT COUNT(*) AS total FROM submissions");
if (total === 0) {
  const samples = [
    ["Workshop Fotografi Smartphone", "Workshop", "Rp 25.000", "Sab, 19 Des 2026", "13.00 – 16.00", "PUT Lantai 3 PNJ, Depok", "Komunitas Kreatif Depok", "Standar", "Menunggu", null],
    ["Lomba Poster Digital Nasional", "Lomba", "Gratis", "Sab, 5 Des 2026", "11.00 – 14.00", "Daring (Zoom)", "Komunitas Desain Jakarta", "Featured", "Menunggu", null],
    ["Seminar AI: Masa Depan Kerja Kreatif", "Seminar", "Gratis", "Sab, 28 Nov 2026", "09.00 – 12.00", "Auditorium PNJ, Depok", "Politeknik Negeri Jakarta", "Featured", "Disetujui", null],
    ["Bazar Kampus ANEXPO", "Bazar", "Gratis", "Sab, 12 Des 2026", "10.00 – 16.00", "Parkiran Kampus", "HMAN Politeknik Negeri Jakarta", "Standar", "Ditolak", "Duplikat"],
    ["Kuliah Umum: Etika Konten Digital", "Kuliah Umum", "Gratis", "Rab, 25 Nov 2026", "13.00 – 15.00", "PUT Lantai 4", "Prodi TMD", "Standar", "Menunggu", null],
  ];
  const yymm = new Date().toISOString().slice(2, 4) + new Date().toISOString().slice(5, 7);
  for (const [title, category, fee, date, time, place, organizer, plan, status, reason] of samples) {
    const reviewed = status !== "Menunggu";
    const [result] = await pool.execute(
      `INSERT INTO submissions
        (user_id, title, category, fee, event_date, event_time, place, description,
         organizer_name, plan, status, reject_reason, reviewed_at, reviewed_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${reviewed ? "NOW()" : "NULL"}, ?)`,
      [organizerId, title, category, fee, date, time, place, "Contoh data awal.", organizer, plan, status, reason, reviewed ? adminId : null],
    );
    await pool.execute("UPDATE submissions SET reference = ? WHERE id = ?", [
      `PGJ-${yymm}-${String(result.insertId).padStart(4, "0")}`,
      result.insertId,
    ]);
  }
  console.log(`- ${samples.length} contoh pengajuan dibuat`);
}

if (created.length) {
  console.log("\nAkun baru (catat sekarang, password tidak ditampilkan lagi):");
  for (const item of created) {
    console.log(`  ${item.role.padEnd(14)} ${item.email}   ${item.password}`);
  }
}

await pool.end();
