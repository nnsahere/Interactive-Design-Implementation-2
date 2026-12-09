// =============================================================
// data/events.ts
// Sumber data event untuk SEMUA halaman (Beranda, Detail, Jadwalku).
// Hanya event DISETUJUI dari API database.
// =============================================================
import { useEffect, useState } from "react";
import { publicEvent, publicEvents, type PublicEventDto } from "../lib/api";

/** Bentuk satu event yang dipakai di seluruh aplikasi. */
export type EventItem = {
  id: number; // id unik (event dari database = 1000 + id pengajuan)
  category: string;
  posterTitle: string; // judul pendek di poster
  title: string;
  date: string; // contoh: "Sab, 28 Nov 2026"
  time: string; // contoh: "09.00–12.00"
  day: string; // contoh: "28 Nov" (dipakai Jadwalku). Kosong = tanggal belum pasti
  start: number; // jam mulai (angka) untuk cek bentrok
  end: number; // jam selesai
  place: string;
  fee: string;
  organizer: string;
  color: string; // warna poster
  featured?: boolean; // paket Featured / Unggulan
  posterDataUrl?: string | null;
  taken: number;
  public: boolean; // true = terbuka umum, false = dalam kampus
  cpName: string; // nama contact person
  cpRole: string; // jabatan contact person
  cpPhone: string; // nomor WhatsApp contact person
  description: string;
  requirements: string[];
  agenda: [string, string][]; // [jam, kegiatan]
  email: string; // kontak penyelenggara
  link: string; // tautan resmi acara (website / IG / form)
  audience?: string;
  eventMode?: string;
  real?: boolean; // true = event sungguhan, bukan contoh
};

// Nilai bawaan supaya setiap event selalu punya isi lengkap.
const base = {
  taken: 0,
  public: true,
  cpName: "Panitia",
  cpRole: "Contact Person",
  cpPhone: "",
  description: "Detail acara akan diperbarui oleh penyelenggara.",
  requirements: ["Mahasiswa aktif atau masyarakat umum."],
  agenda: [] as [string, string][],
  email: "event@pnj.ac.id",
  link: "",
};

// Warna poster otomatis untuk event dari database, berdasarkan kategori.
const COLORS: Record<string, string> = {
  Seminar: "#2447d6", Workshop: "#6d28d9", Lomba: "#be185d", Bazar: "#d9480f", "Kuliah Umum": "#0e1b3d",
};

/** Ubah event dari database (pengajuan yang disetujui) ke bentuk EventItem. */
export function fromSubmission(s: PublicEventDto): EventItem {
  const day = s.date.match(/(\d{1,2}\s+[A-Za-z]{3})/)?.[1] ?? ""; // "Sab, 19 Des 2026" -> "19 Des"
  const hours = [...s.time.matchAll(/(\d{1,2})[.:]\d{2}/g)].map((m) => Number(m[1])); // "13.00 – 16.00" -> [13,16]
  return {
    ...base,
    id: 1000 + s.id,
    category: s.category,
    posterTitle: s.title.split(":")[0].slice(0, 28),
    title: s.title,
    date: s.date,
    time: s.time.replace(/\s/g, ""),
    day,
    start: hours[0] ?? 0,
    end: hours[1] ?? (hours[0] ?? 0) + 2,
    place: s.place,
    fee: s.fee,
    organizer: s.organizerName,
    color: COLORS[s.category] ?? "#2447d6",
    featured: s.plan === "Featured",
    posterDataUrl: s.posterDataUrl ?? null,
    description: s.description || base.description,
    email: s.organizerEmail ?? "",
    link: /^https?:\/\//i.test(s.registrationUrl ?? "") ? s.registrationUrl! : "",
    requirements: (s.requirements ?? "").split(/\r?\n/).map(x => x.trim()).filter(Boolean),
    audience: s.audience ?? "",
    eventMode: s.eventMode ?? "",
    public: !/dalam kampus|internal|khusus.*kampus/i.test(s.audience ?? ""),
    cpName: s.organizerName,
    cpRole: "Penyelenggara",
    cpPhone: s.organizerPhone ?? "",
    real: true,
  };
}

/** Event publik hanya berasal dari database. */
export function useAllEvents() {
  const [events, setEvents] = useState<EventItem[]>([]);
  useEffect(() => {
    let alive = true;
    let sequence = 0;
    const refresh = () => {
      const current = ++sequence;
      publicEvents().then(rows => {
        if (alive && current === sequence) setEvents(rows.map(fromSubmission));
      }).catch(error => console.error("Gagal memuat event", error));
    };
    refresh();
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 15000);
    return () => { alive = false; window.removeEventListener("focus", refresh); window.clearInterval(timer); };
  }, []);
  return events;
}

export async function findEvent(id: number): Promise<EventItem | null> {
  if (id <= 1000) return null;
  try { return fromSubmission(await publicEvent(id - 1000)); }
  catch { return null; }
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "Sab, 28 Nov 2026" -> objek Date. null kalau tanggal belum pasti. */
export function parseEventDate(date: string): Date | null {
  const m = date.match(/(\d{1,2})\s+([A-Za-z]{3})\w*\s+(\d{4})/);
  if (!m) return null;
  const month = MONTHS.findIndex((x) => x.toLowerCase() === m[2].toLowerCase());
  return month < 0 ? null : new Date(Number(m[3]), month, Number(m[1]));
}
