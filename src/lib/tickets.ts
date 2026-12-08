// =============================================================
// lib/tickets.ts
// Tiket QR peserta. Disimpan di localStorage browser (prototipe).
// Kode tiket: CE-<tglbln>-<singkatan>-<4 angka>, contoh CE-2811-AI-0037
// =============================================================
import type { EventItem } from "../data/events";

export type Ticket = { eventId: number; code: string; name: string; email: string; createdAt: string };

const KEY = "wikiwave:tickets";

function readAll(): Record<string, Ticket> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

function writeAll(data: Record<string, Ticket>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* abaikan */
  }
}

/** Tiket milik browser ini untuk event tertentu (atau null). */
export function getTicket(eventId: number): Ticket | null {
  return readAll()[eventId] ?? null;
}

/** Buat tiket baru saat peserta menekan "Konfirmasi pendaftaran". */
export function createTicket(event: EventItem, name: string, email: string): Ticket {
  const MONTH: Record<string, string> = { Jan: "01", Feb: "02", Mar: "03", Apr: "04", Mei: "05", Jun: "06", Jul: "07", Agu: "08", Sep: "09", Okt: "10", Nov: "11", Des: "12" };
  const [d = "00", m = ""] = event.day.split(" ");
  const ddmm = d.padStart(2, "0") + (MONTH[m] ?? "00");
  const short = (event.posterTitle.split(" ").pop() ?? "EV").replace(/[^A-Za-z0-9]/g, "").slice(0, 3).toUpperCase();
  const seat = String(event.taken + 1).padStart(4, "0"); // nomor kursi = peserta ke-n
  const ticket: Ticket = { eventId: event.id, code: `CE-${ddmm}-${short}-${seat}`, name, email, createdAt: new Date().toISOString() };
  writeAll({ ...readAll(), [event.id]: ticket });
  return ticket;
}

/** Batalkan pendaftaran: tiket dihapus, kuota kembali. */
export function cancelTicket(eventId: number) {
  const all = readAll();
  delete all[eventId];
  writeAll(all);
}
