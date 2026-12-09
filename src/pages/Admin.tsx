// =============================================================
// Admin.tsx — Panel Admin: melihat semua pengajuan, menyetujui atau menolak dengan alasan.
// =============================================================
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AccountLink from "./AccountLink";
import { useFavorites } from "../lib/favorites";
import { clearRole } from "../lib/auth";
import {
  adminApprove,
  adminDeleteSubmission,
  adminListSubmissions,
  adminReject,
  BackendError,
  createSubmission,
  updateSubmission,
  type SubmissionDto,
  type SubmissionStatus,
} from "../lib/api";

// Halaman ini memakai Tailwind, jadi tidak butuh file Admin.css.
const assetPath = "/assets";

const checklistLabels = [
  "Judul dan deskripsi jelas",
  "Tanggal dan jam valid",
  "Lokasi tercantum",
  "Biaya sesuai kategori",
  "Tidak duplikat",
];

const rejectionReasons = [
  "Data tidak lengkap",
  "Duplikat",
  "Tidak sesuai kampus",
];

const font = {
  medium: "font-medium",
  semibold: "font-semibold",
  bold: "font-bold",
  extrabold: "font-extrabold",
};

function StatusPill({ status }: { status: SubmissionStatus }) {
  const colors = {
    Menunggu: "bg-[#ffede3] text-[#a3300b]",
    "Menunggu Pembayaran": "bg-[#e8efff] text-[#2447d6]",
    Disetujui: "bg-[#e3f6ec] text-[#0b6b42]",
    Ditolak: "bg-[#fdeeec] text-[#9b1c12]",
  };

  return (
    <span
      className={`${font.extrabold} inline-flex rounded-full px-[10px] py-[3px] text-[11px] leading-normal ${colors[status]}`}
    >
      {status}
    </span>
  );
}

function Admin() {
  const favorites = useFavorites(); // jumlah favorit sama di semua halaman
  const navigate = useNavigate();
  const [events, setEvents] = useState<SubmissionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [checks, setChecks] = useState([false, false, false, false, false]);
  const [reason, setReason] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Form tambah/edit event oleh admin: form = data isian, editId = null berarti "tambah baru"
  const emptyForm = { title: "", category: "", date: "", time: "", place: "", fee: "", description: "", organizerName: "", organizerPhone: "", posterDataUrl: null as string | null, requirements: "", registrationUrl: "", organizerEmail: "", audience: "", eventMode: "" };
  const [form, setForm] = useState<typeof emptyForm | null>(null);
  const [editId, setEditId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    adminListSubmissions()
      .then((rows) => {
        if (cancelled) return;
        setEvents(rows);
        setSelectedId(rows[0]?.id ?? null);
        setChecks([false, false, false, false, false]);
        setLoading(false);
      })
      .catch((error) => {
        if (cancelled) return;
        // Bukan admin / sesi habis: kembali ke halaman login.
        if (error instanceof BackendError && (error.status === 401 || error.status === 403)) {
          clearRole();
          navigate("/login", { replace: true });
          return;
        }
        setLoadError(error instanceof Error ? error.message : "Gagal memuat data.");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const selected = events.find((event) => event.id === selectedId) ?? null;
  const counts = useMemo(
    () => ({
      Menunggu: events.filter((event) => event.status === "Menunggu").length,
      Bayar: events.filter((event) => event.status === "Menunggu Pembayaran").length,
      Disetujui: events.filter((event) => event.status === "Disetujui").length,
      Ditolak: events.filter((event) => event.status === "Ditolak").length,
    }),
    [events],
  );
  const total = Math.max(events.length, 1);
  const verified = selected?.status === "Disetujui" || selected?.status === "Menunggu Pembayaran";
  const allChecked = checks.every(Boolean);

  function selectEvent(id: number) {
    setSelectedId(id);
    setChecks([false, false, false, false, false]);
    setReason(null);
    setNotice(null);
  }

  async function updateStatus(status: "Disetujui" | "Ditolak") {
    if (!selected || saving || selected.status !== "Menunggu") return;
    if (status === "Disetujui" && !allChecked) return;
    if (status === "Ditolak" && !reason) {
      setNotice("Pilih alasan penolakan terlebih dahulu.");
      return;
    }

    setSaving(true);
    try {
      const updated =
        status === "Disetujui"
          ? await adminApprove(selected.id, checks)
          : await adminReject(selected.id, reason ?? "");
      setEvents((current) =>
        current.map((event) => (event.id === updated.id ? { ...event, ...updated } : event)),
      );
      setNotice(
        status === "Disetujui"
          ? "Pengajuan disetujui. Penyelenggara diminta membayar agar event tayang."
          : `Pengajuan ditolak: ${reason}.`,
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Gagal menyimpan keputusan.");
    } finally {
      setSaving(false);
    }
  }

  // Simpan event dari form admin. Tambah baru langsung berstatus Disetujui (tayang di Beranda).
  async function saveForm() {
    if (!form || saving) return;
    setSaving(true);
    try {
      if (editId === null) {
        const created = await createSubmission({ ...form, plan: "Standar" });
        setEvents((current) => [created, ...current]);
        setSelectedId(created.id);
        setNotice("Event ditambahkan dan langsung tayang.");
      } else {
        const updated = await updateSubmission(editId, form);
        setEvents((current) => current.map((event) => (event.id === editId ? updated : event)));
        setNotice("Event diperbarui.");
      }
      setForm(null);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Gagal menyimpan event.");
    } finally {
      setSaving(false);
    }
  }

  // Hapus event (permanen). Event yang sudah tayang ikut hilang dari Beranda.
  async function removeEvent() {
    if (!selected || saving) return;
    if (!window.confirm(`Hapus "${selected.title}" secara permanen?`)) return;
    setSaving(true);
    try {
      await adminDeleteSubmission(selected.id);
      setEvents((current) => current.filter((event) => event.id !== selected.id));
      setNotice("Event berhasil dihapus.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Gagal menghapus event.");
    } finally {
      setSaving(false);
    }
  }

  const details: [string, string][] = selected
    ? [
        ["Kategori", selected.category],
        ["Waktu", `${selected.date} · ${selected.time}`],
        ["Tempat", selected.place],
        ["Biaya peserta", selected.fee],
        ["Kontak", selected.organizerEmail ?? "-"],
        ["Referensi", selected.reference ?? "-"],
        ["Deskripsi", selected.description ?? "-"], ["Syarat", selected.requirements || "-"], ["Tautan", selected.registrationUrl || "-"], ["Cakupan", selected.audience || "-"], ["Metode", selected.eventMode || "-"], ["WhatsApp", selected.organizerPhone || "-"],
      ]
    : [];

  return (
    <div className="min-h-dvh bg-[#f5f6fa] text-[#0e1b3d]">
      <header className="sticky top-0 z-50 bg-[#0e1b3d]">
        <nav
          aria-label="Navigasi utama"
          className="mx-auto flex h-[84px] w-full max-w-[1200px] items-center justify-between px-5 xl:px-0"
        >
          <Link
            to="/"
            className="flex items-center gap-[10px]"
            aria-label="wikiwave beranda"
          >
            <img
              src={`${assetPath}/asset23.svg`}
              alt=""
              width="32"
              height="32"
            />
            <span
              className={`${font.extrabold} text-[22px] tracking-[-0.6px] text-white`}
            >
              wikiwave
            </span>
          </Link>

          <div
            className={`${font.semibold} hidden items-center gap-1 text-[15px] lg:flex`}
          >
            {[["Beranda", "/"], ["Kategori", "/#events"]].map(([item, href]) => (
              <Link
                key={item}
                to={href}
                className="rounded-lg px-[14px] py-3 text-[#c5cde8] transition-colors hover:bg-white/10 hover:text-white"
              >
                {item}
              </Link>
            ))}
            <Link
              to="/jadwalku"
              className="flex items-center gap-2 rounded-lg px-[14px] py-3 text-[#c5cde8] transition-colors hover:bg-white/10 hover:text-white"
            >
              Favorit
              <span
                className={`${font.extrabold} flex size-[22px] items-center justify-center rounded-full bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] text-[12px] text-white`}
              >
                {favorites.ids.length}
              </span>
            </Link>
            <Link to="/admin" aria-current="page" className="px-[14px] py-3 text-white">
              Panel Admin
            </Link>
                        <Link
              to="/ajukan"
              className={`${font.bold} ml-1 flex h-11 items-center gap-[9px] rounded-xl bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] px-4 text-white transition-transform hover:-translate-y-0.5`}
            >
              Ajukan Event
              <span className="flex size-6 items-center justify-center rounded-full bg-[#d27eff]">
                <img
                  src={`${assetPath}/asset7.svg`}
                  alt=""
                  width="14"
                  height="14"
                />
              </span>
            </Link>
              <AccountLink />
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <span
              className={`${font.bold} rounded-lg bg-white/10 px-3 py-2 text-sm text-white`}
            >
              Panel Admin
            </span>
                      </div>
        </nav>
      </header>

      <main
        id="admin"
        className="mx-auto w-full max-w-[1200px] px-5 pb-24 pt-12 xl:px-0"
      >
        <div className="mb-7">
          <p
            className={`${font.extrabold} mb-[10px] text-[13px] tracking-[1px] text-[#2447d6]`}
          >
            ADMIN
          </p>
          <h1
            className={`${font.extrabold} text-[40px] leading-[1.05] tracking-[-2.2px] sm:text-[56px] sm:leading-[58px]`}
          >
            Dashboard Verifikasi
          </h1>
          <button
            type="button"
            onClick={() => { setEditId(null); setForm(emptyForm); }}
            className={`${font.bold} mt-5 h-11 rounded-xl bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] px-5 text-[14px] text-white`}
          >
            + Tambah event
          </button>
        </div>

        {loadError && (
          <p
            role="alert"
            className={`${font.semibold} mb-6 rounded-xl bg-[#fdeeec] px-4 py-3 text-[14px] text-[#9b1c12]`}
          >
            {loadError}
          </p>
        )}

        <section
          aria-label="Ringkasan pengajuan"
          className="grid grid-cols-2 gap-4 lg:grid-cols-4"
        >
          {[
            ["Total pengajuan", events.length, "text-[#0e1b3d]"],
            [
              "Menunggu",
              counts.Menunggu,
              "bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] bg-clip-text text-transparent",
            ],
            ["Disetujui", counts.Disetujui, "text-[#0b6b42]"],
            ["Ditolak", counts.Ditolak, "text-[#9b1c12]"],
          ].map(([label, value, color]) => (
            <article
              key={String(label)}
              className="rounded-[20px] border border-[#e3e6ef] bg-white p-[22px]"
            >
              <p className={`${font.bold} text-[13px] text-[#55607f]`}>
                {label}
              </p>
              <p
                className={`${font.extrabold} mt-1 text-[44px] leading-[46px] tracking-[-1.5px] ${color}`}
              >
                {value}
              </p>
            </article>
          ))}
        </section>

        <section className="mt-7 rounded-[20px] border border-[#e3e6ef] bg-white px-6 py-5">
          <h2 className={`${font.extrabold} text-[15px]`}>
            Komposisi status pengajuan
          </h2>
          <div
            className="mt-3 flex h-4 overflow-hidden rounded-full bg-[#eef0f6]"
            aria-label={`${counts.Menunggu} menunggu, ${counts.Disetujui} disetujui, ${counts.Ditolak} ditolak`}
          >
            <div
              className="bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] transition-[width]"
              style={{ width: `${(counts.Menunggu / total) * 100}%` }}
            />
            <div
              className="bg-[#2447d6] transition-[width]"
              style={{ width: `${(counts.Bayar / total) * 100}%` }}
            />
            <div
              className="bg-[#0b6b42] transition-[width]"
              style={{ width: `${(counts.Disetujui / total) * 100}%` }}
            />
            <div
              className="bg-[#c23b2e] transition-[width]"
              style={{ width: `${(counts.Ditolak / total) * 100}%` }}
            />
          </div>
          <div
            className={`${font.semibold} mt-3 flex flex-wrap gap-5 text-[13px] text-[#55607f]`}
          >
            {[
              ["asset26.svg", "Menunggu"],
              ["asset26.svg", "Menunggu Pembayaran"],
              ["asset19.svg", "Disetujui"],
              ["asset10.svg", "Ditolak"],
            ].map(([icon, label]) => (
              <span key={label} className="flex items-center gap-2">
                <img
                  src={`${assetPath}/${icon}`}
                  alt=""
                  width="10"
                  height="10"
                />
                {label}
              </span>
            ))}
          </div>
        </section>

        <div className="mt-7 grid items-start gap-7 lg:grid-cols-[minmax(0,704px)_minmax(360px,468px)]">
          <section className="overflow-x-auto rounded-[24px] border border-[#e3e6ef] bg-white">
            <div className="min-w-[704px]">
              <div
                className={`${font.extrabold} grid grid-cols-[250px_150px_110px_120px] gap-3 bg-[#f8f9fc] px-6 py-4 text-[11px] tracking-[0.8px] text-[#55607f]`}
              >
                <span>JUDUL EVENT</span>
                <span>PENYELENGGARA</span>
                <span>PAKET</span>
                <span>STATUS</span>
              </div>
              {loading && (
                <p className={`${font.medium} border-t border-[#e3e6ef] px-6 py-6 text-[14px] text-[#55607f]`}>
                  Memuat pengajuan…
                </p>
              )}
              {!loading && !events.length && !loadError && (
                <p className={`${font.medium} border-t border-[#e3e6ef] px-6 py-6 text-[14px] text-[#55607f]`}>
                  Belum ada pengajuan masuk.
                </p>
              )}
              {events.map((event) => (
                <button
                  key={event.id}
                  type="button"
                  onClick={() => selectEvent(event.id)}
                  aria-pressed={selectedId === event.id}
                  className={`grid w-full grid-cols-[250px_150px_110px_120px] items-center gap-3 border-t border-[#e3e6ef] px-6 py-4 text-left transition-colors hover:bg-[#f8f9fc] ${
                    selectedId === event.id ? "bg-[#f1f4ff]" : "bg-white"
                  }`}
                >
                  <span
                    className={`${font.bold} text-[14px] leading-5 text-[#0e1b3d]`}
                  >
                    {event.title}
                  </span>
                  <span
                    className={`${font.medium} text-[13px] leading-[19px] text-[#55607f]`}
                  >
                    {event.organizerName}
                  </span>
                  <span
                    className={`${font.semibold} text-[13px] text-[#0e1b3d]`}
                  >
                    {event.plan}
                  </span>
                  <span>
                    <StatusPill status={event.status} />
                  </span>
                </button>
              ))}
            </div>
          </section>

          <aside className="rounded-[24px] border border-[#e3e6ef] bg-white p-[26px]">
            <h2
              className={`${font.extrabold} text-[20px] tracking-[-0.4px]`}
            >
              Tinjau pengajuan
            </h2>

            {!selected ? (
              <p
                className={`${font.medium} mt-3 text-[14px] leading-[21px] text-[#55607f]`}
              >
                Pilih satu pengajuan di tabel untuk ditinjau.
              </p>
            ) : (
              <>
                <p
                  className={`${font.medium} mt-3 text-[14px] leading-[21px] text-[#55607f]`}
                >
                  {selected.title} · {selected.organizerName}
                </p>

                <dl className="mt-3 rounded-[14px] bg-[#f8f9fc] px-4 py-3">
                  {details.map(([term, detail]) => (
                    <div
                      key={term}
                      className="flex items-start justify-between gap-4 py-1 text-[13px]"
                    >
                      <dt className={`${font.medium} shrink-0 text-[#55607f]`}>{term}</dt>
                      <dd className={`${font.bold} text-right break-all whitespace-pre-wrap`}>{detail}</dd>
                    </div>
                  ))}
                </dl>

                {selected.posterDataUrl && (
                  <div className="mt-4">
                    <h3 className={`${font.extrabold} mb-2 text-[11px] tracking-[1px] text-[#55607f]`}>POSTER EVENT</h3>
                    <img src={selected.posterDataUrl} alt={`Poster ${selected.title}`} className="max-h-72 w-full rounded-xl border border-[#e3e6ef] object-contain" />
                  </div>
                )}

                {selected.status === "Ditolak" && selected.rejectReason && (
                  <p
                    className={`${font.semibold} mt-3 rounded-xl bg-[#fdeeec] px-3 py-2 text-[12px] text-[#9b1c12]`}
                  >
                    Alasan penolakan: {selected.rejectReason}
                  </p>
                )}

                <div className="mt-4 flex gap-[10px] rounded-[14px] border border-[#ffb591] bg-[#fff3ec] px-[14px] py-3">
                  <img
                    src={`${assetPath}/asset18.svg`}
                    alt=""
                    width="20"
                    height="20"
                    className="shrink-0"
                  />
                  <p
                    className={`${font.semibold} text-[13px] leading-[19px] text-[#7a2208]`}
                  >
                    Periksa dulu apakah ada event dengan judul dan tanggal yang sama sebelum menyetujui.
                  </p>
                </div>

                <h3
                  className={`${font.extrabold} mt-4 text-[11px] tracking-[1px] text-[#55607f]`}
                >
                  CHECKLIST VERIFIKASI
                </h3>
                <div className="mt-1">
                  {checklistLabels.map((label, index) => (
                    <label
                      key={label}
                      className={`${font.semibold} flex cursor-pointer items-center gap-3 py-[10px] text-[14px]`}
                    >
                      <input
                        type="checkbox"
                        checked={verified || (selected.status === "Menunggu" && checks[index])}
                        disabled={selected.status !== "Menunggu"}
                        onChange={() =>
                          setChecks((current) =>
                            current.map((value, itemIndex) =>
                              itemIndex === index ? !value : value,
                            ),
                          )
                        }
                        className="peer sr-only"
                      />
                      <span className="flex size-[22px] shrink-0 items-center justify-center rounded-md border-[1.5px] border-[#b8bfd6] bg-white transition-colors peer-checked:border-[#0e1b3d] peer-checked:bg-[#0e1b3d] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#2447d6]">
                        {(verified || (selected.status === "Menunggu" && checks[index])) && (
                          <img
                            src={`${assetPath}/asset29.svg`}
                            alt=""
                            width="14"
                            height="14"
                          />
                        )}
                      </span>
                      {label}
                    </label>
                  ))}
                </div>

                <p
                  className={`${font.medium} mt-1 text-[13px] text-[#55607f]`}
                >
                  {verified ? "Event sudah diverifikasi." : selected.status === "Menunggu" ? "Setujui aktif setelah kelima poin dicentang." : "Pengajuan sudah diproses."}
                </p>
                <div className="mt-4 grid grid-cols-2 gap-[10px]">
                  <button
                    type="button"
                    disabled={!allChecked || saving || selected.status !== "Menunggu"}
                    onClick={() => updateStatus("Disetujui")}
                    className={`${font.extrabold} h-12 rounded-xl bg-[#0b6b42] text-[14px] text-white transition-colors hover:bg-[#085535] disabled:cursor-not-allowed disabled:bg-[#c9cfe0]`}
                  >
                    {saving ? "Menyimpan…" : selected.status === "Menunggu" ? "Setujui" : "Sudah diproses"}
                  </button>
                  <button
                    type="button"
                    disabled={saving || selected.status !== "Menunggu"}
                    onClick={() => updateStatus("Ditolak")}
                    className={`${font.extrabold} h-12 rounded-xl border border-[#f2c2bd] bg-[#fdeeec] text-[14px] text-[#9b1c12] transition-colors hover:bg-[#f9deda] disabled:cursor-not-allowed disabled:opacity-60`}
                  >
                    Tolak
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditId(selected.id);
                    setForm({ title: selected.title, category: selected.category, date: selected.date, time: selected.time, place: selected.place, fee: selected.fee, description: selected.description ?? "", organizerName: selected.organizerName, organizerPhone: selected.organizerPhone ?? "", posterDataUrl: selected.posterDataUrl ?? null, requirements: selected.requirements ?? "", registrationUrl: selected.registrationUrl ?? "", organizerEmail: selected.organizerEmail ?? "", audience: selected.audience ?? "", eventMode: selected.eventMode ?? "" });
                  }}
                  className={`${font.bold} mt-[10px] h-11 w-full rounded-xl border border-[#d5daea] bg-white text-[14px] hover:border-[#2447d6]`}
                >
                  Edit event
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={removeEvent}
                  className={`${font.bold} mt-[10px] h-11 w-full rounded-xl border border-[#d5daea] bg-white text-[14px] text-[#9b1c12] transition-colors hover:border-[#9b1c12] disabled:opacity-60`}
                >
                  Hapus event
                </button>

                <h3
                  className={`${font.extrabold} mt-4 text-[11px] tracking-[1px] text-[#55607f]`}
                >
                  ALASAN PENOLAKAN
                </h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {rejectionReasons.map((item) => (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={reason === item}
                      onClick={() => {
                        setReason(reason === item ? null : item);
                        setNotice(null);
                      }}
                      className={`${font.bold} rounded-full border px-3 py-[7px] text-[12px] transition-colors ${
                        reason === item
                          ? "border-[#9b1c12] bg-[#fdeeec] text-[#9b1c12]"
                          : "border-[#d5daea] text-[#2b3558] hover:border-[#8e5bf6]"
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </>
            )}

            {notice && (
              <p
                role="status"
                className={`${font.semibold} mt-4 rounded-xl bg-[#f1f4ff] px-3 py-2 text-[12px] text-[#2447d6]`}
              >
                {notice}
              </p>
            )}
          </aside>
        </div>
      </main>

      {/* ===== Modal tambah / edit event (Admin) ===== */}
      {form && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" onMouseDown={() => setForm(null)}>
          <div role="dialog" aria-modal="true" className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6" onMouseDown={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-extrabold">{editId === null ? "Tambah event" : "Edit event"}</h2>
            {(
              [
                ["title", "Judul"], ["category", "Kategori (Seminar, Workshop, Lomba, Bazar, Kuliah Umum)"],
                ["date", "Tanggal (contoh: Sab, 19 Des 2026)"], ["time", "Jam (contoh: 13.00 – 16.00)"],
                ["requirements", "Syarat pendaftaran"], ["registrationUrl", "Tautan pendaftaran"], ["organizerEmail", "Email publik"], ["audience", "Cakupan peserta"], ["eventMode", "Metode pelaksanaan"], ["place", "Tempat"], ["fee", "Biaya"], ["organizerName", "Penyelenggara"], ["organizerPhone", "Nomor WhatsApp contact person"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="mt-3 block text-sm font-semibold">
                {label}
                <input value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className="mt-1 h-11 w-full rounded-xl border border-[#d5daea] px-3 font-normal" />
              </label>
            ))}
            <label className="mt-3 block text-sm font-semibold">
              Deskripsi
              <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={4} className="mt-1 w-full rounded-xl border border-[#d5daea] p-3 font-normal" />
            </label>
            <label className="mt-3 block text-sm font-semibold">
              Poster / gambar event
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  if (file.size > 5 * 1024 * 1024) {
                    setNotice("Ukuran poster maksimal 5 MB.");
                    event.target.value = "";
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = () => setForm((current) => current ? { ...current, posterDataUrl: String(reader.result) } : current);
                  reader.readAsDataURL(file);
                }}
                className="mt-1 block w-full font-normal"
              />
              {form.posterDataUrl && <img src={form.posterDataUrl} alt="Preview poster event" className="mt-3 max-h-56 w-full rounded-xl object-contain" />}
            </label>
            <div className="mt-5 flex justify-end gap-2.5">
              <button type="button" onClick={() => setForm(null)} className="h-11 rounded-xl border border-[#d5daea] px-5 text-sm font-bold">Batal</button>
              <button type="button" disabled={saving} onClick={saveForm} className="h-11 rounded-xl bg-[#0e1b3d] px-5 text-sm font-extrabold text-white disabled:opacity-60">{saving ? "Menyimpan…" : "Simpan"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Admin;
