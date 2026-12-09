// =============================================================
// auth.ts — Menyimpan sesi login (token + data user) di browser dan membacanya kembali.
// =============================================================
// src/lib/auth.ts
// Menyimpan sesi login di browser. Ini hanya untuk tampilan (UX):
// hak akses SEBENARNYA dicek oleh server pada setiap permintaan API.

export type Role = "Mahasiswa" | "Penyelenggara" | "Admin";

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  role: Role;
};

const TOKEN_KEY = "wikiwave_token";
const USER_KEY = "wikiwave_user";

function read(key: string): string | null {
  try {
    return sessionStorage.getItem(key) ?? localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function getToken(): string | null {
  return read(TOKEN_KEY);
}

export function getUser(): SessionUser | null {
  const raw = read(USER_KEY);
  if (!raw) return null;
  try {
    const user = JSON.parse(raw) as SessionUser;
    const valid = user.role === "Mahasiswa" || user.role === "Penyelenggara" || user.role === "Admin";
    return valid ? user : null;
  } catch {
    return null;
  }
}

export function getRole(): Role | null {
  return getUser()?.role ?? null;
}

/** remember = true: tetap login setelah browser ditutup. false: hanya selama tab terbuka. */
export function saveSession(token: string, user: SessionUser, remember: boolean) {
  clearSession();
  try {
    const store = remember ? localStorage : sessionStorage;
    store.setItem(TOKEN_KEY, token);
    store.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    /* abaikan */
  }
}

/** Perbarui data user (misalnya peran) tanpa mengubah token. */
export function updateUser(user: SessionUser) {
  try {
    const store = sessionStorage.getItem(TOKEN_KEY) ? sessionStorage : localStorage;
    store.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    /* abaikan */
  }
}

export function clearSession() {
  try {
    for (const store of [sessionStorage, localStorage]) {
      store.removeItem(TOKEN_KEY);
      store.removeItem(USER_KEY);
    }
  } catch {
    /* abaikan */
  }
}

/** Nama lama, tetap dipakai oleh Admin.tsx. */
export const clearRole = clearSession;

/** Halaman tujuan setelah login, sesuai peran. */
export function homeForRole(role: Role) {
  if (role === "Admin") return "/admin";
  if (role === "Penyelenggara") return "/ajukan";
  return "/";
}

export function canSubmitEvents(): boolean {
  const role = getRole();
  return Boolean(getToken()) && (role === "Admin" || role === "Penyelenggara");
}
