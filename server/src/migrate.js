// Membuat tabel (users, submissions) kalau belum ada.
// Dijalankan otomatis sebelum server menyala (lihat "start" di package.json),
// jadi saat deploy tidak perlu menjalankan schema.sql secara manual.
import "dotenv/config";
import { readFile } from "node:fs/promises";
import { pool } from "./db.js";

const sql = await readFile(new URL("../schema.sql", import.meta.url), "utf8");
const statements = sql
  .split(";")
  .map((part) => part.trim())
  .filter((part) => /CREATE TABLE/i.test(part)); // lewati CREATE DATABASE / USE

for (const statement of statements) await pool.query(statement);
// Kolom poster untuk upload gambar event (aman dijalankan berulang).
const [posterColumn] = await pool.query(
  "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'submissions' AND COLUMN_NAME = 'poster_data'",
);
if (!posterColumn.length) {
  await pool.query("ALTER TABLE submissions ADD COLUMN poster_data LONGTEXT NULL");
}
// Tabel lama belum punya status 'Menunggu Pembayaran' -> penyebab error saat admin menyetujui.
await pool.query(
  "ALTER TABLE submissions MODIFY status ENUM('Menunggu','Menunggu Pembayaran','Disetujui','Ditolak') NOT NULL DEFAULT 'Menunggu'",
);
for (const column of ['requirements','registration_url','organizer_email','audience','event_mode']) {
  const [rows] = await pool.execute("SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'submissions' AND COLUMN_NAME = ?", [column]);
  if (!rows.length) await pool.query(`ALTER TABLE submissions ADD COLUMN ${column} TEXT NULL`);
}
console.log(`Migrasi selesai (${statements.length} tabel dicek).`);
await pool.end();
