// =============================================================
// paymentApi.ts — Pemanggilan payment gateway simulasi TLS Agritech (lewat proxy /webapi).
// =============================================================
const API_BASE = '/webapi/api'
const TOKEN_KEY = 'wikiwave_api_token'

export type PaymentMethodCode =
  | 'va_bca'
  | 'va_bni'
  | 'va_bri'
  | 'va_mandiri'
  | 'qris'
  | 'ewallet_ovo'
  | 'ewallet_dana'
  | 'ewallet_shopeepay'

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'expired' | 'cancelled'

export type PaymentInstruction = {
  type?: 'virtual_account' | 'qris' | 'ewallet'
  bank_code?: string
  va_number?: string
  qr_string?: string
  deeplink?: string
}

export type Payment = {
  reference: string
  order_id: string
  status: PaymentStatus
  method: PaymentMethodCode
  method_name: string
  amount: number
  fee: number
  total_amount: number
  currency: string
  payment_instruction?: PaymentInstruction
  expires_at: string
  paid_at?: string | null
}

export type CreatePaymentPayload = {
  order_id: string
  amount: number
  method: PaymentMethodCode
  description: string
  customer: {
    name: string
    email: string
    phone?: string
  }
  callback_url?: string
  expiry_minutes?: number
  metadata?: Record<string, unknown>
}

// ==========================================
// 1. AUTENTIKASI OTOMATIS DI BALIK LAYAR
// ==========================================
export async function login(): Promise<string> {
  const email = import.meta.env.VITE_API_EMAIL
  const password = import.meta.env.VITE_API_PASSWORD

  if (!email || !password) {
    throw new Error('VITE_API_EMAIL dan VITE_API_PASSWORD belum diisi di file .env.local')
  }

  const res = await fetch(`${API_BASE}/login`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email,
      password,
      device_name: 'wikiwave-web',
    }),
  })

  const json = await res.json()
  if (!res.ok || !json.status) {
    throw new Error(json.message || 'Gagal login otomatis ke API Payment.')
  }

  const token = json.data.access_token as string
  localStorage.setItem(TOKEN_KEY, token)
  return token
}

// Helper request dengan auto-login & auto-retry jika token kedaluwarsa (401)
async function apiFetch<T>(endpoint: string, options: RequestInit = {}, retry = true): Promise<T> {
  let token = localStorage.getItem(TOKEN_KEY)
  if (!token) {
    token = await login()
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  })

  if (res.status === 401 && retry) {
    localStorage.removeItem(TOKEN_KEY)
    await login()
    return apiFetch<T>(endpoint, options, false)
  }

  const json = await res.json()
  if (!res.ok || json.status === false) {
    const firstError = json.errors ? Object.values(json.errors).flat()[0] : null
    throw new Error((firstError as string) || json.message || `Request gagal (${res.status})`)
  }

  return json.data as T
}

// ==========================================
// 2. ENDPOINT PAYMENT GATEWAY
// ==========================================
export async function getPaymentMethods() {
  return apiFetch<unknown[]>('/payment-methods')
}

export async function createPayment(payload: CreatePaymentPayload): Promise<Payment> {
  return apiFetch<Payment>('/payments', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function getPayment(reference: string): Promise<Payment> {
  return apiFetch<Payment>(`/payments/${reference}`)
}

export async function simulatePayment(
  reference: string,
  status: 'paid' | 'failed' | 'expired' = 'paid',
  reason?: string
): Promise<Payment> {
  return apiFetch<Payment>(`/payments/${reference}/simulate`, {
    method: 'POST',
    body: JSON.stringify(reason ? { status, reason } : { status }),
  })
}

export async function cancelPayment(reference: string): Promise<Payment> {
  return apiFetch<Payment>(`/payments/${reference}/cancel`, {
    method: 'POST',
  })
}

export async function listPayments(status?: PaymentStatus, perPage = 20) {
  const params = new URLSearchParams({ per_page: String(perPage) })
  if (status) params.set('status', status)
  return apiFetch<Payment[]>(`/payments?${params.toString()}`)
}

// ==========================================
// 3. HELPER FORMAT & ORDER ID
// ==========================================
export function makeOrderId(prefix = 'INV'): string {
  const rand = Math.floor(100 + Math.random() * 900)
  return `${prefix}-${Date.now()}-${rand}`
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)
}