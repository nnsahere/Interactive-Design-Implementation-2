// =============================================================
// App.tsx — Daftar semua rute halaman + penjaga akses (RequireRole) berdasarkan peran user.
// =============================================================
import { useEffect, useState, type ReactElement } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { clearSession, getToken, updateUser, type Role } from "./lib/auth";
import { fetchMe } from "./lib/api";
import Home from "./pages/Home";
import EventDetail from "./pages/EventDetail";
import Jadwalku from "./pages/Jadwalku";
import Ajukan from "./pages/Ajukan";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Account from "./pages/Account";
import Admin from "./pages/Admin";

/**
 * Halaman hanya tampil kalau server mengonfirmasi peran user.
 * (Data tetap dilindungi di server, ini hanya supaya halaman tidak terbuka sia-sia.)
 */
function RequireRole({ roles, children, fallback = "/login" }: { roles: Role[]; children: ReactElement; fallback?: string }) {
  const [state, setState] = useState<"loading" | "allowed" | "denied">(
    getToken() ? "loading" : "denied",
  );
  const rolesKey = roles.join(",");

  useEffect(() => {
    if (!getToken()) {
      setState("denied");
      return;
    }
    let cancelled = false;
    fetchMe()
      .then((user) => {
        if (cancelled) return;
        updateUser(user);
        setState(rolesKey.split(",").includes(user.role) ? "allowed" : "denied");
      })
      .catch(() => {
        if (cancelled) return;
        clearSession();
        setState("denied");
      });
    return () => {
      cancelled = true;
    };
  }, [rolesKey]);

  if (state === "loading") {
    return <div style={{ padding: 40, fontFamily: "sans-serif" }}>Memeriksa akses…</div>;
  }
  // Sudah login tapi perannya tidak cocok (mis. Mahasiswa buka /ajukan) -> ke beranda, bukan ke login
  if (state === "denied" && getToken()) return <Navigate to="/" replace />;
  return state === "allowed" ? children : <Navigate to={fallback} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/event/:id" element={<EventDetail />} />
      <Route path="/jadwalku" element={<Jadwalku />} />
      <Route
        path="/ajukan"
        element={
          <RequireRole roles={["Penyelenggara", "Admin"]}>
            <Ajukan />
          </RequireRole>
        }
      />
      <Route path="/akun" element={<Account />} />
      <Route path="/daftar" element={<Register />} />
      <Route path="/login" element={<Login />} />
      <Route
        path="/admin"
        element={
          <RequireRole roles={["Admin"]} fallback="/">
            <Admin />
          </RequireRole>
        }
      />
      {/* alamat yang tidak dikenal kembali ke beranda */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
