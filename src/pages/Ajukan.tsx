// =============================================================
// Ajukan.tsx — Ajukan Event (Penyelenggara): form -> tinjau -> bayar -> selesai, plus riwayat "Pengajuan Saya".
// =============================================================
import { useEffect, useMemo, useState, type ChangeEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import AccountLink, { PengajuanLink } from "./AccountLink";
import { useFavorites } from "../lib/favorites";
import { QRCodeSVG } from 'qrcode.react'
import {
  cancelPayment,
  createPayment,
  formatRupiah,
  getPayment,
  makeOrderId,
  simulatePayment,
  type Payment,
  type PaymentMethodCode,
} from '../lib/paymentApi'
import { createSubmission, deleteSubmission, mySubmissions, paySubmission, updateSubmission, type SubmissionDto } from '../lib/api'


const assets = '/assets'

const toItem = (s: SubmissionDto) => ({
  id: s.reference ?? String(s.id),
  status: s.status,
  poster: s.title.slice(0, 14),
  posterColor: '#2447d6',
  title: s.title,
  meta: `${s.plan} · ${s.status}`,
  note: s.rejectReason ? `Alasan admin: ${s.rejectReason}` : undefined,
  raw: s, // data lengkap dari database, dipakai saat edit/hapus
})

type FormData = {
  title: string
  category: string
  fee: string
  date: string
  time: string
  place: string
  description: string
  requirements: string
  registrationUrl: string
  audience: string
  eventMode: string
  customerName: string
  customerEmail: string
  customerPhone: string
}

type PaymentMethodOption = {
  id: PaymentMethodCode
  label: string
  chip: string
  feeLabel: string
  category: 'QRIS' | 'VIRTUAL ACCOUNT' | 'E-WALLET'
}

const initialForm: FormData = {
  title: '',
  category: '',
  fee: '',
  date: '',
  time: '',
  place: '',
  description: '',
  requirements: '',
  registrationUrl: '',
  audience: '',
  eventMode: '',

  customerName: '',
  customerEmail: '',
  customerPhone: '',
}

const nextSteps = [
  ['Verifikasi admin', 'Estimasi 1×24 jam kerja.'],
  ['Pembayaran paket', 'Bayar lewat Pengajuan Saya setelah disetujui admin.'],
  ['Tayang di Beranda', 'Event tayang setelah pembayaran lunas.'],
]

const paymentMethods: PaymentMethodOption[] = [
  { id: 'qris', label: 'QRIS (semua e-wallet & m-banking)', chip: 'QRI', feeLabel: '0,7%', category: 'QRIS' },
  { id: 'va_bca', label: 'BCA Virtual Account', chip: 'BCA', feeLabel: 'Rp 4.000', category: 'VIRTUAL ACCOUNT' },
  { id: 'va_mandiri', label: 'Mandiri Virtual Account', chip: 'MAN', feeLabel: 'Rp 4.000', category: 'VIRTUAL ACCOUNT' },
  { id: 'va_bni', label: 'BNI Virtual Account', chip: 'BNI', feeLabel: 'Rp 4.000', category: 'VIRTUAL ACCOUNT' },
  { id: 'va_bri', label: 'BRI Virtual Account', chip: 'BRI', feeLabel: 'Rp 4.000', category: 'VIRTUAL ACCOUNT' },
  { id: 'ewallet_ovo', label: 'OVO', chip: 'OVO', feeLabel: '1,5%', category: 'E-WALLET' },
  { id: 'ewallet_dana', label: 'DANA', chip: 'DAN', feeLabel: '1,5%', category: 'E-WALLET' },
  { id: 'ewallet_shopeepay', label: 'ShopeePay', chip: 'SHP', feeLabel: '2%', category: 'E-WALLET' },
]

function CheckIcon() {
  return <img src={`${assets}/asset29.svg`} className="size-3.5" alt="" />
}

function Field({
  label,
  name,
  value,
  onChange,
  multiline = false,
  muted = false,
  placeholder,
}: {
  label: string
  name: keyof FormData
  value: string
  onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void
  multiline?: boolean
  muted?: boolean
  placeholder?: string
}) {
  const textColor = muted ? 'text-[#55607f]' : 'text-[#0e1b3d]'
  const className = `w-full rounded-xl border border-[#d5daea] bg-white px-4 text-[15px] font-medium ${textColor} placeholder:text-[#9299ad] placeholder:font-normal outline-none transition focus:border-[#2447d6] focus:ring-3 focus:ring-[#2447d6]/10`

  return (
    <label className="flex min-w-0 flex-1 flex-col gap-2">
      <span className="font-bold text-[13px] text-[#2b3558]">{label}</span>
      {multiline ? (
        <textarea
          className={`${className} h-[92px] resize-none py-4 leading-6`}
          name={name}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
        />
      ) : (
        <input
          className={`${className} h-[52px]`}
          name={name}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
        />
      )}
    </label>
  )
}

function Step({
  number,
  children,
  active = false,
  completed = false,
}: {
  number: number
  children: ReactNode
  active?: boolean
  completed?: boolean
}) {
  return (
    <div
      className={`flex min-w-0 flex-1 items-center gap-3 rounded-[14px] border px-4 py-3 transition ${
        active
          ? 'border-[#0e1b3d] bg-[#0e1b3d] text-white'
          : completed
            ? 'border-[#e3e6ef] bg-white text-[#0e1b3d]'
            : 'border-[#e3e6ef] bg-white text-[#55607f]'
      }`}
    >
      <span
        className={`flex size-7 shrink-0 items-center justify-center rounded-full font-extrabold text-[13px] ${
          active
            ? 'bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] text-white'
            : completed
              ? 'bg-[#0b6b42] text-white'
              : 'bg-[#eef0f6]'
        }`}
      >
        {completed ? <CheckIcon /> : number}
      </span>
      <span className="truncate font-bold text-[15px]">{children}</span>
    </div>
  )
}

function StatusItem({
  title,
  description,
  complete,
  number,
  last = false,
}: {
  title: string
  description: string
  complete: boolean
  number: number
  last?: boolean
}) {
  return (
    <div className="flex w-full items-start gap-3.5">
      <div className="flex w-7 shrink-0 flex-col items-center">
        <span
          className={`flex size-7 items-center justify-center rounded-full ${
            complete ? 'bg-[#0b6b42]' : 'bg-[#eef0f6] font-extrabold text-[12px] text-[#55607f]'
          }`}
        >
          {complete ? <CheckIcon /> : number}
        </span>
        {!last && <span className={`h-7 w-0.5 ${complete ? 'bg-[#0b6b42]' : 'bg-[#d5daea]'}`} />}
      </div>
      <div className="min-w-0 pt-0.5">
        <p className="font-extrabold text-[15px] text-[#0e1b3d]">{title}</p>
        <p className="font-medium text-[13px] leading-normal text-[#55607f]">{description}</p>
      </div>
    </div>
  )
}

function PaymentTimer({ expiresAt }: { expiresAt?: string }) {
  const calculateRemaining = () => {
    if (!expiresAt) return 24 * 3600
    const diff = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)
    return Math.max(0, diff)
  }

  const [seconds, setSeconds] = useState<number>(calculateRemaining)

  useEffect(() => {
    setSeconds(calculateRemaining())
    const timer = window.setInterval(() => {
      setSeconds(calculateRemaining())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [expiresAt])

  const formattedTime = useMemo(() => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const remainingSeconds = seconds % 60
    return [hours, minutes, remainingSeconds].map((v) => String(v).padStart(2, '0')).join(':')
  }, [seconds])

  return (
    <div className="inline-flex items-center gap-2 rounded-full bg-[#ffede3] px-3.5 py-1.5 text-[#a3300b]">
      <img src={`${assets}/asset38.svg`} className="size-4" alt="" />
      <strong className="font-extrabold text-[13px]">
        {seconds > 0 ? `Bayar sebelum ${formattedTime}` : 'Waktu pembayaran habis'}
      </strong>
    </div>
  )
}

export default function Ajukan() {
  const navigate = useNavigate()

  // State Alur Halaman: form -> review -> payment -> done -> my_submissions -> verification_preview
  const [stepMode, setStepMode] = useState<
    'form' | 'review' | 'payment' | 'done' | 'my_submissions' | 'verification_preview'
  >('form')
  const [form, setForm] = useState(initialForm)
  const [posterDataUrl, setPosterDataUrl] = useState<string | null>(null)
  const [plan, setPlan] = useState<'standard' | 'featured'>('standard')
  const [saved, setSaved] = useState(false)
  const favorites = useFavorites() // jumlah favorit sama di semua halaman
  const [agreed, setAgreed] = useState(true)
  const [selectedPayment, setSelectedPayment] = useState<PaymentMethodCode>('qris')
  const [menuOpen, setMenuOpen] = useState(false)
  const [toast, setToast] = useState('')

  // State Data Tagihan API (dari paymentApi.ts)
  const [paymentData, setPaymentData] = useState<Payment | null>(null)
  const [paymentLoading, setPaymentLoading] = useState(false)
  const [simulatingPay, setSimulatingPay] = useState(false)

  // State Riwayat Pengajuan Saya (Frame 4e)
  const [submissionFilter, setSubmissionFilter] = useState<'Semua' | SubmissionDto['status']>('Semua')
  const [submissionsList, setSubmissionsList] = useState<
    Array<{
      id: string
      status: SubmissionDto['status']
      poster: string
      posterColor: string
      title: string
      meta: string
      note?: string
      raw: SubmissionDto
    }>
  >([])
  // Pengajuan yang sedang diedit (null = tidak ada)
  const [editing, setEditing] = useState<SubmissionDto | null>(null)
  // Pengajuan yang sudah disetujui admin dan sedang dibayar (null = pengajuan baru)
  const [payTarget, setPayTarget] = useState<SubmissionDto | null>(null)
  const [lastRef, setLastRef] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Simpan hasil edit -> status kembali "Menunggu"
  const saveEdit = async () => {
    if (!editing) return
    try {
      const updated = await updateSubmission(editing.id, editing)
      setSubmissionsList((prev) => prev.map((item) => (item.raw.id === updated.id ? toItem(updated) : item)))
      setEditing(null)
      notify('Perubahan disimpan. Event menunggu verifikasi ulang admin.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Gagal menyimpan perubahan.')
    }
  }

  // Hapus event milik sendiri (permanen)
  const removeOwn = async (item: SubmissionDto) => {
    if (!window.confirm(`Hapus "${item.title}" secara permanen?`)) return
    try {
      await deleteSubmission(item.id)
      setSubmissionsList((prev) => prev.filter((x) => x.raw.id !== item.id))
      notify('Event dihapus.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Gagal menghapus event.')
    }
  }

  const packagePrice = plan === 'featured' ? 50000 : 25000
  const paid = paymentData?.status === 'paid'

  const notify = (message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(''), 3500)
  }

  const { search } = useLocation()
  useEffect(() => {
    if (new URLSearchParams(search).get('view') === 'saya') setStepMode('my_submissions')
  }, [search])

  // Ambil status terbaru dari database, diulang tiap 5 detik
  useEffect(() => {
    const load = () =>
      mySubmissions()
        .then((rows) => setSubmissionsList(rows.map(toItem)))
        .catch(() => {})
    load()
    const timer = window.setInterval(load, 5000)
    return () => window.clearInterval(timer)
  }, [stepMode])

  // Kirim pengajuan baru TANPA bayar: menunggu verifikasi admin dulu (sesuai flowchart)
  const submitForVerification = async () => {
    if (submitting) return
    setSubmitting(true)
    try {
      const saved = await createSubmission({
        title: form.title,
        category: form.category,
        fee: form.fee,
        date: form.date,
        time: form.time,
        place: form.place,
        description: form.description,
        organizerEmail: form.customerEmail,
        requirements: form.requirements,
        registrationUrl: form.registrationUrl,
        audience: form.audience,
        eventMode: form.eventMode,

        organizerName: form.customerName,
        organizerPhone: form.customerPhone,
        plan: plan === 'featured' ? 'Featured' : 'Standar',
        posterDataUrl,
      })
      setSubmissionsList((prev) => [toItem(saved), ...prev.filter((item) => item.raw.id !== saved.id)])
      setLastRef(saved.reference ?? '')
      setStepMode('done')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Pengajuan gagal dikirim.')
    } finally {
      setSubmitting(false)
    }
  }

  // Mulai membayar pengajuan yang SUDAH disetujui admin (dari daftar Pengajuan Saya)
  const startPayment = (item: SubmissionDto) => {
    setPayTarget(item)
    setPlan(item.plan === 'Featured' ? 'featured' : 'standard')
    setForm((prev) => ({
      ...prev,
      title: item.title,
      category: item.category,
      fee: item.fee,
      date: item.date,
      time: item.time,
      place: item.place,
      description: item.description ?? '',
      customerEmail: item.organizerEmail ?? '',
      requirements: item.requirements ?? '',
      registrationUrl: item.registrationUrl ?? '',
      audience: item.audience ?? '',
      eventMode: item.eventMode ?? '',

      customerName: item.organizerName,
      customerPhone: item.organizerPhone ?? prev.customerPhone,
    }))
    setPosterDataUrl(item.posterDataUrl ?? null)
    setPaymentData(null)
    setStepMode('review')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Pembayaran lunas -> tandai pengajuan terbayar di database (event tayang)
  const finalizePaidSubmission = async (latestPayment: Payment) => {
    if (!payTarget) return
    try {
      const saved = await paySubmission(payTarget.id, latestPayment.reference)
      setSubmissionsList((prev) => prev.map((item) => (item.raw.id === saved.id ? toItem(saved) : item)))
      setPayTarget(null)
      setStepMode('my_submissions')
      notify('Pembayaran terkonfirmasi! Event terverifikasi dan tayang di Beranda.')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Pembayaran gagal dicatat.')
    }
  }

  // Polling status tagihan tiap 4 detik selama masih pending
  useEffect(() => {
    if (stepMode !== 'payment' || !paymentData || paymentData.status !== 'pending') return

    const interval = window.setInterval(async () => {
      try {
        const latest = await getPayment(paymentData.reference)
        setPaymentData(latest)
        if (latest.status === 'paid') {
          finalizePaidSubmission(latest)
        }
      } catch {
        // Abaikan error sementara saat polling
      }
    }, 4000)

    return () => window.clearInterval(interval)
  }, [stepMode, paymentData])

  // Membuat tagihan baru via paymentApi.ts (otomatis membatalkan tagihan pending sebelumnya)
  const createPaymentInvoice = async (methodCode: PaymentMethodCode) => {
    setPaymentLoading(true)
    try {
      // Batalkan tagihan pending sebelumnya agar tidak menumpuk di server
      if (paymentData && paymentData.status === 'pending') {
        try {
          await cancelPayment(paymentData.reference)
        } catch {
          // Lanjutkan membuat tagihan baru meski pembatalan gagal/sudah kedaluwarsa
        }
      }

      const result = await createPayment({
        order_id: makeOrderId(`WKW-${plan.toUpperCase()}`),
        amount: packagePrice,
        method: methodCode,
        description: `Paket ${plan === 'featured' ? 'Featured' : 'Standar'} - ${form.title}`,
        customer: {
          name: form.customerName || 'Penyelenggara Wikiwave',
          email: form.customerEmail || 'panitia@wikiwave.id',
          phone: form.customerPhone || '081234567890',
        },
        metadata: {
          event_title: form.title,
          category: form.category,
          plan,
        },
      })

      setPaymentData(result)
      setStepMode('payment')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal membuat tagihan pembayaran.'
      notify(msg)
    } finally {
      setPaymentLoading(false)
    }
  }

  // Simulasi pembayaran menjadi 'paid' via paymentApi.ts
  const handleSimulatePayment = async () => {
    if (!paymentData || paymentData.status !== 'pending') return
    setSimulatingPay(true)
    try {
      const updated = await simulatePayment(paymentData.reference, 'paid')
      setPaymentData(updated)
      finalizePaidSubmission(updated)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Simulasi pembayaran gagal.'
      notify(msg)
    } finally {
      setSimulatingPay(false)
    }
  }

  const updateForm = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  const posterTitle = form.title.replace(/^Workshop\s+/i, '') || 'Judul event'
  const selectedMethod =
    paymentMethods.find((method) => method.id === selectedPayment) ?? paymentMethods[0]

  const reviewDetails = [
    ['Judul', form.title || '-'],
    ['Kategori', form.category || '-'],
    ['Tanggal', `${form.date || '-'} · ${form.time || '-'}`],
    ['Tempat', form.place || '-'],
    ['Biaya peserta', form.fee || 'Gratis'],
    ['Penyelenggara', `${form.customerName} (${form.customerPhone})`],
  ]

  const paymentInstructions =
    selectedPayment === 'qris'
      ? [
          'Buka aplikasi e-wallet atau m-banking',
          'Pilih menu Scan QR dan arahkan ke kode',
          'Periksa nominal, lalu konfirmasi',
          'Klik tombol "Bayar Sekarang" di sebelah kanan untuk simulasi pembayaran',
        ]
      : selectedPayment.startsWith('va_')
        ? [
            `Buka m-banking atau ATM ${selectedMethod.chip}`,
            'Pilih menu Transfer > Virtual Account',
            'Masukkan nomor Virtual Account yang tertera di atas',
            'Klik tombol "Bayar Sekarang" di sebelah kanan untuk simulasi pembayaran',
          ]
        : [
            `Pastikan nomor HP (${form.customerPhone}) terdaftar di ${selectedMethod.label}`,
            `Buka aplikasi ${selectedMethod.label} atau gunakan tautan pembayaran`,
            'Periksa detail tagihan lalu masukkan PIN',
            'Klik tombol "Bayar Sekarang" di sebelah kanan untuk simulasi pembayaran',
          ]

  return (
    <div className="min-h-dvh bg-[#f5f6fa] text-[#0e1b3d]">
      {/* NAVBAR */}
      <header className="sticky top-0 z-50 bg-[#0e1b3d]">
        <div className="mx-auto flex h-[84px] max-w-[1200px] items-center justify-between px-5 xl:px-0">
          <Link
            to="/"
            className="flex items-center gap-2.5"
            aria-label="Wikiwave, beranda"
          >
            <img src={`${assets}/asset35.svg`} className="size-8" alt="" />
            <span className="font-extrabold text-[22px] tracking-[-0.6px] text-white">wikiwave</span>
          </Link>

          {/* Tombol Hamburger Mobile */}
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-label="Buka menu navigasi"
            className="flex size-10 flex-col items-center justify-center gap-1.5 rounded-lg text-white hover:bg-white/10 md:hidden"
          >
            <span className="h-0.5 w-5 rounded-full bg-white" />
            <span className="h-0.5 w-5 rounded-full bg-white" />
            <span className="h-0.5 w-5 rounded-full bg-white" />
          </button>

          {/* Menu Navigasi */}
          <nav
            aria-label="Navigasi utama"
            className={`${
              menuOpen
                ? 'absolute inset-x-0 top-[84px] z-50 flex flex-col gap-2 border-t border-white/10 bg-[#0e1b3d] p-5 shadow-xl'
                : 'hidden'
            } md:static md:flex md:flex-row md:items-center md:gap-1 md:border-none md:bg-transparent md:p-0 md:shadow-none`}
          >
            <Link
              to="/"
              onClick={() => setMenuOpen(false)}
              className="flex h-11 items-center px-3.5 font-semibold text-[15px] text-[#c5cde8] transition hover:text-white"
            >
              Beranda
            </Link>
            <Link
              to="/#events"
              onClick={() => setMenuOpen(false)}
              className="flex h-11 items-center px-3.5 font-semibold text-[15px] text-[#c5cde8] transition hover:text-white"
            >
              Kategori
            </Link>
            <Link
              to="/jadwalku"
              onClick={() => setMenuOpen(false)}
              className="flex h-11 items-center gap-2 px-3.5 font-semibold text-[15px] text-[#c5cde8] transition hover:text-white"
            >
              Favorit
              <span className="flex size-[22px] items-center justify-center rounded-full bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] font-extrabold text-xs text-white">
                {favorites.ids.length}
              </span>
            </Link>
            {/* Pengajuan: di samping Favorit, khusus Penyelenggara */}
            <PengajuanLink className="flex h-11 items-center px-3.5 text-[15px] text-[#c5cde8] hover:text-white" />

            <Link
              to="/ajukan"
              onClick={() => {
                setMenuOpen(false)
                setStepMode('form')
              }}
              aria-current="page"
              className="mt-2 flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] pl-4 pr-[21px] font-bold text-[15px] text-white shadow-sm transition hover:brightness-105 md:ml-1 md:mt-0"
            >
              Ajukan Event
              <span className="flex size-6 items-center justify-center rounded-full bg-[#d27eff]">
                <img src={`${assets}/asset7.svg`} className="size-3.5" alt="" />
              </span>
            </Link>
              <AccountLink />
          </nav>
        </div>
      </header>

      <main id="main" className="mx-auto max-w-[1200px] px-5 pb-24 pt-12 xl:px-0">
        {/* JUDUL HALAMAN */}
        {stepMode !== 'done' && (
          <section className="mb-7">
            <p className="font-extrabold text-[13px] tracking-[1px] text-[#2447d6]">
              {stepMode === 'verification_preview' ? 'NOTIFIKASI EMAIL' : 'PENYELENGGARA'}
            </p>
            <h1 className="mt-2.5 font-extrabold text-[42px] leading-[1.04] tracking-[-2.2px] sm:text-[56px]">
              {stepMode === 'form' && 'Ajukan Event'}
              {stepMode === 'review' && 'Tinjau & Kirim'}
              {stepMode === 'payment' && 'Pembayaran'}
              {stepMode === 'my_submissions' && 'Pengajuan Saya'}
              {stepMode === 'verification_preview' && 'Hasil Verifikasi'}
            </h1>
            {stepMode === 'form' && (
              <p className="mt-1 font-medium text-[15px] text-[#55607f] sm:text-[17px]">
                Isi tiga langkah singkat. Tim admin memverifikasi sebelum event tayang.
              </p>
            )}
            {stepMode === 'payment' && (
              <p className="mt-1 font-medium text-[15px] text-[#55607f] sm:text-[17px]">
                Biaya ini hanya untuk memasang event di wikiwave. Peserta mendaftar lewat tautan penyelenggara.
              </p>
            )}
            {stepMode === 'verification_preview' && (
              <p className="mt-1 font-medium text-[15px] text-[#55607f] sm:text-[17px]">
                Dua kemungkinan hasil yang diterima penyelenggara setelah admin memeriksa pengajuan.
              </p>
            )}
          </section>
        )}

        {/* STEPPER PROGRESS (Muncul pada alur pengajuan form, review, payment, done) */}
        {(stepMode === 'form' || stepMode === 'review' || stepMode === 'payment' || stepMode === 'done') && (
          <div className="mb-7 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Step
              number={1}
              active={stepMode === 'form'}
              completed={stepMode === 'review' || stepMode === 'payment' || stepMode === 'done'}
            >
              Detail &amp; Paket
            </Step>
            <Step
              number={2}
              active={stepMode === 'review'}
              completed={stepMode === 'payment' || stepMode === 'done'}
            >
              Tinjau &amp; Kirim
            </Step>
            <Step
              number={3}
              active={stepMode === 'payment' || stepMode === 'done'}
              completed={stepMode === 'done'}
            >
              {stepMode === 'done' ? 'Selesai' : 'Pembayaran'}
            </Step>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAMPILAN 1: FORM DETAIL EVENT & PILIH PAKET                    */}
        {/* ============================================================== */}
        {stepMode === 'form' && (
          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,720px)_minmax(320px,448px)]">
            <form
              className="flex min-w-0 flex-col gap-6"
              onSubmit={(event) => {
                event.preventDefault()
                const required = [form.title, form.category, form.date, form.time, form.place, form.customerName]
                if (required.some((value) => !value.trim())) {
                  notify('Lengkapi judul, kategori, tanggal, waktu, tempat, dan nama penyelenggara terlebih dahulu.')
                  return
                }
                setStepMode('review')
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            >
              <section className="flex flex-col gap-5 rounded-3xl border border-[#e3e6ef] bg-white p-5 sm:p-7">
                <h2 className="font-extrabold text-xl tracking-[-0.4px]">Langkah 1 · Detail event</h2>
                <Field label="Judul event" name="title" value={form.title} onChange={updateForm} placeholder="Contoh: Seminar Teknologi Digital" />
                <div className="flex flex-col gap-4 sm:flex-row">
                  <Field label="Kategori" name="category" value={form.category} onChange={updateForm} placeholder="Contoh: Seminar, Workshop, Lomba" />
                  <Field label="Biaya peserta" name="fee" value={form.fee} onChange={updateForm} placeholder="Contoh: Gratis atau Rp 25.000" />
                </div>
                <div className="flex flex-col gap-4 sm:flex-row">
                  <Field label="Tanggal" name="date" value={form.date} onChange={updateForm} placeholder="Contoh: Sab, 19 Des 2026" />
                  <Field label="Jam mulai – selesai" name="time" value={form.time} onChange={updateForm} placeholder="Contoh: 13.00 – 16.00" />
                </div>
                <Field label="Tempat" name="place" value={form.place} onChange={updateForm} muted placeholder="Contoh: Auditorium PNJ, Depok" />
                <Field
                  label="Deskripsi singkat"
                  name="description"
                  value={form.description}
                  onChange={updateForm}
                  multiline placeholder="Contoh: Seminar tentang perkembangan teknologi digital." />
                <Field label="Syarat pendaftaran" name="requirements" value={form.requirements} onChange={updateForm} multiline placeholder="Contoh: Mahasiswa aktif, membawa kartu mahasiswa." />
                <Field label="Tautan pendaftaran event" name="registrationUrl" value={form.registrationUrl} onChange={updateForm} placeholder="Contoh: https://example.com/daftar" />
                <Field label="Cakupan peserta" name="audience" value={form.audience} onChange={updateForm} placeholder="Contoh: Terbuka untuk umum" />
                <Field label="Metode pelaksanaan" name="eventMode" value={form.eventMode} onChange={updateForm} placeholder="Contoh: Luring, Daring, atau Hybrid" />
                <div className="rounded-2xl border border-dashed border-[#b8bfd6] p-4">
                  <label className="flex cursor-pointer flex-col gap-2 text-sm font-bold text-[#2b3558]">
                    Poster / gambar event
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(event) => {
                        const file = event.target.files?.[0]
                        if (!file) return
                        if (file.size > 5 * 1024 * 1024) {
                          notify('Ukuran poster maksimal 5 MB.')
                          event.target.value = ''
                          return
                        }
                        const reader = new FileReader()
                        reader.onload = () => setPosterDataUrl(String(reader.result))
                        reader.readAsDataURL(file)
                      }}
                      className="block w-full text-sm"
                    />
                  </label>
                  {posterDataUrl && <img src={posterDataUrl} alt="Preview poster event" className="mt-3 max-h-64 w-full rounded-xl object-contain" />}
                  <p className="mt-2 text-xs font-medium text-[#55607f]">PNG, JPG, atau WEBP · Maksimal 5 MB.</p>
                </div>
                <div className="border-t border-[#eef0f6] pt-4">
                  <p className="mb-3 font-extrabold text-sm text-[#0e1b3d]">Kontak Penyelenggara</p>
                  <Field label="Email publik penyelenggara" name="customerEmail" value={form.customerEmail} onChange={updateForm} placeholder="Contoh: panitia@example.com" />
                  <div className="mt-5 flex flex-col gap-4 sm:flex-row">
                    <Field
                      label="Nama Penyelenggara"
                      name="customerName"
                      value={form.customerName}
                      onChange={updateForm} placeholder="Contoh: Panitia Seminar PNJ" />
                    <Field
                      label="No. HP (Wajib untuk E-Wallet)"
                      name="customerPhone"
                      value={form.customerPhone}
                      onChange={updateForm} placeholder="Contoh: 08xxxxxxxxxx" />
                  </div>
                </div>
              </section>

              <section className="rounded-3xl border border-[#e3e6ef] bg-white p-5 sm:p-7">
                <h2 className="mb-4 font-extrabold text-xl tracking-[-0.4px]">Langkah 2 · Pilih paket</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setPlan('standard')}
                    className={`flex min-h-[140px] flex-col items-start gap-2 rounded-[18px] border p-5 text-left transition ${
                      plan === 'standard'
                        ? 'border-2 border-[#2447d6] bg-[#f1f4ff]'
                        : 'border-[#d5daea] bg-white hover:border-[#2447d6]/50'
                    }`}
                    aria-pressed={plan === 'standard'}
                  >
                    <span className="font-extrabold text-[17px]">Standar</span>
                    <span className="font-bold text-[15px] text-[#2447d6]">Rp 25.000</span>
                    <span className="font-medium text-sm leading-[21px] text-[#55607f]">
                      Tayang di daftar event, cek bentrok, kontak penyelenggara.
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlan('featured')}
                    className={`flex min-h-[140px] flex-col items-start gap-2 rounded-[18px] border p-5 text-left transition ${
                      plan === 'featured'
                        ? 'border-2 border-[#2447d6] bg-[#f1f4ff]'
                        : 'border-[#d5daea] bg-white hover:border-[#2447d6]/50'
                    }`}
                    aria-pressed={plan === 'featured'}
                  >
                    <span className="flex w-full items-center justify-between gap-2">
                      <span className="font-extrabold text-[17px]">Featured</span>
                      <span className="rounded-full bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] px-2.5 py-[3px] font-extrabold text-[11px] text-white">
                        Unggulan
                      </span>
                    </span>
                    <span className="font-bold text-[15px] text-[#2447d6]">Rp 50.000</span>
                    <span className="font-medium text-sm leading-[21px] text-[#55607f]">
                      Semua fitur Standar + label Unggulan dan posisi atas beranda.
                    </span>
                  </button>
                </div>
              </section>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="h-[52px] rounded-[14px] border border-[#0e1b3d] px-6 font-bold text-[15px] transition hover:bg-[#0e1b3d] hover:text-white"
                >
                  Kembali
                </button>
                <button
                  type="submit"
                  className="h-[52px] rounded-[14px] bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] px-7 font-extrabold text-[15px] text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus:ring-3 focus:ring-[#8e5bf6]/30"
                >
                  Lanjut Tinjau
                </button>
              </div>
            </form>

            {/* SIDEBAR PRATINJAU & STATUS */}
            <aside className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-6">
              <section className="rounded-3xl border border-[#e3e6ef] bg-white p-5 sm:p-6">
                <h2 className="font-extrabold text-lg tracking-[-0.3px]">Pratinjau kartu</h2>
                <p className="mt-1 font-medium text-sm text-[#55607f]">Begini event kamu tampil di beranda.</p>
                <article className="mt-3.5 overflow-hidden rounded-[20px] border border-[#e3e6ef] bg-white">
                  <div className="relative flex h-44 flex-col justify-between overflow-hidden bg-[#2447d6] px-4 py-3.5">
                    <img src={`${assets}/asset24.svg`} className="absolute left-[254px] top-[-40px] size-[170px]" alt="" />
                    <img src={`${assets}/asset9.svg`} className="absolute left-[204px] top-[-90px] size-[270px]" alt="" />
                    <div className="relative flex gap-1.5">
                      <span className="rounded-full bg-white px-2.5 py-1 font-extrabold text-[11px]">
                        {form.category || 'Kategori'}
                      </span>
                      {plan === 'featured' && (
                        <span className="rounded-full bg-[#ffede3] px-2.5 py-1 font-extrabold text-[11px] text-[#a3300b]">
                          Unggulan
                        </span>
                      )}
                    </div>
                    <p className="relative max-w-[352px] font-extrabold text-[26px] leading-7 tracking-[-0.8px] text-white">
                      {posterTitle}
                    </p>
                  </div>
                  <div className="flex flex-col gap-3 px-5 pb-5 pt-[18px]">
                    <h3 className="font-extrabold text-[17px] leading-[22px]">{form.title || 'Judul event'}</h3>
                    <div className="flex flex-col gap-1.5">
                      <p className="flex items-center gap-2 font-medium text-sm text-[#55607f]">
                        <img src={`${assets}/asset13.svg`} className="size-4" alt="" />
                        <span className="truncate">
                          {form.date || 'Tanggal'} · {(form.time || 'Waktu').split('–')[0].trim()}
                        </span>
                      </p>
                      <p className="flex items-center gap-2 font-medium text-sm text-[#55607f]">
                        <img src={`${assets}/asset12.svg`} className="size-4" alt="" />
                        <span className="truncate">{form.place || 'Tempat'}</span>
                      </p>
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-extrabold text-[15px]">{form.fee || 'Gratis'}</p>
                        <p className="font-medium text-xs text-[#55607f]">{form.customerName}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSaved((current) => !current)}
                        aria-label={saved ? 'Hapus dari favorit' : 'Simpan ke favorit'}
                        aria-pressed={saved}
                        className={`flex size-11 items-center justify-center rounded-xl border transition ${
                          saved ? 'border-[#2447d6] bg-[#eef1ff]' : 'border-[#d5daea] bg-white hover:border-[#2447d6]'
                        }`}
                      >
                        <img src={`${assets}/asset2.svg`} className="size-5" alt="" />
                      </button>
                    </div>
                  </div>
                </article>
              </section>

              <section className="rounded-3xl border border-[#e3e6ef] bg-white p-5 sm:p-6">
                <h2 className="font-extrabold text-lg tracking-[-0.3px]">Status pengajuan</h2>
                <p className="font-medium text-sm text-[#55607f]">Setelah dikirim, kamu bisa memantau tiap tahap.</p>
                <div className="pt-[18px]">
                  <StatusItem title="Dikirim" description="Pengajuan belum dikirim" complete={false} number={1} />
                  <StatusItem title="Diverifikasi admin" description="Menunggu pemeriksaan kelengkapan dan duplikasi" complete={false} number={2} />
                  <StatusItem
                    title="Disetujui"
                    description={paid ? 'Event segera tayang' : 'Event tayang di beranda'}
                    complete={false}
                    number={3}
                    last
                  />
                </div>
              </section>
            </aside>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAMPILAN 2: TINJAU & KIRIM                                     */}
        {/* ============================================================== */}
        {stepMode === 'review' && (
          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,720px)_minmax(300px,448px)]">
            <div className="flex min-w-0 flex-col gap-6">
              <section className="rounded-[24px] border border-[#e3e6ef] bg-white p-5 sm:p-7">
                <div className="mb-[6px] flex items-center justify-between">
                  <h2 className="font-extrabold text-[20px] tracking-[-0.4px]">Detail event</h2>
                  <button
                    type="button"
                    className="font-bold text-[14px] text-[#2447d6] hover:underline"
                    onClick={() => setStepMode('form')}
                  >
                    Ubah
                  </button>
                </div>
                <dl>
                  {reviewDetails.map(([term, detail]) => (
                    <div
                      key={term}
                      className="flex flex-col gap-1 border-b border-[#e3e6ef] py-[11px] text-[14px] last:border-b-0 sm:flex-row sm:items-start sm:justify-between sm:gap-5"
                    >
                      <dt className="shrink-0 font-medium text-[#55607f]">{term}</dt>
                      <dd className="text-left font-bold sm:text-right">{detail}</dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section className="rounded-[24px] border border-[#e3e6ef] bg-white p-5 sm:p-7">
                <div className="flex items-center justify-between">
                  <h2 className="font-extrabold text-[20px] tracking-[-0.4px]">Paket</h2>
                  <button
                    type="button"
                    className="font-bold text-[14px] text-[#2447d6] hover:underline"
                    onClick={() => setStepMode('form')}
                  >
                    Ubah
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-[14px] pt-[14px] pb-3">
                  <h3 className="font-extrabold text-[17px]">
                    {plan === 'featured' ? 'Featured' : 'Standar'}
                  </h3>
                  {plan === 'featured' && (
                    <span className="rounded-full bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] px-[10px] py-[3px] font-extrabold text-[11px] text-white">
                      Unggulan
                    </span>
                  )}
                  <span className="ml-auto font-extrabold text-[15px] text-[#2447d6]">
                    {formatRupiah(packagePrice)}
                  </span>
                </div>
                <p className="font-medium text-[14px] text-[#55607f]">
                  {plan === 'featured'
                    ? 'Label Unggulan dan posisi atas beranda selama 7 hari.'
                    : 'Tayang di daftar event, cek bentrok, kontak penyelenggara.'}
                </p>
              </section>

              <button
                type="button"
                role="checkbox"
                aria-checked={agreed}
                onClick={() => setAgreed((value) => !value)}
                className="flex w-full items-start gap-3 rounded-[16px] bg-[#f1f4ff] px-[18px] py-4 text-left"
              >
                <span
                  className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[6px] border ${
                    agreed ? 'border-[#0e1b3d] bg-[#0e1b3d]' : 'border-[#7f89a8] bg-white'
                  }`}
                >
                  {agreed && <CheckIcon />}
                </span>
                <span className="font-semibold text-[14px] leading-[21px]">
                  Data yang saya isi benar dan saya bersedia mengikuti ketentuan verifikasi admin.
                </span>
              </button>

              <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
                <button
                  type="button"
                  className="h-[52px] rounded-[14px] border border-[#0e1b3d] px-7 font-bold text-[15px] transition-colors hover:bg-[#0e1b3d] hover:text-white"
                  onClick={() => {
                    setStepMode(payTarget ? 'my_submissions' : 'form')
                    if (payTarget) setPayTarget(null)
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                >
                  Kembali
                </button>
                <button
                  type="button"
                  disabled={!agreed || paymentLoading || submitting}
                  className="h-[52px] rounded-[14px] bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] px-7 font-extrabold text-[15px] text-white transition-[transform,opacity] hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
                  onClick={() => (payTarget ? createPaymentInvoice(selectedPayment) : submitForVerification())}
                >
                  {payTarget
                    ? paymentLoading
                      ? 'Menyiapkan Tagihan...'
                      : 'Lanjut ke Pembayaran'
                    : submitting
                      ? 'Mengirim...'
                      : 'Kirim Pengajuan'}
                </button>
              </div>
            </div>

            <aside className="rounded-[24px] border border-[#e3e6ef] bg-white p-[26px]">
              <h2 className="mb-[14px] font-extrabold text-[20px] tracking-[-0.4px]">
                Setelah dikirim
              </h2>
              <ol className="flex flex-col gap-[14px]">
                {nextSteps.map(([title, description], index) => (
                  <li key={title} className="flex items-start gap-3">
                    <span className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-[#eef0f6] font-extrabold text-[12px] text-[#2b3558]">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-[15px]">{title}</h3>
                      <p className="mt-0.5 font-medium text-[13px] leading-[19px] text-[#55607f]">
                        {description}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </aside>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAMPILAN 3: PEMBAYARAN                                         */}
        {/* ============================================================== */}
        {stepMode === 'payment' && (
          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,720px)_minmax(320px,448px)]">
            <div className="flex min-w-0 flex-col gap-6">
              {/* PILIH METODE PEMBAYARAN */}
              <section className="rounded-[24px] border border-[#e3e6ef] bg-white p-5 sm:p-7">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-extrabold text-[20px] tracking-[-0.4px]">
                    Pilih metode pembayaran
                  </h2>
                  {paymentLoading && (
                    <span className="font-semibold text-xs text-[#2447d6]">
                      Memperbarui tagihan...
                    </span>
                  )}
                </div>
                <div className="flex flex-col gap-5">
                  {(['QRIS', 'VIRTUAL ACCOUNT', 'E-WALLET'] as const).map((category) => (
                    <div key={category} className="flex flex-col gap-2.5">
                      <h3 className="font-extrabold text-[11px] tracking-[1px] text-[#55607f]">
                        {category}
                      </h3>
                      {paymentMethods
                        .filter((method) => method.category === category)
                        .map((method) => {
                          const isSelected = selectedPayment === method.id
                          return (
                            <button
                              key={method.id}
                              type="button"
                              disabled={paymentLoading || paid}
                              onClick={() => {
                                setSelectedPayment(method.id)
                                createPaymentInvoice(method.id)
                              }}
                              aria-pressed={isSelected}
                              className={`flex w-full items-center gap-3.5 rounded-2xl border p-4 text-left transition disabled:opacity-70 ${
                                isSelected
                                  ? 'border-2 border-[#2447d6] bg-[#f1f4ff]'
                                  : 'border-[#d5daea] bg-white hover:border-[#2447d6]/50'
                              }`}
                            >
                              {isSelected ? (
                                <img src={`${assets}/asset39.svg`} className="size-5 shrink-0" alt="" />
                              ) : (
                                <span className="size-5 shrink-0 rounded-full border-2 border-[#c5cde8]" />
                              )}
                              <span className="flex h-7 w-11 shrink-0 items-center justify-center rounded-lg bg-[#eef0f6] font-extrabold text-[10px] text-[#2b3558]">
                                {method.chip}
                              </span>
                              <span className="flex-1 font-bold text-[15px] text-[#0e1b3d]">
                                {method.label}
                              </span>
                              <span className="font-semibold text-xs text-[#55607f]">
                                +{method.feeLabel}
                              </span>
                            </button>
                          )
                        })}
                    </div>
                  ))}
                </div>
              </section>

              {/* INSTRUKSI PEMBAYARAN & QR ASLI DARI SERVER */}
              <section className="flex flex-col items-start gap-6 rounded-[24px] border border-[#e3e6ef] bg-white p-5 sm:flex-row sm:p-7">
                {selectedPayment === 'qris' && paymentData?.payment_instruction?.qr_string && (
                  <div
                    className="flex size-[176px] shrink-0 items-center justify-center rounded-2xl border border-[#e3e6ef] bg-white p-3"
                    aria-label="Kode QR pembayaran"
                  >
                    <QRCodeSVG
                      value={paymentData.payment_instruction.qr_string}
                      size={150}
                      fgColor="#0e1b3d"
                      bgColor="#ffffff"
                    />
                  </div>
                )}

                <div className="flex min-w-0 flex-1 flex-col gap-3.5">
                  <h2 className="font-extrabold text-[20px] tracking-[-0.4px]">
                    {selectedPayment === 'qris' ? 'Scan untuk membayar' : selectedMethod.label}
                  </h2>
                  <div>
                    <PaymentTimer expiresAt={paymentData?.expires_at} />
                  </div>

                  {/* Nomor Virtual Account */}
                  {paymentData?.payment_instruction?.va_number && (
                    <div className="rounded-xl border border-[#2447d6]/20 bg-[#f1f4ff] p-3.5">
                      <p className="font-bold text-xs text-[#55607f]">Nomor Virtual Account</p>
                      <p className="mt-1 font-mono font-extrabold text-xl tracking-wider text-[#2447d6]">
                        {paymentData.payment_instruction.va_number}
                      </p>
                    </div>
                  )}

                  {/* Deeplink E-Wallet */}
                  {paymentData?.payment_instruction?.deeplink && (
                    <div className="rounded-xl border border-[#2447d6]/20 bg-[#f1f4ff] p-3.5">
                      <p className="font-bold text-xs text-[#55607f]">Tautan Pembayaran E-Wallet</p>
                      <a
                        href={paymentData.payment_instruction.deeplink}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-block font-bold text-sm text-[#2447d6] underline"
                      >
                        Buka Aplikasi {selectedMethod.label}
                      </a>
                    </div>
                  )}

                  <ol className="flex flex-col gap-2.5 pt-1">
                    {paymentInstructions.map((instruction, index) => (
                      <li key={instruction} className="flex items-start gap-2.5 text-sm">
                        <span className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-[#eef0f6] font-extrabold text-[11px] text-[#2b3558]">
                          {index + 1}
                        </span>
                        <p className="font-medium leading-[21px] text-[#55607f]">{instruction}</p>
                      </li>
                    ))}
                  </ol>
                </div>
              </section>

              {/* INFO TAGIHAN */}
              <section className="rounded-[24px] border border-[#e3e6ef] bg-white p-5 sm:p-7">
                <h2 className="mb-2 font-extrabold text-[20px] tracking-[-0.4px]">Info tagihan</h2>
                <dl className="text-sm">
                  <div className="flex flex-col justify-between gap-1 border-b border-[#e3e6ef] py-3 sm:flex-row">
                    <dt className="font-medium text-[#55607f]">Nomor referensi</dt>
                    <dd className="font-mono font-bold text-[#2447d6]">
                      {paymentData?.reference || '-'}
                    </dd>
                  </div>
                  <div className="flex flex-col justify-between gap-1 border-b border-[#e3e6ef] py-3 sm:flex-row">
                    <dt className="font-medium text-[#55607f]">Order ID</dt>
                    <dd className="font-mono font-bold">{paymentData?.order_id || '-'}</dd>
                  </div>
                  <div className="flex flex-col justify-between gap-1 pt-3 sm:flex-row">
                    <dt className="font-medium text-[#55607f]">Batas bayar</dt>
                    <dd className="font-bold">
                      {paymentData?.expires_at
                        ? new Date(paymentData.expires_at).toLocaleString('id-ID', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          }) + ' WIB'
                        : '-'}
                    </dd>
                  </div>
                </dl>
              </section>

              <div className="flex justify-start">
                <button
                  type="button"
                  onClick={() => {
                    setStepMode('review')
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                  className="h-[52px] rounded-[14px] border border-[#0e1b3d] px-6 font-bold text-[15px] transition hover:bg-[#0e1b3d] hover:text-white"
                >
                  Kembali ke Tinjau
                </button>
              </div>
            </div>

            {/* RINGKASAN TAGIHAN DINAMIS */}
            <aside className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-6">
              <section className="rounded-[24px] border border-[#e3e6ef] bg-white p-5 sm:p-6">
                <h2 className="mb-4 font-extrabold text-[20px] tracking-[-0.4px]">
                  Ringkasan tagihan
                </h2>

                <div className="flex items-center gap-3.5 rounded-2xl bg-[#f5f6fa] p-3.5">
                  <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-[#2447d6] px-1 text-center font-extrabold text-xs leading-tight text-white">
                    {form.category || 'Event'}
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate font-extrabold text-[15px]">
                      {form.title || 'Judul Event'}
                    </h3>
                    <p className="truncate font-medium text-xs text-[#55607f]">
                      {form.date} · {form.time}
                    </p>
                    <p className="truncate font-medium text-xs text-[#55607f]">{form.place}</p>
                  </div>
                </div>

                <dl className="mt-4 flex flex-col gap-3 border-b border-[#e3e6ef] pb-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="font-medium text-[#55607f]">
                      Paket {plan === 'featured' ? 'Featured' : 'Standar'}
                    </dt>
                    <dd className="font-bold">
                      {formatRupiah(paymentData?.amount ?? packagePrice)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="font-medium text-[#55607f]">Biaya layanan gateway</dt>
                    <dd className="font-bold">
                      {paymentData ? formatRupiah(paymentData.fee) : selectedMethod.feeLabel}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-[#e3e6ef] pt-3 text-base">
                    <dt className="font-extrabold">Total bayar</dt>
                    <dd className="font-extrabold text-[20px] text-[#2447d6]">
                      {paymentData
                        ? formatRupiah(paymentData.total_amount)
                        : formatRupiah(packagePrice)}
                    </dd>
                  </div>
                </dl>

                <p className="mt-3.5 font-medium text-xs text-[#55607f]">
                  Metode:{' '}
                  <strong className="font-bold text-[#0e1b3d]">
                    {paymentData?.method_name || selectedMethod.label}
                  </strong>
                </p>

                <button
                  type="button"
                  disabled={paid || simulatingPay || !paymentData}
                  onClick={handleSimulatePayment}
                  className={`mt-4 h-[54px] w-full rounded-[14px] font-extrabold text-[15px] text-white shadow-sm transition disabled:cursor-default ${
                    paid
                      ? 'bg-[#0b6b42]'
                      : 'bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] hover:brightness-95'
                  }`}
                >
                  {simulatingPay
                    ? 'Memproses Simulasi...'
                    : paid
                      ? 'Pembayaran Dikonfirmasi'
                      : 'Bayar Sekarang'}
                </button>
              </section>

              <div
                role="status"
                className="flex items-start gap-2.5 rounded-2xl bg-[#e3f6ec] px-4 py-3.5 text-[13px] leading-[19px] text-[#0b6b42]"
              >
                <img src={`${assets}/asset40.svg`} className="mt-0.5 size-5 shrink-0" alt="" />
                <p className="font-semibold">
                  {paid
                    ? 'Pembayaran terkonfirmasi. Event kamu tayang di Beranda.'
                    : 'Event tayang di Beranda setelah pembayaran terkonfirmasi.'}
                </p>
              </div>
            </aside>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAMPILAN 4: SELESAI / PENGAJUAN TERKIRIM (FRAME 4D)            */}
        {/* ============================================================== */}
        {stepMode === 'done' && (
          <div className="flex flex-col gap-7">
            <section className="flex flex-col items-center gap-[14px] rounded-[28px] border border-[#e3e6ef] bg-white px-5 pb-9 pt-10 text-center sm:px-10">
              <div className="flex size-[84px] items-center justify-center rounded-full bg-[#e3f6ec]">
                <span className="flex size-14 items-center justify-center rounded-full bg-[#0b6b42]">
                  <img src={`${assets}/asset41.svg`} className="size-7" alt="" />
                </span>
              </div>
              <h1 className="font-extrabold text-[34px] leading-[1.1] tracking-[-1.2px] text-[#0e1b3d] sm:text-[44px] sm:leading-12 sm:tracking-[-1.6px]">
                Pengajuan terkirim
              </h1>
              <p className="max-w-[560px] font-medium text-[16px] leading-6 text-[#55607f]">
                Nomor <strong className="font-bold text-[#0e1b3d]">{lastRef || '-'}</strong>.
                Admin memverifikasi dalam 1×24 jam kerja. Setelah disetujui, bayar lewat menu Pengajuan Saya agar event tayang.
              </p>
              <div className="flex w-full flex-col justify-center gap-3 pt-[10px] sm:w-auto sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setStepMode('my_submissions')
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                  className="h-[52px] rounded-[14px] bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] px-7 font-extrabold text-[15px] text-white shadow-sm transition-transform hover:-translate-y-0.5"
                >
                  Lihat Pengajuan Saya
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="h-[52px] rounded-[14px] border border-[#0e1b3d] px-7 font-bold text-[15px] text-[#0e1b3d] transition-colors hover:bg-[#0e1b3d] hover:text-white"
                >
                  Kembali ke Beranda
                </button>
              </div>
            </section>

            <div className="grid gap-7 lg:grid-cols-2 lg:gap-8">
              {/* Pelacak Status */}
              <section className="rounded-[24px] border border-[#e3e6ef] bg-white p-6 sm:p-7">
                <h2 className="font-extrabold text-xl tracking-[-0.4px] text-[#0e1b3d]">
                  Pelacak status
                </h2>
                <ol className="pt-[18px]">
                  {[
                    { title: 'Dikirim', description: 'Pengajuan diterima sistem', state: 'complete' },
                    { title: 'Diverifikasi admin', description: 'Sedang dicek kelengkapan dan duplikasi', state: 'active' },
                    { title: 'Pembayaran paket', description: 'Dibuka setelah admin menyetujui', state: 'pending' },
                    { title: 'Tayang di Beranda', description: 'Setelah pembayaran lunas', state: 'pending' },
                  ].map((step, index, arr) => (
                    <li key={step.title} className="flex gap-[14px]">
                      <div className="flex w-7 shrink-0 flex-col items-center">
                        <span
                          className={`flex size-7 items-center justify-center rounded-full font-extrabold text-xs ${
                            step.state === 'complete'
                              ? 'bg-[#0b6b42] text-white'
                              : step.state === 'active'
                                ? 'bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] text-white'
                                : 'bg-[#eef0f6] text-[#55607f]'
                          }`}
                        >
                          {step.state === 'complete' ? <CheckIcon /> : index + 1}
                        </span>
                        {index < arr.length - 1 && (
                          <span
                            className={`h-[30px] w-0.5 ${
                              step.state === 'complete' ? 'bg-[#0b6b42]' : 'bg-[#e3e6ef]'
                            }`}
                          />
                        )}
                      </div>
                      <div className="pt-[3px]">
                        <h3 className="font-extrabold text-[15px] leading-normal text-[#0e1b3d]">
                          {step.title}
                        </h3>
                        <p className="mt-0.5 font-medium text-[13px] leading-normal text-[#55607f]">
                          {step.description}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>

              {/* Bisa Kamu Lakukan Sekarang */}
              <section className="rounded-[24px] border border-[#e3e6ef] bg-white p-6 sm:p-7">
                <div className="flex items-center justify-between">
                  <h2 className="font-extrabold text-xl tracking-[-0.4px] text-[#0e1b3d]">
                    Bisa kamu lakukan sekarang
                  </h2>
                  <button
                    type="button"
                    onClick={() => setStepMode('verification_preview')}
                    className="font-bold text-xs text-[#2447d6] hover:underline"
                  >
                    Simulasi Email Admin →
                  </button>
                </div>
                <div className="mt-[14px] flex flex-col gap-[14px]">
                  {[
                    {
                      title: 'Siapkan materi promosi',
                      description: 'Poster dan deskripsi bisa diperbarui sampai verifikasi selesai.',
                    },
                    {
                      title: 'Pantau lewat Pengajuan Saya',
                      description: 'Status dan catatan admin muncul di sana.',
                    },
                    {
                      title: 'Jika ditolak',
                      description: 'Kamu dapat alasan lengkap dan bisa mengajukan ulang tanpa bayar lagi.',
                    },
                  ].map((tip) => (
                    <article key={tip.title} className="rounded-[14px] bg-[#f8f9fc] px-4 py-3">
                      <h3 className="font-extrabold text-[15px] leading-normal text-[#0e1b3d]">
                        {tip.title}
                      </h3>
                      <p className="mt-[3px] font-medium text-[13px] leading-[19px] text-[#55607f]">
                        {tip.description}
                      </p>
                    </article>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAMPILAN 5: PENGAJUAN SAYA (FRAME 4E)                          */}
        {/* ============================================================== */}
        {stepMode === 'my_submissions' && (
          <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter status">
                {(['Semua', 'Menunggu', 'Menunggu Pembayaran', 'Disetujui', 'Ditolak'] as const).map((tab) => {
                  const count =
                    tab === 'Semua'
                      ? submissionsList.length
                      : submissionsList.filter((s) => s.status === tab).length
                  const active = submissionFilter === tab
                  return (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSubmissionFilter(tab)}
                      className={`h-10 rounded-full px-4 font-bold text-sm transition ${
                        active
                          ? 'bg-[#0e1b3d] text-white'
                          : 'border border-[#e3e6ef] bg-white text-[#55607f] hover:border-[#0e1b3d]'
                      }`}
                    >
                      {tab} · {count}
                    </button>
                  )
                })}
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStepMode('verification_preview')}
                  className="h-11 rounded-xl border border-[#d5daea] bg-white px-4 font-bold text-sm text-[#0e1b3d] hover:border-[#2447d6]"
                >
                  Pratinjau Email Verifikasi
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentData(null)
                    setForm(initialForm)
                    setPosterDataUrl(null)
                    setPlan('standard')
                    setStepMode('form')
                  }}
                  className="h-11 rounded-xl bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] px-5 font-extrabold text-sm text-white shadow-sm hover:brightness-105"
                >
                  + Ajukan Event Baru
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              {(submissionFilter === 'Semua'
                ? submissionsList
                : submissionsList.filter((s) => s.status === submissionFilter)
              ).map((item) => (
                <article
                  key={item.id}
                  className="overflow-hidden rounded-[22px] border border-[#e3e6ef] bg-white p-5 sm:p-6"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-4">
                      <div
                        style={{ backgroundColor: item.posterColor }}
                        className="flex size-16 shrink-0 items-center justify-center rounded-2xl p-2 text-center font-extrabold text-xs leading-tight text-white"
                      >
                        {item.poster}
                      </div>
                      <div>
                        <div className="mb-1.5 flex items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-extrabold text-[11px] ${
                              item.status === 'Disetujui'
                                ? 'bg-[#e3f6ec] text-[#0b6b42]'
                                : item.status === 'Ditolak'
                                  ? 'bg-[#fdeeec] text-[#9b1c12]'
                                  : 'bg-[#fff9db] text-[#8f5e00]'
                            }`}
                          >
                            {item.status}
                          </span>
                          <span className="font-mono font-bold text-xs text-[#55607f]">{item.id}</span>
                        </div>
                        <h2 className="font-extrabold text-[17px] text-[#0e1b3d]">{item.title}</h2>
                        <p className="mt-0.5 font-medium text-sm text-[#55607f]">{item.meta}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2.5">
                      {item.status === 'Disetujui' && (
                        <button
                          type="button"
                          onClick={() => navigate(`/event/${1000 + item.raw.id}`)}
                          className="h-11 rounded-xl bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] px-5 font-extrabold text-sm text-white"
                        >
                          Lihat di Beranda
                        </button>
                      )}
                      {item.status === 'Menunggu Pembayaran' && (
                        <button
                          type="button"
                          onClick={() => startPayment(item.raw)}
                          className="h-11 rounded-xl bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] px-5 font-extrabold text-sm text-white"
                        >
                          Bayar Sekarang
                        </button>
                      )}
                      {item.status === 'Ditolak' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setForm((prev) => ({ ...prev, title: item.title }))
                            setPaymentData(null)
                            setStepMode('form')
                          }}
                          className="h-11 rounded-xl bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] px-5 font-extrabold text-sm text-white"
                        >
                          Perbaiki &amp; Ajukan Ulang
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setStepMode('done')}
                          className="h-11 rounded-xl border border-[#0e1b3d] px-5 font-bold text-sm text-[#0e1b3d] transition hover:bg-[#0e1b3d] hover:text-white"
                        >
                          {item.status === 'Disetujui' ? 'Detail' : 'Lihat Status'}
                        </button>
                      )}
                      {/* Edit & hapus event milik sendiri: digabung dalam satu menu */}
                      <details className="relative wikiwave-manage-menu">
                        <summary
                          aria-label="Aksi lainnya"
                          className="flex h-11 cursor-pointer list-none items-center rounded-xl border border-[#d5daea] px-4 font-bold text-sm text-[#0e1b3d] hover:border-[#2447d6] [&::-webkit-details-marker]:hidden"
                        >
                          Kelola ▾
                        </summary>
                        <div className="absolute right-0 z-50 mt-2 w-40 overflow-hidden rounded-xl border border-[#e3e6ef] bg-white shadow-lg">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.currentTarget.closest('details')?.removeAttribute('open')
                              setEditing(item.raw)
                            }}
                            className="block w-full px-4 py-3 text-left font-semibold text-sm text-[#0e1b3d] hover:bg-[#f5f6fa]"
                          >
                            Edit event
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.currentTarget.closest('details')?.removeAttribute('open')
                              removeOwn(item.raw)
                            }}
                            className="block w-full px-4 py-3 text-left font-semibold text-sm text-[#9b1c12] hover:bg-[#fdeeec]"
                          >
                            Hapus event
                          </button>
                        </div>
                      </details>
                    </div>
                  </div>

                  {item.note && (
                    <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-[#fdeeec] p-3.5 text-[#7a1a12]">
                      <img src={`${assets}/asset42.svg`} className="mt-0.5 size-4 shrink-0" alt="" />
                      <p className="font-semibold text-xs leading-5">{item.note}</p>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAMPILAN 6: HASIL VERIFIKASI / NOTIFIKASI EMAIL (FRAME 4F)     */}
        {/* ============================================================== */}
        {stepMode === 'verification_preview' && (
          <div className="flex flex-col gap-6">
            <div className="grid w-full grid-cols-1 items-start gap-8 lg:grid-cols-2">
              {/* Kartu Disetujui */}
              <article className="overflow-hidden rounded-3xl border border-[#e3e6ef] bg-white">
                <div className="flex items-center gap-2.5 bg-[#0e1b3d] px-7 py-[18px]">
                  <img src={`${assets}/asset43.svg`} className="size-6" alt="" />
                  <span className="font-extrabold text-base tracking-[-0.4px] text-white">wikiwave</span>
                </div>
                <div className="flex flex-col items-start gap-4 p-6 sm:p-8">
                  <div className="flex size-16 items-center justify-center rounded-full bg-[#e3f6ec]">
                    <img src={`${assets}/asset44.svg`} className="size-7" alt="" />
                  </div>
                  <h2 className="font-extrabold text-[28px] leading-8 tracking-[-0.9px] text-[#0e1b3d]">
                    Event kamu sudah tayang
                  </h2>
                  <p className="font-medium text-[15px] leading-[23px] text-[#55607f]">
                    Pengajuan PGJ-2511-0031 lolos verifikasi. Event sudah muncul di Beranda dengan label Unggulan, dan peserta bisa mulai mendaftar.
                  </p>
                  <div className="w-full rounded-[14px] bg-[#f8f9fc] px-4 py-3.5">
                    <p className="font-extrabold text-[15px] text-[#0e1b3d]">
                      Seminar AI: Masa Depan Kerja Kreatif
                    </p>
                    <p className="mt-1 font-medium text-[13px] text-[#55607f]">
                      Sab, 28 Nov 2026 · Aula PNJ, Depok · Paket Featured
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/')}
                    className="h-[52px] rounded-[14px] bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] px-[22px] font-extrabold text-[15px] text-white"
                  >
                    Lihat Event di Beranda
                  </button>
                  <p className="font-medium text-xs leading-[18px] text-[#8a93af]">
                    Kamu menerima email ini karena mengajukan event di wikiwave.
                  </p>
                </div>
              </article>

              {/* Kartu Ditolak */}
              <article className="overflow-hidden rounded-3xl border border-[#e3e6ef] bg-white">
                <div className="flex items-center gap-2.5 bg-[#0e1b3d] px-7 py-[18px]">
                  <img src={`${assets}/asset43.svg`} className="size-6" alt="" />
                  <span className="font-extrabold text-base tracking-[-0.4px] text-white">wikiwave</span>
                </div>
                <div className="flex flex-col items-start gap-4 p-6 sm:p-8">
                  <div className="flex size-16 items-center justify-center rounded-full bg-[#fdeeec]">
                    <img src={`${assets}/asset45.svg`} className="size-7" alt="" />
                  </div>
                  <h2 className="font-extrabold text-[28px] leading-8 tracking-[-0.9px] text-[#0e1b3d]">
                    Pengajuan perlu diperbaiki
                  </h2>
                  <p className="font-medium text-[15px] leading-[23px] text-[#55607f]">
                    Pengajuan PGJ-2511-0028 belum bisa tayang. Perbaiki poin berikut, lalu ajukan ulang tanpa biaya tambahan.
                  </p>
                  <div className="w-full rounded-[14px] bg-[#fdeeec] px-4 py-3.5 text-[#7a1a12]">
                    <p className="font-extrabold text-xs tracking-[0.6px] text-[#9b1c12]">Catatan admin</p>
                    <ul className="mt-2 space-y-1 font-semibold text-sm leading-[21px]">
                      <li className="flex gap-1.5">
                        <span aria-hidden="true">•</span>
                        <span>Event duplikat dengan Bazar Kampus Akhir Tahun (BEM FT) di tanggal yang sama.</span>
                      </li>
                      <li className="flex gap-1.5">
                        <span aria-hidden="true">•</span>
                        <span>Ubah tanggal atau koordinasikan dengan penyelenggara asli.</span>
                      </li>
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentData(null)
                      setStepMode('form')
                    }}
                    className="h-[52px] rounded-[14px] bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] px-[22px] font-extrabold text-[15px] text-white"
                  >
                    Perbaiki &amp; Ajukan Ulang
                  </button>
                  <p className="font-medium text-xs leading-[18px] text-[#8a93af]">
                    Kamu menerima email ini karena mengajukan event di wikiwave.
                  </p>
                </div>
              </article>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setStepMode('my_submissions')}
                className="h-11 rounded-xl border border-[#0e1b3d] px-5 font-bold text-sm text-[#0e1b3d] hover:bg-[#0e1b3d] hover:text-white"
              >
                ← Kembali ke Pengajuan Saya
              </button>
            </div>
          </div>
        )}
      </main>

      {/* TOAST NOTIFIKASI */}
      <div
        role="status"
        aria-live="polite"
        className={`fixed right-5 bottom-5 z-[80] max-w-[calc(100%-40px)] rounded-xl bg-[#0e1b3d] px-5 py-4 font-semibold text-[14px] text-white shadow-2xl transition-all ${
          toast ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0'
        }`}
      >
        {toast}
      </div>

      {/* ===== Modal edit event (Pengajuan Saya) ===== */}
      {editing && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4" onMouseDown={() => setEditing(null)}>
          <div
            role="dialog"
            aria-modal="true"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <h2 className="font-extrabold text-xl text-[#0e1b3d]">Edit event</h2>
            <p className="mt-1 text-sm text-[#55607f]">Setelah disimpan, event diperiksa ulang oleh admin.</p>
            {(
              [
                ['title', 'Judul'],
                ['category', 'Kategori'],
                ['date', 'Tanggal (contoh: Sab, 19 Des 2026)'],
                ['time', 'Jam (contoh: 13.00 – 16.00)'],
                ['place', 'Tempat'],
                ['fee', 'Biaya'],
                ['requirements', 'Syarat pendaftaran'],
                ['registrationUrl', 'Tautan pendaftaran event'],
                ['audience', 'Cakupan peserta'],
                ['eventMode', 'Metode pelaksanaan'],
                ['organizerEmail', 'Email publik penyelenggara'],

              ] as const
            ).map(([key, label]) => (
              <label key={key} className="mt-3 block text-sm font-semibold text-[#0e1b3d]">
                {label}
                <input
                  value={editing[key] ?? ''}
                  onChange={(e) => setEditing({ ...editing, [key]: e.target.value })}
                  className="mt-1 h-11 w-full rounded-xl border border-[#d5daea] px-3 font-normal"
                />
              </label>
            ))}
            <label className="mt-3 block text-sm font-semibold text-[#0e1b3d]">
              Deskripsi
              <textarea
                value={editing.description ?? ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                rows={4}
                className="mt-1 w-full rounded-xl border border-[#d5daea] p-3 font-normal"
              />
            </label>
            <div className="mt-5 flex justify-end gap-2.5">
              <button type="button" onClick={() => setEditing(null)} className="h-11 rounded-xl border border-[#d5daea] px-5 font-bold text-sm">
                Batal
              </button>
              <button type="button" onClick={saveEdit} className="h-11 rounded-xl bg-gradient-to-r from-[#8e5bf6] to-[#be55f7] px-5 font-extrabold text-sm text-white">
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}