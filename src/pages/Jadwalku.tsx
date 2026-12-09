// =============================================================
// Jadwalku.tsx — Halaman Favorit/Jadwalku: event favorit, deteksi jadwal bentrok, linimasa, pengingat.
// =============================================================
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import AccountLink, { PengajuanLink } from "./AccountLink";
import { canSubmitEvents } from "../lib/auth";
import { useAllEvents } from "../data/events";
import { useFavorites } from "../lib/favorites";
import "../styles/jadwalku.css";

const ASSET = "/assets";

type EventItem = {
  id: number;
  eventId: number; // id event yang sama dengan di Home / halaman detail (/event/:id)
  tile: string;
  title: string;
  date: string;
  day: string;
  dayLabel: string;
  start: number;
  end: number;
  location: string;
  color: string;
  timelineColor: string;
  reminder: boolean;
};

// Event di Jadwalku = event FAVORIT (dibangun otomatis di halaman, lihat di bawah).

function formatHour(hour: number) {
  return `${String(hour).padStart(2, "0")}.00`;
}

function hasConflict(event: EventItem, events: EventItem[]) {
  return events.some(
    (other) =>
      other.id !== event.id &&
      other.day === event.day &&
      event.start < other.end &&
      event.end > other.start,
  );
}

function Header({ count }: { count: number }) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const links = ["Beranda", "Kategori", "Favorit"];

  function handleLink(link: string) {
    setMenuOpen(false);
    if (link === "Beranda" || link === "Kategori") navigate("/");
    // "Favorit" = halaman ini, tidak perlu pindah
  }

  return (
    <header className="site-header">
      <div className="navbar">
        <button className="brand" onClick={() => navigate("/")} aria-label="Wikiwave, beranda">
          <img src={`${ASSET}/asset35.svg`} alt="" width="32" height="32" />
          <span>wikiwave</span>
        </button>
        <button
          className="menu-button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-label="Buka menu navigasi"
        >
          <span />
          <span />
          <span />
        </button>
        <nav className={menuOpen ? "nav-links nav-links--open" : "nav-links"} aria-label="Navigasi utama">
          {links.map((link) => (
            <button
              key={link}
              className={link === "Favorit" ? "nav-link nav-link--active" : "nav-link"}
              onClick={() => handleLink(link)}
            >
              {link}
              {link === "Favorit" && <span className="nav-count">{count}</span>}
            </button>
          ))}
          {/* Pengajuan: di samping Favorit, khusus Penyelenggara */}
          <PengajuanLink className="nav-link" />
          {canSubmitEvents() && (<button
            className="submit-event"
            onClick={() => {
              setMenuOpen(false);
              navigate("/ajukan");
            }}
          >
            Ajukan Event
            <span>
              <img src={`${ASSET}/asset7.svg`} alt="" width="14.0382" height="14.0382" />
            </span>
          </button>)}
              <AccountLink />
        </nav>
      </div>
    </header>
  );
}

function Toggle({
  checked,
  onChange,
  title,
}: {
  checked: boolean;
  onChange: () => void;
  title: string;
}) {
  return (
    <button
      className="reminder"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      aria-label={`Pengingat email untuk ${title}`}
    >
      <img
        src={`${ASSET}/${checked ? "asset16.svg" : "asset37.svg"}`}
        alt=""
        width="38"
        height="22"
      />
      <span>Ingatkan lewat email</span>
    </button>
  );
}

function EventCard({
  event,
  conflict,
  onRemove,
  onToggle,
  onDetails,
}: {
  event: EventItem;
  conflict: boolean;
  onRemove: () => void;
  onToggle: () => void;
  onDetails: () => void;
}) {
  return (
    <article className="event-card">
      <div className="event-top">
        <div className="poster-tile" style={{ background: event.color }}>
          {event.tile}
        </div>
        <div className="event-info">
          <div className="pills">
            <span className="pill pill--upcoming">Akan Datang</span>
            {conflict && <span className="pill pill--conflict">Bentrok</span>}
          </div>
          <h2>{event.title}</h2>
          <p>
            {event.date} · {formatHour(event.start)}–{formatHour(event.end)} · {event.location}
          </p>
          <Toggle checked={event.reminder} onChange={onToggle} title={event.title} />
        </div>
      </div>
      <div className="card-actions">
        <button className="button button--detail" onClick={onDetails}>Lihat Detail</button>
        <button className="button button--remove" onClick={onRemove}>Hapus dari Simpanan</button>
      </div>
    </article>
  );
}

function Timeline({ events }: { events: EventItem[] }) {
  // urutan hari diambil dari event yang ada (tidak lagi ditulis manual)
  const days = [...new Set(events.map((event) => event.day))]
    .map((day) => ({ day, events: events.filter((event) => event.day === day) }))
    .filter((group) => group.events.length);
  const axis = [8, 10, 12, 14, 16, 18, 20];
  const leftFor = (hour: number) => `${((hour - 8) / 12) * 100}%`;
  const widthFor = (start: number, end: number) => `${((end - start) / 12) * 100}%`;

  return (
    <aside className="timeline">
      <h2>Linimasa</h2>
      <p>Jam acara per hari. Bagian oranye menandai waktu yang beririsan.</p>
      <div className="timeline-axis-row">
        <span />
        <div className="timeline-axis">
          {axis.map((hour) => <span key={hour} style={{ left: leftFor(hour) }}>{String(hour).padStart(2, "0")}</span>)}
        </div>
      </div>
      {days.length ? (
        days.map(({ day, events: dayEvents }) => {
          const conflictPair = dayEvents.find((event) => hasConflict(event, dayEvents));
          const overlapStart = conflictPair
            ? Math.max(conflictPair.start, ...dayEvents.filter((event) => event.id !== conflictPair.id).map((event) => event.start))
            : 0;
          const overlapEnd = conflictPair
            ? Math.min(conflictPair.end, ...dayEvents.filter((event) => event.id !== conflictPair.id).map((event) => event.end))
            : 0;
          const stacked = dayEvents.length > 1;

          return (
            <div className="timeline-day" key={day}>
              <div className="day-label">
                <span>{dayEvents[0].dayLabel}</span>
                <strong>{day}</strong>
              </div>
              <div className={stacked ? "day-track day-track--stacked" : "day-track"}>
                <div className="grid-lines" />
                {conflictPair && (
                  <div
                    className="overlap"
                    style={{ left: leftFor(overlapStart), width: widthFor(overlapStart, overlapEnd) }}
                  />
                )}
                {dayEvents.map((event, index) => (
                  <div
                    className="event-bar"
                    key={event.id}
                    style={{
                      background: event.timelineColor,
                      left: leftFor(event.start),
                      top: stacked ? index * 36 : 0,
                      width: widthFor(event.start, event.end),
                    }}
                    title={`${event.title}, ${formatHour(event.start)}–${formatHour(event.end)}`}
                  >
                    {event.tile.replace(" untuk Pemula", "")} {formatHour(event.start)}
                  </div>
                ))}
              </div>
            </div>
          );
        })
      ) : (
        <div className="timeline-empty">Belum ada event di linimasa.</div>
      )}
      <p className="timeline-note">
        Cek bentrok juga berjalan di halaman detail event: kamu diberi tahu sebelum mendaftar ke event
        yang jamnya sama dengan jadwal yang sudah ada.
      </p>
    </aside>
  );
}

export default function Jadwalku() {
  const navigate = useNavigate();
  const all = useAllEvents();
  const favorites = useFavorites();
  const [reminders, setReminders] = useState<number[]>([2, 4]); // event yang pengingatnya aktif
  // Ubah event favorit menjadi item Jadwalku (yang tanggalnya belum pasti dilewati)
  const events: EventItem[] = useMemo(
    () =>
      all
        .filter((e) => favorites.has(e.id) && e.day)
        .map((e) => ({
          id: e.id, eventId: e.id, tile: e.posterTitle, title: e.title, date: e.date,
          day: e.day, dayLabel: e.date.split(",")[0], start: e.start, end: e.end,
          location: e.place, color: e.color, timelineColor: e.color, reminder: reminders.includes(e.id),
        })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [all, favorites.ids, reminders],
  );
  const [toast, setToast] = useState("");
  const conflictEvents = useMemo(() => events.filter((event) => hasConflict(event, events)), [events]);

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2400);
  };

  const removeEvent = (event: EventItem) => {
    favorites.toggle(event.id); // hapus dari favorit
    notify(`${event.title} dihapus dari simpanan`);
  };

  const toggleReminder = (id: number) => {
    setReminders((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
  };

  return (
    <div className="jadwalku-page">
      <Header count={events.length} />
      <main className="main">
        <div className="container">
          <div className="title-row">
            <div>
              <span>Favorit</span>
              <h1>Jadwalku</h1>
            </div>
            <p>{events.length} event tersimpan</p>
          </div>

          {conflictEvents.length >= 2 && (
            <div className="conflict-alert" role="alert">
              <img src={`${ASSET}/asset22.svg`} alt="" width="24" height="24" />
              <div>
                <strong>Ada jadwal yang bentrok</strong>
                <p>•&nbsp; Sab, 5 Des: Workshop UI/UX untuk Pemula dan Lomba Poster Digital Nasional beririsan pada 11.00–12.00.</p>
                <p>Hapus salah satu dari simpanan, atau pilih satu yang benar-benar akan kamu ikuti.</p>
              </div>
            </div>
          )}

          <div className="columns">
            <section className="saved-list" aria-label="Event tersimpan">
              {events.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  conflict={hasConflict(event, events)}
                  onRemove={() => removeEvent(event)}
                  onToggle={() => toggleReminder(event.id)}
                  onDetails={() => navigate(`/event/${event.eventId}`)}
                />
              ))}
              {!events.length && (
                <div className="empty-state">
                  <h2>Belum ada event tersimpan</h2>
                  <p>Event favoritmu akan muncul di sini.</p>
                  <button onClick={favorites.reset}>Pulihkan contoh event</button>
                </div>
              )}
            </section>
            <Timeline events={events} />
          </div>
        </div>
      </main>

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
