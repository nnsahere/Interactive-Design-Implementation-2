// =============================================================
// AccountLink.tsx — komponen kecil yang dipakai di semua navbar.
// - PengajuanLink : "Pengajuan" (Penyelenggara) / "Panel Admin" (Admin),
//                   diletakkan tepat di samping "Favorit".
// - AccountLink   : tombol "Akun" (sudah login) / "Masuk" (belum).
// =============================================================
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { getRole, getToken } from "../lib/auth";

const linkStyle: CSSProperties = { fontWeight: 600, textDecoration: "none", whiteSpace: "nowrap" };

export function PengajuanLink({ className, style }: { className?: string; style?: CSSProperties }) {
  // Mahasiswa tidak bisa mengajukan, Admin memakai halaman Admin, jadi disembunyikan.
  const role = getRole();
  if (!getToken() || (role !== "Penyelenggara" && role !== "Admin")) return null;
  // Admin melihat "Panel Admin" supaya perannya jelas saat pindah halaman
  return (
    <Link to={role === "Admin" ? "/admin" : "/ajukan?view=saya"} className={className} style={{ ...linkStyle, ...style }}>
      {role === "Admin" ? "Panel Admin" : "Pengajuan"}
    </Link>
  );
}

export default function AccountLink() {
  const loggedIn = Boolean(getToken());
  return (
    <Link
      to={loggedIn ? "/akun" : "/login"}
      style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: 44, padding: "0 18px", marginLeft: 8, border: "1px solid rgba(255,255,255,.35)", borderRadius: 12, color: "#fff", fontSize: 15, fontWeight: 700, textDecoration: "none", whiteSpace: "nowrap" }}
    >
      {loggedIn ? "Akun" : "Masuk"}
    </Link>
  );
}
