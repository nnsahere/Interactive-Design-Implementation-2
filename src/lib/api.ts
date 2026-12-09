// =============================================================
// api.ts — Semua pemanggilan ke backend (/api): login, pengajuan, admin, akun, event publik.
// =============================================================
// src/lib/api.ts
// Klien untuk backend Wikiwave (folder server/). Dipanggil lewat proxy Vite: /api -> localhost:4000

import { clearSession, getToken, type SessionUser } from "./auth";

const BASE = import.meta.env.VITE_BACKEND_BASE ?? "/api";

export class BackendError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type SubmissionStatus = "Menunggu" | "Menunggu Pembayaran" | "Disetujui" | "Ditolak";

export type SubmissionDto = {
  id: number;
  reference: string | null;
  title: string;
  category: string;
  fee: string;
  date: string;
  time: string;
  place: string;
  description: string | null;
  organizerName: string;
  organizerPhone: string | null;
  plan: "Standar" | "Featured";
  status: SubmissionStatus;
  rejectReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
  posterDataUrl?: string | null;
  requirements?: string;
  registrationUrl?: string;
  organizerEmail?: string;
  audience?: string;
  eventMode?: string;

};

export type CreateSubmissionInput = {
  title: string;
  category: string;
  fee: string;
  date: string;
  time: string;
  place: string;
  description: string;
  organizerName: string;
  organizerPhone: string;
  plan: "Standar" | "Featured";
  paymentReference?: string;
  posterDataUrl?: string | null;
  requirements?: string;
  registrationUrl?: string;
  organizerEmail?: string;
  audience?: string;
  eventMode?: string;

};

async function request<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (init.body) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { ...init, headers });
  } catch {
    throw new BackendError(
      0,
      "Server tidak bisa dihubungi. Pastikan backend sedang berjalan (pnpm dev di folder server).",
    );
  }

  const json = await res.json().catch(() => null);

  // Token tidak berlaku lagi: hapus sesi di browser.
  if (res.status === 401 && auth) clearSession();

  if (!res.ok || json?.status === false) {
    throw new BackendError(res.status, json?.message ?? `Permintaan gagal (${res.status}).`);
  }
  return json.data as T;
}

// --- Auth ---
export function loginRequest(email: string, password: string) {
  return request<{ token: string; user: SessionUser }>(
    "/auth/login",
    { method: "POST", body: JSON.stringify({ email, password }) },
    false,
  );
}

export function fetchMe() {
  return request<SessionUser>("/auth/me");
}

// --- Pengajuan (penyelenggara) ---
export function createSubmission(input: CreateSubmissionInput) {
  return request<SubmissionDto>("/submissions", { method: "POST", body: JSON.stringify(input) });
}

export function mySubmissions() {
  return request<SubmissionDto[]>("/submissions/mine");
}

// --- Admin ---
export function adminListSubmissions() {
  return request<SubmissionDto[]>("/admin/submissions");
}

export function adminApprove(id: number, checks: boolean[]) {
  return request<SubmissionDto>(`/admin/submissions/${id}/approve`, { method: "PATCH", body: JSON.stringify({ checks }) });
}

export function adminReject(id: number, reason: string) {
  return request<SubmissionDto>(`/admin/submissions/${id}/reject`, {
    method: "PATCH",
    body: JSON.stringify({ reason }),
  });
}

export function registerRequest(name: string, email: string, password: string, role: string) {
  return request<{ token: string; user: SessionUser }>("/auth/register", { method: "POST", body: JSON.stringify({ name, email, password, role }) }, false);
}

export function googleRequest(credential: string, role: string) {
  return request<{ token: string; user: SessionUser }>("/auth/google", { method: "POST", body: JSON.stringify({ credential, role }) }, false);
}

export function updateAccount(input: { name: string; currentPassword: string; newPassword: string }) {
  return request<SessionUser>("/auth/me", { method: "PATCH", body: JSON.stringify(input) });
}

export function deleteAccount() {
  return request<null>("/auth/me", { method: "DELETE" });
}

// --- Event publik (tanpa login) ---
// Event yang sudah DISETUJUI admin, dipakai Beranda & halaman detail.
export type PublicEventDto = Pick<
  SubmissionDto,
  "id" | "title" | "category" | "fee" | "date" | "time" | "place" | "description" | "organizerName" | "organizerPhone" | "plan" | "posterDataUrl" | "requirements" | "registrationUrl" | "organizerEmail" | "audience" | "eventMode"
>;

export function publicEvents() {
  return request<PublicEventDto[]>("/events", {}, false);
}

export function publicEvent(id: number) {
  return request<PublicEventDto>(`/events/${id}`, {}, false);
}

// --- Edit / hapus event ---
export type EditSubmissionInput = Partial<
  Pick<SubmissionDto, "title" | "category" | "fee" | "date" | "time" | "place" | "description" | "posterDataUrl" | "requirements" | "registrationUrl" | "organizerEmail" | "audience" | "eventMode">
>;

/** Penyelenggara mengedit event miliknya (status kembali Menunggu). */
export function updateSubmission(id: number, input: EditSubmissionInput) {
  return request<SubmissionDto>(`/submissions/${id}`, { method: "PATCH", body: JSON.stringify(input) });
}

/** Penyelenggara menghapus event miliknya. */
export function deleteSubmission(id: number) {
  return request<{ id: number }>(`/submissions/${id}`, { method: "DELETE" });
}

/** Admin menghapus event/pengajuan apa pun. */
export function adminDeleteSubmission(id: number) {
  return request<{ id: number }>(`/admin/submissions/${id}`, { method: "DELETE" });
}

// Bayar pengajuan yang sudah disetujui admin (status -> Disetujui, event tayang)
export function paySubmission(id: number, paymentReference: string) {
  return request<SubmissionDto>(`/submissions/${id}/pay`, { method: "POST", body: JSON.stringify({ paymentReference }) });
}
