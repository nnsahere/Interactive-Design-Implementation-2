// =============================================================
// index.js — server utama.
// 1. API     : /api/auth, /api/submissions, /api/admin, /api/events
// 2. Proxy   : /webapi -> payment gateway TLS Agritech
// 3. Website : file hasil "pnpm build" (folder dist) ikut disajikan,
//              jadi cukup SATU server untuk deploy.
// =============================================================
import "dotenv/config";
import path from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import { pool } from "./db.js";
import { authRouter } from "./routes/auth.js";
import { submissionsRouter } from "./routes/submissions.js";
import { adminRouter } from "./routes/admin.js";
import { eventsRouter } from "./routes/events.js";

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 24) {
  console.error("JWT_SECRET belum diisi di file .env (minimal 24 karakter).");
  console.error("Buat dengan: openssl rand -hex 32");
  process.exit(1);
}

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

const allowedOrigins = (process.env.CORS_ORIGIN ?? "http://localhost:8443")
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);

app.use(cors({ origin: allowedOrigins }));

// Proxy payment gateway (saat dev ini dikerjakan Vite, saat deploy dikerjakan server ini).
// Diletakkan sebelum express.json supaya isi request diteruskan apa adanya.
app.use("/webapi", express.raw({ type: "*/*", limit: "1mb" }), async (req, res) => {
  try {
    const upstream = await fetch(`https://tlsagritech.cloud${req.originalUrl}`, {
      method: req.method,
      headers: {
        accept: req.get("accept") ?? "application/json",
        ...(req.get("content-type") && { "content-type": req.get("content-type") }),
        ...(req.get("authorization") && { authorization: req.get("authorization") }),
      },
      body: ["GET", "HEAD"].includes(req.method) || !req.body?.length ? undefined : req.body,
    });
    res.status(upstream.status).type(upstream.headers.get("content-type") ?? "application/json");
    res.send(Buffer.from(await upstream.arrayBuffer()));
  } catch {
    res.status(502).json({ status: false, message: "Payment gateway tidak bisa dihubungi." });
  }
});

app.use(express.json({ limit: "100kb" }));
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  next();
});

app.get("/api/health", (req, res) => res.json({ status: true, message: "OK" }));
app.use("/api/auth", authRouter);
app.use("/api/submissions", submissionsRouter);
app.use("/api/admin", adminRouter);
app.use("/api/events", eventsRouter); // publik: event yang sudah disetujui

// Rute /api lain yang tidak dikenal -> 404 JSON
app.use("/api", (req, res) => res.status(404).json({ status: false, message: "Rute tidak ditemukan." }));

// Sajikan website hasil build (folder ../dist). Semua alamat lain (/event/3, /jadwalku, ...)
// dikirim index.html supaya React Router yang menentukan halamannya.
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../dist");
if (existsSync(dist)) {
  app.use(express.static(dist, { index: false }));
  app.get("*", (req, res) => {
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(path.join(dist, "index.html"));
  });
}

app.use((req, res) => res.status(404).json({ status: false, message: "Rute tidak ditemukan." }));

// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({ status: false, message: "Format JSON tidak valid." });
  }
  console.error(error);
  res.status(500).json({ status: false, message: "Terjadi kesalahan di server." });
});

const port = Number(process.env.PORT ?? 4000);

try {
  await pool.query("SELECT 1");
} catch (error) {
  console.error("Tidak bisa terhubung ke MySQL:", error.message);
  console.error("Periksa DB_HOST / DB_USER / DB_PASSWORD di .env dan pastikan MySQL menyala.");
  process.exit(1);
}

app.listen(port, () => {
  console.log(`Server Wikiwave berjalan di http://localhost:${port}`);
});
