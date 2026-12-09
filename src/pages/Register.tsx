// =============================================================
// Register.tsx — Halaman daftar akun baru dengan pilihan peran.
// =============================================================
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { registerRequest } from "../lib/api";
import { homeForRole, saveSession } from "../lib/auth";
import "../styles/login.css";

export default function Register() {
  const navigate = useNavigate();
  const [role, setRole] = useState<"Mahasiswa" | "Penyelenggara">("Mahasiswa");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    setLoading(true);
    setMessage("");
    try {
      const { token, user } = await registerRequest(String(f.get("name")), String(f.get("email")), String(f.get("password")), role);
      saveSession(token, user, true);
      navigate(homeForRole(user.role));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal mendaftar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <section className="brand-panel">
        <Link className="brand" to="/">
          <img src="/assets/asset34.svg" width="32" height="32" alt="" />
          <span>wikiwave</span>
        </Link>
        <div className="brand-copy">
          <h1>Semua event kampus, satu tempat.</h1>
        </div>
      </section>
      <section className="form-panel">
        <form className="login-form" onSubmit={submit}>
          <div className="form-heading">
            <h2>Daftar</h2>
            <p>Buat akun wikiwave.</p>
          </div>
          <div className="role-tabs">
            {(["Mahasiswa", "Penyelenggara"] as const).map((item) => (
              <button key={item} type="button" aria-pressed={role === item} className={role === item ? "role-tab active" : "role-tab"} onClick={() => setRole(item)}>
                {item === "Mahasiswa" ? "Umum" : item}
              </button>
            ))}
          </div>
          <label className="field"><span>Nama</span><input name="name" required maxLength={120} /></label>
          <label className="field"><span>Email</span><input name="email" type="email" required /></label>
          <label className="field"><span>Kata sandi (minimal 8 karakter)</span><input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" /></label>
          {message && <p role="alert" style={{ color: "#9b1c12" }}>{message}</p>}
          <button className="primary-button" type="submit" disabled={loading}>{loading ? "Mendaftar…" : "Daftar"}</button>
          <div className="form-links">
            <p>Sudah punya akun? <button type="button" onClick={() => navigate("/login")}>Masuk</button></p>
          </div>
        </form>
      </section>
    </main>
  );
}
