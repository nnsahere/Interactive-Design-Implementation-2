// =============================================================
// lib/favorites.ts
// Menyimpan event favorit di localStorage supaya jumlah "Favorit"
// sama di semua halaman (Beranda, Detail, Jadwalku, Ajukan, Admin).
// =============================================================
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getToken, getUser } from "./auth";

// Favorit disimpan per akun. Belum login = tidak ada favorit.
const keyFor = () => `wikiwave:favorites:${getUser()?.id ?? "guest"}`;
const EVENT = "wikiwave:favorites-change"; // sinyal agar semua komponen ikut update
export const DEFAULT_FAVORITES: number[] = [];

function read(): number[] {
  try {
    if (!getToken()) return [];
    const raw = localStorage.getItem(keyFor());
    if (!raw) return [];
    const parsed = JSON.parse(raw) as number[];
    // Hapus seed favorit lama, tetapi pertahankan pilihan favorit yang dibuat pengguna.
    if (JSON.stringify(parsed) === JSON.stringify([2, 3, 4, 5])) {
      localStorage.setItem(keyFor(), "[]");
      return [];
    }
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function write(ids: number[]) {
  try {
    localStorage.setItem(keyFor(), JSON.stringify(ids));
  } catch {
    /* penyimpanan penuh / diblokir: abaikan */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Hook favorit: daftar id, cek, toggle, dan reset ke contoh. */
export function useFavorites() {
  const navigate = useNavigate();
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
    // Menyimpan event wajib login; kalau belum, diarahkan ke halaman masuk.
    toggle: (id: number) => {
      if (!getToken()) return navigate("/login");
      write(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
    },
    reset: () => write([]),
  };
}
