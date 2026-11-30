export interface AccountUser {
  id: number;
  email: string;
}

export interface ScanRecord {
  id: number;
  url: string;
  prediction: "Safe" | "Phishing";
  confidence: number;
  risk: "Low" | "Medium" | "High";
  reason: string;
  created_at: string;
}

export interface HistoryResponse {
  scans: ScanRecord[];
  pagination: {
    page: number;
    per_page: number;
    total: number;
    pages: number;
    has_next: boolean;
    has_previous: boolean;
  };
}

const API = (import.meta.env["VITE_PREDICT_API_URL"] as string | undefined)
  ?.trim().replace(/\/predict\/?$/, "") || "/api";
let csrfToken: string | null = null;

export function notifyAccountChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("phishield-account-changed"));
}

async function csrf(): Promise<string> {
  if (csrfToken) return csrfToken;
  const response = await fetch(`${API}/auth/csrf`, { credentials: "include" });
  const payload = await response.json() as { csrf_token?: string };
  if (!response.ok || !payload.csrf_token) throw new Error("Unable to establish a secure session.");
  csrfToken = payload.csrf_token;
  return csrfToken;
}

export async function accountRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);
  if (init.body) headers.set("Content-Type", "application/json");
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) headers.set("X-CSRFToken", await csrf());
  const response = await fetch(`${API}${path}`, {
    ...init, method, headers, credentials: "include", redirect: "error",
  });
  if (response.status === 401) throw new Error("Sign in to view your scans.");
  if (!response.ok) {
    if (response.status === 400) csrfToken = null;
    let message = "The request could not be completed.";
    try { const payload = await response.json() as { message?: string }; message = payload.message ?? message; }
    catch { /* Non-JSON error response. */ }
    throw new Error(message);
  }
  if (response.headers.get("content-type")?.includes("text/csv")) return await response.blob() as T;
  const payload = await response.json() as { status?: string; message?: string } & T;
  return payload;
}

export async function refreshCsrf() {
  csrfToken = null;
  return csrf();
}

export async function csrfHeader() {
  return csrf();
}
