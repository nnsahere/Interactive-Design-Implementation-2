// =============================================================
// Home.tsx — Beranda: hero, pencarian, filter kategori, daftar event (contoh + yang disetujui admin).
// =============================================================
import { useEffect, useMemo, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import AccountLink, { PengajuanLink } from "./AccountLink";
import { useAllEvents, type EventItem } from "../data/events";
import { useFavorites } from "../lib/favorites";
import "../styles/home.css";

const A = "/assets";

// Data event dipindah ke src/data/events.ts supaya dipakai bersama semua halaman.

const features = [
  [
    "Jadwalku dengan deteksi bentrok",
    "Event yang kamu simpan tersusun di satu linimasa. Dua event yang jamnya beririsan langsung ditandai sebelum kamu mendaftar.",
  ],
  [
    "Daftar langsung ke penyelenggara",
    "Wikiwave khusus publikasi. Pendaftaran dan pembayaran dilakukan lewat tautan atau contact person penyelenggara.",
  ],
  [
    "Pratinjau kartu sebelum diajukan",
    "Penyelenggara melihat tampilan kartu event mereka secara langsung saat mengisi formulir, termasuk perbedaan paket Standar dan Featured.",
  ],
  [
    "Checklist verifikasi yang transparan",
    "Admin memeriksa poster, tanggal, kontak, dan kemungkinan duplikat lewat checklist. Tombol Setujui baru aktif setelah semuanya terpenuhi.",
  ],
  [
    "Pengingat otomatis lewat email",
    "Event yang sudah didaftari diingatkan sebelum hari acara, tanpa perlu membuka platform lagi.",
  ],
  [
    "Cakupan kampus dan umum",
    "Filter memisahkan event dalam kampus dari event terbuka untuk umum, termasuk event dari kampus lain dan komunitas.",
  ],
];

const steps = [
  ["Ajukan event", "Isi data, unggah poster, pilih paket."],
  ["Diverifikasi admin", "Admin memeriksa dan menyetujui, atau menolak dengan alasan."],
  ["Bayar biaya publikasi", "Tagihan dikirim setelah disetujui, dibayar lewat payment gateway."],
  ["Event tayang", "Event muncul di pencarian, dan di banner utama untuk paket Featured."],
];

function Logo({ dark = false, small = false }: { dark?: boolean; small?: boolean }) {
  return (
    <Link className="logo" to="/" aria-label="wikiwave beranda">
      <img src={`${A}/${dark ? "asset36" : "asset35"}.svg`} alt="" />
      <span className={dark ? "dark" : ""} style={{ fontSize: small ? 18 : 22 }}>
        wikiwave
      </span>
    </Link>
  );
}

function EventCard({
  item,
  saved,
  onSave,
}: {
  item: EventItem;
  saved: boolean;
  onSave: () => void;
}) {
  const navigate = useNavigate();
  const openDetail = () => navigate(`/event/${item.id}`);

  function handleKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      openDetail();
    }
  }

  return (
    <article
      className="event-card"
      role="link"
      tabIndex={0}
      style={{ cursor: "pointer" }}
      onClick={openDetail}
      onKeyDown={handleKeyDown}
    >
      <div className="poster" style={{ backgroundColor: item.color }}>
        {item.posterDataUrl ? (
          <img src={item.posterDataUrl} alt={`Poster ${item.title}`} className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <>
            <img className="poster-ring ring-one" src={`${A}/asset24.svg`} alt="" />
            <img className="poster-ring ring-two" src={`${A}/asset9.svg`} alt="" />
          </>
        )}
        <div className="poster-pills">
          <span>{item.category}</span>
          {item.featured && <span className="featured">Unggulan</span>}
        </div>
        <h3>{item.posterTitle}</h3>
      </div>
      <div className="event-body">
        <h4>{item.title}</h4>
        <div className="meta">
          <span>
            <img src={`${A}/asset13.svg`} alt="" />
            {item.date}
            {item.time && ` · ${item.time.split("–")[0]}`}
          </span>
          <span>
            <img src={`${A}/asset12.svg`} alt="" />
            {item.place}
          </span>
        </div>
        <div className="event-footer">
          <div>
            <strong>{item.fee}</strong>
            <small>oleh {item.organizer}</small>
          </div>
          <button
            className={`save ${saved ? "active" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              onSave();
            }}
            aria-label={`${saved ? "Hapus" : "Simpan"} ${item.title} dari favorit`}
            aria-pressed={saved}
          >
            <img src={`${A}/${saved ? "asset3" : "asset2"}.svg`} alt="" />
          </button>
        </div>
      </div>
    </article>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const [category, setCategory] = useState("Semua");
  const [scope, setScope] = useState("Semua");
  const [freeOnly, setFreeOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const events = useAllEvents(); // event contoh + event yang sudah disetujui admin
  const favorites = useFavorites(); // favorit tersimpan di browser
  const [menuOpen, setMenuOpen] = useState(false);
  const featuredEvents = useMemo(
    () => [...events.filter((event) => event.featured), ...events.filter((event) => !event.featured)],
    [events],
  );
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const featuredItem = featuredEvents[featuredIndex] ?? featuredEvents[0];

  useEffect(() => {
    if (featuredEvents.length <= 1) return;

    const timer = window.setTimeout(() => {
      setFeaturedIndex((index) =>
        (index + 1) % featuredEvents.length
      );
    }, 5000);

    return () => window.clearTimeout(timer);
  }, [featuredIndex, featuredEvents.length]);

  useEffect(() => {
    setFeaturedIndex(0);
  }, [featuredEvents.length]);


  const filtered = useMemo(
    () =>
      events.filter((event) => {
        const matchesText = `${event.title} ${event.posterTitle} ${event.organizer}`
          .toLowerCase()
          .includes(search.toLowerCase());
        const matchesCategory = category === "Semua" || event.category === category;
        const matchesScope =
          scope === "Semua" || (scope === "Dalam kampus" ? !event.public : event.public);
        return (
          matchesText && matchesCategory && matchesScope && (!freeOnly || event.fee === "Gratis")
        );
      }),
    [category, freeOnly, scope, search, events],
  );

  function submitSearch(e: FormEvent) {
    e.preventDefault();
    setSearch(query.trim());
    document.querySelector("#events")?.scrollIntoView({ behavior: "smooth" });
  }

  // Simpan / hapus event dari favorit
  const toggleSaved = (id: number) => favorites.toggle(id);

  return (
    <div className="home-page">
    <main id="top">
      <section className="hero">
        <img className="hero-ring outer" src={`${A}/asset8.svg`} alt="" />
        <img className="hero-ring accent" src={`${A}/asset27.svg`} alt="" />
        {/* Spacer setinggi navbar, karena navbar dibuat fixed agar tetap terlihat saat scroll */}
        <div className="nav-spacer" aria-hidden="true" />
        <header>
          <nav className="container nav">
            <Logo />
            <button
              className="menu-toggle"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-expanded={menuOpen}
              aria-label="Buka menu"
            >
              <span />
              <span />
              <span />
            </button>
            <div className={`nav-links ${menuOpen ? "open" : ""}`}>
              <Link className="selected" to="/">
                Beranda
              </Link>
              <a href="#events">Kategori</a>
              <Link to="/jadwalku">
                Favorit <b>{favorites.ids.length}</b>
              </Link>
              {/* Pengajuan: di samping Favorit, khusus Penyelenggara */}
              <PengajuanLink />
              <Link className="submit-link" to="/ajukan">
                Ajukan Event{" "}
                <i>
                  <img src={`${A}/asset7.svg`} alt="" />
                </i>
              </Link>
              <AccountLink />
            </div>
          </nav>
        </header>
        <div className="container hero-row">
          <div className="hero-copy">
            <h1>
              Semua event kampus, satu tempat <span>🥳</span>
            </h1>
            <p>
              Seminar, lomba, workshop, dan kuliah umum dari berbagai kampus dan komunitas. Tidak
              perlu lagi mencari poster di sepuluh grup chat.
            </p>
            <form className="search" onSubmit={submitSearch}>
              <label className="sr-only" htmlFor="event-search">
                Cari event
              </label>
              <input
                id="event-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari seminar, lomba, atau penyelenggara"
              />
              <button>Cari Event</button>
            </form>
          </div>
          {featuredItem && (
            <div className="featured-carousel">
              <button
                type="button"
                className="featured-arrow"
                aria-label="Event sebelumnya"
                onClick={() => setFeaturedIndex((index) => (index - 1 + featuredEvents.length) % featuredEvents.length)}
                disabled={featuredEvents.length < 2}
              ><img src={`${A}/asset25.svg`} alt="" /></button>
              <a
                key={featuredItem.id} className="featured-card"
                href={`/event/${featuredItem.id}`}
                aria-label={`Lihat ${featuredItem.title}`}
                onClick={(e) => { e.preventDefault(); navigate(`/event/${featuredItem.id}`); }}
              >
                <div className="featured-poster" style={{ backgroundColor: featuredItem.color }}>
                  {featuredItem.posterDataUrl ? (
                    <img src={featuredItem.posterDataUrl} alt={`Poster ${featuredItem.title}`} className="absolute inset-0 h-full w-full object-cover" />
                  ) : (
                    <>
                      <img className="ellipse small" src={`${A}/asset14.svg`} alt="" />
                      <img className="ellipse large" src={`${A}/asset31.svg`} alt="" />
                      <strong>{featuredItem.posterTitle}</strong>
                    </>
                  )}
                </div>
                <div className="featured-info">
                  <div>
                    <h2>{featuredItem.title}</h2>
                    <p>{featuredItem.date} · {featuredItem.place}</p>
                    <small>{featuredIndex + 1} / {featuredEvents.length} · {featuredItem.featured ? "Featured" : "Event lainnya"}</small>
                  </div>
                  <span><img src={`${A}/asset25.svg`} alt="" /></span>
                </div>
              </a>
              <button
                type="button"
                className="featured-arrow"
                aria-label="Event berikutnya"
                onClick={() => setFeaturedIndex((index) => (index + 1) % featuredEvents.length)}
                disabled={featuredEvents.length < 2}
              ><img src={`${A}/asset25.svg`} alt="" /></button>
            </div>
          )}
        </div>
      </section>

      <section id="events" className="events-section">
        <div className="container">
          <div className="section-heading">
            <h2>Jelajahi event</h2>
            <p>{filtered.length} event ditemukan</p>
          </div>
          <div className="chips" aria-label="Filter kategori">
            {["Semua", "Seminar", "Lomba", "Workshop", "Kuliah Umum", "Bazar"].map((item) => (
              <button
                key={item}
                className={category === item ? "active" : ""}
                onClick={() => setCategory(item)}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="filters">
            <div className="segment">
              {["Semua", "Dalam kampus", "Terbuka untuk umum"].map((item) => (
                <button
                  key={item}
                  className={scope === item ? "active" : ""}
                  onClick={() => setScope(item)}
                >
                  {item}
                </button>
              ))}
            </div>
            <label className="free-filter">
              <input
                type="checkbox"
                checked={freeOnly}
                onChange={(e) => setFreeOnly(e.target.checked)}
              />
              <span />
              Hanya yang gratis
            </label>
          </div>
          {filtered.length ? (
            <div className="event-grid">
              {filtered.map((item) => (
                <EventCard
                  key={item.id}
                  item={item}
                  saved={favorites.has(item.id)}
                  onSave={() => toggleSaved(item.id)}
                />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <h3>Event belum ditemukan</h3>
              <p>Coba ubah kata pencarian atau filter yang dipilih.</p>
              <button
                onClick={() => {
                  setCategory("Semua");
                  setScope("Semua");
                  setFreeOnly(false);
                  setSearch("");
                  setQuery("");
                }}
              >
                Reset filter
              </button>
            </div>
          )}
        </div>
      </section>

      <section id="features" className="features-section">
        <div className="container features-layout">
          <div className="features-intro">
            <span>Yang membedakan</span>
            <h2>Bukan sekadar daftar event.</h2>
            <p>
              Campus Event membantu mahasiswa memilih dan mengatur event, dan membantu penyelenggara
              tayang dengan cara yang jelas. Coba fitur yang tersedia lewat tautan di sebelah kanan.
            </p>
          </div>
          <div className="feature-list">
            {features.map(([title, description], index) => (
              <div className={`feature`} key={title}>
                <div className="feature-demo">
                  <span className="feature-copy">
                    <strong>{title}</strong>
                    <small>{description}</small>
                  </span>
                  {index === 0 || index === 2 || index === 3 ? (
                    <Link className="feature-demo-link" to={index === 0 ? "/jadwalku" : index === 2 ? "/ajukan" : "/admin"}>Coba demo <img src={`${A}/asset25.svg`} alt="" /></Link>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="submit" className="cta-section">
        <div className="container cta">
          <div className="cta-top">
            <div>
              <h2>Punya event? Tayangkan di sini aja.</h2>
              <p>
                Terbuka untuk kampus, komunitas, event organizer, dan instansi. Pilih paket Standar
                atau Featured saat mengajukan.
              </p>
            </div>
            <button onClick={() => navigate("/ajukan")}>Ajukan Event</button>
          </div>
          <div className="steps">
            {steps.map(([title, text], i) => (
              <div className={i === 0 ? "active" : ""} key={title}>
                <strong>{title}</strong>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer>
        <div className="container footer-inner">
          <div className="footer-brand">
            <Logo dark small />
            <p>Dibuat oleh WIKIWAVE, D4 Teknik Multimedia Digital, Politeknik Negeri Jakarta.</p>
          </div>
          <div className="footer-links">
            <a href="#features">FAQ</a>
            <a href="#top">Syarat dan Ketentuan</a>
            <a href="#top">Kebijakan Privasi</a>
            <a href="#submit">Ketentuan Publikasi Event</a>
          </div>
        </div>
      </footer>
    </main>
    </div>
  );
}
