// =============================================================
// data/events.ts
// Sumber data event untuk SEMUA halaman (Beranda, Detail, Jadwalku).
// - `staticEvents` : event contoh yang ditulis di kode.
// - `useAllEvents` : gabungan event contoh + event yang sudah
//                    DISETUJUI admin (diambil dari database lewat API).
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
  eventMode?: string;
  audience?: string;
  agenda: [string, string][]; // [jam, kegiatan]
  email: string; // kontak penyelenggara
  link: string; // tautan resmi acara (website / IG / form)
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

export const staticEvents: EventItem[] = [
  {
    ...base,
    id: 1, category: "Seminar", posterTitle: "Seminar AI",
    title: "Seminar AI: Masa Depan Kerja Kreatif",
    date: "Sab, 28 Nov 2026", time: "09.00–12.00", day: "28 Nov", start: 9, end: 12,
    place: "Auditorium PNJ, Depok", fee: "Gratis", organizer: "Politeknik Negeri Jakarta",
    color: "#2447d6", featured: true, public: false,
    cpName: "Rizky Aditya", cpRole: "Ketua Pelaksana", cpPhone: "081234567890",
    description:
      "Seminar ini membahas bagaimana alat AI mengubah cara desainer, animator, dan kreator konten bekerja. Peserta melihat contoh alur kerja nyata, dari riset ide sampai produksi, serta batas etis yang perlu dijaga.",
    requirements: [
      "Mahasiswa aktif atau masyarakat umum.",
      "Membawa laptop jika ingin mengikuti sesi praktik.",
    ],
    agenda: [
      ["08.30", "Registrasi ulang peserta"],
      ["09.00", "Pembukaan oleh Kemahasiswaan PNJ"],
      ["09.20", "Sesi 1: Peta alat AI untuk desainer dan kreator"],
      ["10.30", "Sesi 2: Studi kasus kolaborasi manusia dan AI"],
      ["11.30", "Tanya jawab dan penutupan"],
    ],
    link: "https://www.pnj.ac.id/",
  },
  { ...base, id: 2, category: "Workshop", posterTitle: "UI/UX untuk Pemula", title: "Workshop UI/UX untuk Pemula", date: "Sab, 5 Des 2026", time: "09.00–12.00", day: "5 Des", start: 9, end: 12, place: "Ruang Teleconference", fee: "Rp 25.000", organizer: "HIMATIK PNJ", color: "#6d28d9", public: false },
  { ...base, id: 3, category: "Lomba", posterTitle: "Poster Digital", title: "Lomba Poster Digital Nasional", date: "Sab, 5 Des 2026", time: "11.00–14.00", day: "5 Des", start: 11, end: 14, place: "Daring (Zoom)", fee: "Gratis", organizer: "Komunitas Desain Jakarta", color: "#be185d", featured: true },
  { ...base, id: 4, category: "Seminar", posterTitle: "Startup Sukses", title: "Webinar: Startup Sukses dari Kampus", date: "Rab, 9 Des 2026", time: "19.00–21.00", day: "9 Des", start: 19, end: 21, place: "Daring (Zoom)", fee: "Gratis", organizer: "BEM FT Universitas Indonesia", color: "#0f766e" },
  { ...base, id: 5, category: "Bazar", posterTitle: "Bazar ANEXPO", title: "Bazar Kampus Akhir Tahun", date: "Sab, 12 Des 2026", time: "10.00–16.00", day: "12 Des", start: 10, end: 16, place: "Parkiran Kampus", fee: "Gratis", organizer: "HMAN Politeknik Negeri Jakarta", color: "#d9480f", public: false },
  { ...base, id: 6, category: "Kuliah Umum", posterTitle: "Etika Konten Digital", title: "Kuliah Umum: Etika Konten Digital", date: "Rab, 25 Nov 2026", time: "13.00–15.00", day: "25 Nov", start: 13, end: 15, place: "PUT Lantai 4", fee: "Gratis", organizer: "Prodi TMD", color: "#0e1b3d", public: false },
  { ...base, id: 7, category: "Workshop", posterTitle: "Motion Graphics", title: "Workshop Motion Graphics Dasar", date: "Sab, 21 Nov 2026", time: "10.00–13.00", day: "21 Nov", start: 10, end: 13, place: "Studio Kreatif, Depok", fee: "Rp 50.000", organizer: "Komunitas Kreatif Depok", color: "#2447d6" },
  { ...base, id: 8, category: "Lomba", posterTitle: "Game Jam 48 Jam", title: "Lomba Game Jam 48 Jam", date: "Sab, 12 Des 2026", time: "08.00–20.00", day: "12 Des", start: 8, end: 20, place: "Gedung TGP", fee: "Rp 75.000", organizer: "HMGP Politeknik Negeri Jakarta", color: "#6d28d9", public: false },
  { ...base, id: 9, category: "Seminar", posterTitle: "Karier Industri Kreatif", title: "Seminar Karier Industri Kreatif", date: "Rab, 16 Des 2026", time: "13.00–16.00", day: "16 Des", start: 13, end: 16, place: "Auditorium FEB UI, Depok", fee: "Gratis", organizer: "Komunitas Kreatif Depok", color: "#0f766e" },
  // ---------- EVENT SUNGGUHAN ----------
  // GANTI tanggal, jam, tempat, dan link di bawah dengan data resmi ITechno Cup 2026.
  {
    ...base, id: 10, real: true, category: "Lomba", posterTitle: "ITechno Cup 2026",
    title: "ITechno Cup 2026", date: "Tanggal menyusul", time: "", day: "", start: 0, end: 0,
    place: "Politeknik Negeri Jakarta, Depok", fee: "Gratis", organizer: "HIMATIK PNJ",
    color: "#0e1b3d", featured: true,
    description: "Kompetisi teknologi tahunan yang diselenggarakan HIMATIK, Jurusan Teknik Informatika dan Komputer, Politeknik Negeri Jakarta.",
    link: "https://www.pnj.ac.id/",
  },
];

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
    description: s.description || "",
    requirements: (s.requirements ?? "").split(/\r?\n/).filter(Boolean),
    agenda: [],
    email: s.organizerEmail ?? "",
    link: /^https?:\/\//i.test(s.registrationUrl ?? "") ? s.registrationUrl! : "",
    audience: s.audience ?? "",
    eventMode: s.eventMode ?? "",
    public: s.audience !== "Dalam kampus",
    cpName: s.organizerName,
    cpRole: "Penyelenggara",
    cpPhone: s.organizerPhone ?? "",
    real: true,
  };
}

/** Hook: daftar semua event (contoh + yang disetujui admin). */
export function useAllEvents() {
  const [events, setEvents] = useState<EventItem[]>(staticEvents);
  useEffect(() => {
    let alive = true;
    publicEvents()
      .then((rows) => {
        if (!alive) return;
        const titles = new Set(staticEvents.map((e) => e.title));
        // event database yang judulnya sama dengan contoh tidak ditampilkan dua kali
        const fromDb = rows.map(fromSubmission).filter((e) => !titles.has(e.title));
        setEvents([...fromDb, ...staticEvents]);
      })
      .catch(() => {}); // server mati: tetap tampilkan event contoh
    return () => {
      alive = false;
    };
  }, []);
  return events;
}

/** Ambil satu event berdasarkan id (contoh dulu, kalau tidak ada cari ke database). */
export async function findEvent(id: number): Promise<EventItem | null> {
  const local = staticEvents.find((e) => e.id === id);
  if (local) return local;
  if (id <= 1000) return null;
  try {
    return fromSubmission(await publicEvent(id - 1000));
  } catch {
    return null;
  }
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "Sab, 28 Nov 2026" -> objek Date. null kalau tanggal belum pasti. */
export function parseEventDate(date: string): Date | null {
  const m = date.match(/(\d{1,2})\s+([A-Za-z]{3})\w*\s+(\d{4})/);
  if (!m) return null;
  const month = MONTHS.findIndex((x) => x.toLowerCase() === m[2].toLowerCase());
  return month < 0 ? null : new Date(Number(m[3]), month, Number(m[1]));
}
