// =============================================================
// EventDetail.tsx — halaman detail satu event (/event/:id).
// Isi halaman diambil dari data event sesuai id di URL.
// Wikiwave hanya PUBLIKASI: pendaftaran lewat tautan / contact person
// penyelenggara. Sidebar juga mengecek bentrok dengan event di Jadwalku.
// =============================================================
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import AccountLink, { PengajuanLink } from "./AccountLink";
import { canSubmitEvents } from "../lib/auth";
import { findEvent, parseEventDate, useAllEvents, type EventItem } from "../data/events";
import { useFavorites } from "../lib/favorites";
import "../styles/event-detail.css";

const asset = (name: string) => `/assets/${name}`;

export default function EventDetail() {
  const navigate = useNavigate();
  const { id } = useParams();
  const favorites = useFavorites();
  const [event, setEvent] = useState<EventItem | null | undefined>(undefined); // undefined = memuat
  const all = useAllEvents(); // untuk cek bentrok dengan Jadwalku

  // Ambil data event setiap kali id di URL berubah
  useEffect(() => {
    setEvent(undefined);
    findEvent(Number(id)).then((found) => {
      setEvent(found);
    });
  }, [id]);

  if (event === undefined) return <div style={{ padding: 40, fontFamily: "sans-serif" }}>Memuat event…</div>;
  if (event === null) {
    return (
      <div style={{ padding: 40, fontFamily: "sans-serif" }}>
        Event tidak ditemukan. <Link to="/">Kembali ke beranda</Link>
      </div>
    );
  }

  const saved = favorites.has(event.id);
  const date = parseEventDate(event.date);
  const daysLeft = date ? Math.ceil((date.getTime() - Date.now()) / 86400000) : null;
  // Nomor WA: 0812... -> 62812... untuk link wa.me
  const wa = event.cpPhone ? `https://wa.me/${event.cpPhone.replace(/\D/g, "").replace(/^0/, "62")}` : "";
  const initials = event.cpName.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  // Cek bentrok: event favorit lain di hari yang sama dan jamnya beririsan
  const clash = event.day
    ? all.find((o) => o.id !== event.id && favorites.has(o.id) && o.day === event.day && event.start < o.end && event.end > o.start)
    : undefined;

  return (
    <div className="detail-page">
      <header className="site-header">
        <nav className="navbar" aria-label="Navigasi utama">
          <Link className="brand" to="/" aria-label="wikiwave">
            <img src={asset("asset35.svg")} alt="" />
            <span>wikiwave</span>
          </Link>
          <div className="nav-links">
            <Link to="/">Beranda</Link>
            <Link className="active" to="/#events">
              Kategori
            </Link>
            <Link to="/jadwalku">
              Favorit <span className="favorite-count">{favorites.ids.length}</span>
            </Link>
            {/* Pengajuan: di samping Favorit, khusus Penyelenggara */}
            <PengajuanLink />
            {canSubmitEvents() && (<button
              className="submit-event"
              type="button"
              onClick={() => navigate("/ajukan")}
            >
              Ajukan Event
              <span className="external-icon">
                <img src={asset("asset7.svg")} alt="" />
              </span>
            </button>)}
              <AccountLink />
          </div>
        </nav>
      </header>

      <main id="top" className="main">
        <div className="page-container">
          <button
            className="back-link"
            type="button"
            onClick={() => navigate("/")}
          >
            <img src={asset("asset6.svg")} alt="" />
            Kembali ke daftar event
          </button>

          <div className="columns">
            <article className="content-column">
              <section className="poster" aria-label={`Poster ${event.title}`}>
                {event.posterDataUrl ? (
                  <img src={event.posterDataUrl} alt={`Poster ${event.title}`} className="absolute inset-0 h-full w-full object-contain" />
                ) : (
                  <>
                    <img className="poster-circle circle-small" src={asset("asset1.svg")} alt="" />
                    <img className="poster-circle circle-medium" src={asset("asset32.svg")} alt="" />
                    <img className="poster-circle circle-large" src={asset("asset5.svg")} alt="" />
                  </>
                )}
                <div className="badges">
                  {event.featured && <span className="badge featured">Event Unggulan</span>}
                  <span className="badge verified">
                    <img src={asset("asset21.svg")} alt="" />
                    Terverifikasi
                  </span>
                </div>
                {!event.posterDataUrl && <h1>{event.posterTitle}</h1>}
              </section>

              <section id="details" className="title-block">
                <p className="eyebrow">{event.category}</p>
                <h2>{event.title}</h2>
                <p className="organizer">
                  Penyelenggara: {event.organizer} · {event.audience || (event.real ? "Cakupan belum dicantumkan" : event.public ? "Terbuka untuk umum" : "Kampus")}
                </p>
              </section>

              <section className="event-info" aria-label="Informasi acara">
                <div className="info-item">
                  <img src={asset("asset33.svg")} alt="" />
                  <div>
                    <span className="info-label">Tanggal dan waktu</span>
                    <strong>{date ? date.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : event.date}</strong>
                    <span className="info-meta">
                      {event.time ? `${event.time} WIB` : "Jam menyusul"}
                      {daysLeft !== null && (daysLeft > 0 ? ` · ${daysLeft} hari lagi` : daysLeft === 0 ? " · hari ini" : " · sudah lewat")}
                    </span>
                  </div>
                </div>
                <div className="info-item">
                  <img src={asset("asset20.svg")} alt="" />
                  <div>
                    <span className="info-label">Lokasi</span>
                    <strong>{event.place}</strong>
                    <span className="info-meta">{event.eventMode || (event.real ? "" : /daring|zoom|online/i.test(event.place) ? "daring" : "luring")}</span>
                  </div>
                </div>
              </section>

              <section className="text-section">
                <h3>Tentang acara</h3>
                <p>{event.description || "Deskripsi belum tersedia."}</p>
              </section>

              <section className="text-section">
                <h3>Syarat pendaftaran</h3>
                {!event.requirements.length && <p>Syarat belum dicantumkan.</p>}
                <ul>
                  {event.requirements.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>

              {event.agenda.length > 0 && (
              <section className="text-section schedule">
                <h3>Jadwal acara</h3>
                <div className="agenda-list">
                  {event.agenda.map(([time, item]) => (
                    <div className="agenda-item" key={time}>
                      <strong>{time}</strong>
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </section>
              )}

              <section id="contact" className="text-section contact">
                <h3>Kontak penyelenggara</h3>
                <p>
                  Email: {event.email ? <a href={`mailto:${event.email}`}>{event.email}</a> : "lewat penyelenggara"}
                  <br />
                  Tautan acara:{" "}
                  {event.link ? (
                    <a href={event.link} target="_blank" rel="noreferrer">
                      {event.link}
                    </a>
                  ) : (
                    "belum tersedia"
                  )}
                </p>
              </section>
            </article>

            <aside className="registration-card" aria-label="Pendaftaran acara">
              <div className="fee">
                <span>Biaya keikutsertaan</span>
                <strong>{event.fee}</strong>
              </div>
              {/* Daftar lewat tautan penyelenggara (tab baru); kalau tidak ada tautan, lewat WhatsApp CP */}
              <a
                className="primary-button"
                href={event.link || wa || "#contact"}
                target={event.link || wa ? "_blank" : undefined}
                rel="noreferrer"
              >
                {event.link ? "Daftar lewat tautan penyelenggara ↗" : wa ? "Daftar melalui WhatsApp ↗" : "Lihat kontak penyelenggara"}
              </a>
              <button
                className={`secondary-button ${saved ? "is-saved" : ""}`}
                type="button"
                aria-pressed={saved}
                onClick={() => favorites.toggle(event.id)}
              >
                <img src={asset("asset30.svg")} alt="" />
                {saved ? "Event tersimpan" : "Simpan event"}
              </button>
              <a className="secondary-button" href={wa || "#contact"} target={wa ? "_blank" : undefined} rel="noreferrer">
                Hubungi Contact Person
              </a>

              {/* Kartu contact person */}
              <div className="cp-card">
                <span className="cp-label">CONTACT PERSON</span>
                <div className="cp-row">
                  <span className="cp-avatar">{initials}</span>
                  <div>
                    <strong>{event.cpName}</strong>
                    <small>{event.cpRole} · WhatsApp</small>
                    <small>{event.cpPhone || "Nomor belum tersedia"}</small>
                  </div>
                </div>
              </div>
              <p className="cp-info">
                ⓘ Pendaftaran dan pembayaran dilakukan langsung lewat tautan atau contact person penyelenggara, bukan di
                wikiwave.
              </p>

              {/* Cek bentrok dengan Jadwalku (event favorit) */}
              {event.day && (
                <div className="conflict-check">
                  <img src={asset("asset4.svg")} alt="" />
                  <p>
                    {clash
                      ? `Bentrok dengan ${clash.title} (${clash.time}) di Jadwalku.`
                      : `Tidak bentrok dengan Jadwalku. ${event.date.split(" 20")[0]} pukul ${event.time} masih kosong.`}
                  </p>
                </div>
              )}
            </aside>
          </div>
        </div>
      </main>

    </div>
  );
}
