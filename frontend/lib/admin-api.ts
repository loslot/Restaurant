"use client";

import type { ApiError } from "./types";

// Access token lives in memory only; the refresh token is an httpOnly cookie set by the API.
let token: string | null = null;
let refreshing: Promise<boolean> | null = null;

export class ApiErr extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details: { field: string; message: string }[] = [],
  ) {
    super(message);
  }
}

async function toError(res: Response): Promise<ApiErr> {
  const body = (await res.json().catch(() => null)) as ApiError | null;
  return new ApiErr(res.status, body?.error.code ?? "error", body?.error.message ?? `Request failed (${res.status})`, body?.error.details);
}

export function refresh(): Promise<boolean> {
  refreshing ??= fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin" })
    .then(async (r) => {
      token = r.ok ? ((await r.json()) as { access_token: string }).access_token : null;
      return r.ok;
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export async function login(email: string, password: string) {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw await toError(res);
  token = ((await res.json()) as { access_token: string }).access_token;
}

export async function logout() {
  await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => null);
  token = null;
  window.location.assign("/admin/login");
}

function expired(): never {
  token = null;
  const next = encodeURIComponent(window.location.pathname);
  window.location.assign(`/admin/login?next=${next}`);
  throw new ApiErr(401, "unauthorized", "Your session has expired.");
}

type Init = { method?: string; json?: unknown; form?: FormData; raw?: boolean };

/** Authenticated request to the API. Refreshes the access token once on 401. */
export async function api<T = unknown>(path: string, init: Init = {}, retried = false): Promise<T> {
  if (!token && !retried) await refresh();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (init.json !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(path, {
    method: init.method ?? "GET",
    credentials: "same-origin",
    headers,
    body: init.form ?? (init.json !== undefined ? JSON.stringify(init.json) : undefined),
  });
  if (res.status === 401 && !retried) {
    if (await refresh()) return api<T>(path, init, true);
    expired();
  }
  if (!res.ok) throw await toError(res);
  if (init.raw) return res as unknown as T;
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Multipart upload with progress (fetch can't report upload progress). */
export async function upload<T>(path: string, form: FormData, onProgress?: (pct: number) => void, retried = false): Promise<T> {
  if (!token) await refresh();
  const result = await new Promise<{ status: number; body: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", path);
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => resolve({ status: xhr.status, body: xhr.responseText });
    xhr.onerror = () => reject(new ApiErr(0, "network", "Upload failed — check your connection."));
    xhr.send(form);
  });
  if (result.status === 401 && !retried) {
    if (await refresh()) return upload<T>(path, form, onProgress, true);
    expired();
  }
  const parsed = (() => {
    try {
      return JSON.parse(result.body);
    } catch {
      return null;
    }
  })();
  if (result.status >= 400) {
    const e = (parsed as ApiError | null)?.error;
    throw new ApiErr(result.status, e?.code ?? "error", e?.message ?? `Upload failed (${result.status})`, e?.details);
  }
  return parsed as T;
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
