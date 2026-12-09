// =============================================================
// Account.tsx — Pengaturan akun: ubah nama/password, keluar, hapus akun.
// =============================================================
import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { deleteAccount, updateAccount } from "../lib/api";
import { clearSession, getToken, getUser, updateUser } from "../lib/auth";
import "../styles/login.css";

export default function Account() {
  const navigate = useNavigate();
  const [user, setUser] = useState(getUser());
  const [message, setMessage] = useState("");

  if (!getToken() || !user) return <Navigate to="/login" replace />;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const f = new FormData(form);
    try {
      const next = await updateAccount({
        name: String(f.get("name")),
        currentPassword: String(f.get("currentPassword")),
        newPassword: String(f.get("newPassword")),
      });
      updateUser(next);
      setUser(next);
      form.currentPassword.value = form.newPassword.value = "";
      setMessage("Perubahan tersimpan.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal menyimpan.");
    }
  }

  async function remove() {
    if (!window.confirm("Hapus akun? Semua pengajuanmu ikut terhapus permanen.")) return;
    try {
      await deleteAccount();
      clearSession();
      navigate("/daftar");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal menghapus akun.");
    }
  }

  return (
    <main className="login-page">
      <section className="form-panel" style={{ flex: 1, gridColumn: "1 / -1" }}>
        <form className="login-form" onSubmit={save}>
          <div className="form-heading">
            <h2>Pengaturan akun</h2>
            <p>{user.email}</p>
            <p>Peran: <strong>{user.role === "Mahasiswa" ? "Umum" : user.role}</strong></p>
          </div>
          <label className="field"><span>Nama</span><input name="name" defaultValue={user.name} required maxLength={120} /></label>
          <label className="field"><span>Kata sandi lama (isi jika ingin ganti)</span><input name="currentPassword" type="password" autoComplete="current-password" /></label>
          <label className="field"><span>Kata sandi baru</span><input name="newPassword" type="password" minLength={8} maxLength={72} autoComplete="new-password" /></label>
          {message && <p role="status">{message}</p>}
          <button className="primary-button" type="submit">Simpan</button>
          <div className="form-links">
            {user.role === "Penyelenggara" && <p><Link to="/ajukan?view=saya">Pengajuan saya</Link></p>}
            <p><Link to="/">Ke beranda</Link></p>
            <button type="button" onClick={() => { clearSession(); navigate("/login"); }}>Keluar</button>
            {user.role !== "Admin" && <button type="button" style={{ color: "#9b1c12" }} onClick={remove}>Hapus akun</button>}
          </div>
        </form>
      </section>
    </main>
  );
}
