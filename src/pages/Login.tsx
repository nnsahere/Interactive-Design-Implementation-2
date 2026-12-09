// =============================================================
// Login.tsx — Halaman masuk (email/password atau Google).
// =============================================================
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import GoogleButton from "./GoogleButton";
import { googleRequest, loginRequest } from "../lib/api";
import { homeForRole, saveSession } from "../lib/auth";
import "../styles/login.css";

const roles = ["Mahasiswa", "Penyelenggara"] as const;
type Role = (typeof roles)[number];

export default function Login() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const organizerRequired = params.get("organizer") === "1";
  const [role, setRole] = useState<Role>(organizerRequired ? "Penyelenggara" : "Mahasiswa");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  function announce(text: string) {
    setMessage(text);
    window.setTimeout(() => setMessage(""), 4000);
  }

  async function handleGoogle(credential: string) {
    try {
      const { token, user } = await googleRequest(credential, role);
      saveSession(token, user, remember);
      navigate(homeForRole(user.role));
    } catch (error) {
      announce(error instanceof Error ? error.message : "Gagal masuk dengan Google.");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");

    setLoading(true);
    try {
      const { token, user } = await loginRequest(email, password);

      // Tab yang dipilih harus cocok dengan peran asli akun (peran ditentukan server).
      if (user.role !== "Admin" && user.role !== role) {
        announce(`Akun ini terdaftar sebagai ${user.role === "Mahasiswa" ? "Umum" : user.role}. Pilih tab ${user.role === "Mahasiswa" ? "Umum" : user.role}.`);
        return;
      }

      saveSession(token, user, remember);
      navigate(homeForRole(user.role));
    } catch (error) {
      announce(error instanceof Error ? error.message : "Gagal masuk. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <section className="brand-panel" aria-label="Tentang wikiwave">
        <img className="circle circle-a" src="/assets/asset17.svg" alt="" />
        <img className="circle circle-b" src="/assets/asset28.svg" alt="" />

        <Link className="brand" to="/">
          <img src="/assets/asset34.svg" width="32" height="32" alt="" />
          <span>wikiwave</span>
        </Link>

        <div className="brand-copy">
          <h1>Semua event kampus, satu tempat.</h1>
          <p>
            Jelajahi event tanpa akun. Masuk untuk menyimpan event ke Jadwalku atau memasang event
            milik organisasimu.
          </p>
        </div>
      </section>

      <section className="form-panel">
        <form className="login-form" onSubmit={handleSubmit}>
          <header className="form-heading">
            <h2>Selamat datang&nbsp; 🎊</h2>
            <p>Masuk ke akun wikiwave kamu.</p>
            {organizerRequired && <p role="status" style={{ background: "#eef0ff", color: "#263a9b", padding: "12px", borderRadius: "8px" }}>Untuk mengajukan event, masuk atau buat akun Penyelenggara terlebih dahulu.</p>}
          </header>

          <div className="role-tabs" role="tablist" aria-label="Pilih peran">
            {roles.map((item) => (
              <button
                className={role === item ? "role-tab active" : "role-tab"}
                type="button"
                role="tab"
                aria-selected={role === item}
                key={item}
                onClick={() => setRole(item)}
              >
                {item === "Mahasiswa" ? "Umum" : item}
              </button>
            ))}
          </div>

          <label className="field">
            <span>Email</span>
            <input
              name="email"
              type="email"
              placeholder="nama@mhs.pnj.ac.id"
              autoComplete="email"
              required
            />
          </label>

          <label className="field">
            <span>Kata sandi</span>
            <span className="password-wrap">
              <input
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                autoComplete="current-password"
                minLength={8}
                required
              />
              <button
                className="password-toggle"
                type="button"
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                <img src="/assets/asset15.svg" width="20" height="20" alt="" />
              </button>
            </span>
          </label>

          <div className="options">
            <label className="remember">
              <input
                type="checkbox"
                checked={remember}
                onChange={(event) => setRemember(event.target.checked)}
              />
              <span className="checkmark" aria-hidden="true" />
              <span>Ingat saya</span>
            </label>
            <button
              type="button"
              className="text-link"
              onClick={() => announce("Fitur pemulihan kata sandi belum tersedia.")}
            >
              Lupa kata sandi?
            </button>
          </div>

          <button className="primary-button" type="submit" disabled={loading}>
            {loading ? "Memeriksa…" : "Masuk"}
          </button>

          <div className="divider">
            <span />
            <p>atau</p>
            <span />
          </div>

          <GoogleButton onCredential={handleGoogle} />

          <div className="form-links">
            <p>
              Belum punya akun?{" "}
              <button type="button" onClick={() => navigate("/daftar")}>
                Daftar
              </button>
            </p>
            <button type="button" onClick={() => navigate("/")}>
              Lanjut tanpa masuk, lihat event saja
            </button>
          </div>
        </form>
      </section>

      <p className={message ? "toast visible" : "toast"} role="status" aria-live="polite">
        {message}
      </p>
    </main>
  );
}
