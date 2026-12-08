// =============================================================
// lib/favorites.ts
// Menyimpan event favorit di localStorage supaya jumlah "Favorit"
// sama di semua halaman (Beranda, Detail, Jadwalku, Ajukan, Admin).
// =============================================================
import { useEffect, useState } from "react";

const KEY = "wikiwave:favorites";
const EVENT = "wikiwave:favorites-change"; // sinyal agar semua komponen ikut update
export const DEFAULT_FAVORITES = [2, 3, 4, 5];

function read(): number[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as number[]) : DEFAULT_FAVORITES;
  } catch {
    return DEFAULT_FAVORITES;
  }
}

function write(ids: number[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* penyimpanan penuh / diblokir: abaikan */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Hook favorit: daftar id, cek, toggle, dan reset ke contoh. */
export function useFavorites() {
  const [ids, setIds] = useState<number[]>(read);

  useEffect(() => {
    const sync = () => setIds(read());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync); // sinkron antar-tab
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return {
    ids,
    has: (id: number) => ids.includes(id),
    toggle: (id: number) => write(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]),
    reset: () => write(DEFAULT_FAVORITES),
  };
}
