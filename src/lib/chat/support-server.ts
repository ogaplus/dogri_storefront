import "server-only";

import { cookies } from "next/headers";
import { dogriConfig } from "@/lib/dogri/client";

/**
 * Server side of the live chat with the DOGRI team (the store-support API).
 *
 * The browser never sees the support token: it lives in an httpOnly cookie on this site and is
 * added to upstream calls here. Calls go server to server without an Origin header, so the
 * API's browser-origin allow list (STORE_API_ALLOWED_ORIGINS) does not apply to them.
 */

/** httpOnly cookie that holds the chat session token. Only sent to /api/support. */
export const SUPPORT_COOKIE = "dogri_support_session";
const SUPPORT_COOKIE_PATH = "/api/support";
/** The account sign-in uses the same email-code API, so its token works for chat too. */
const ACCOUNT_COOKIE = "dogri_session";
const TOKEN_PATTERN = /^sst_[0-9a-f]{64}$/;
const UPSTREAM_TIMEOUT_MS = 10_000;

/** https://<ref>.supabase.co/functions/v1/store-support/v1, from DOGRI_SUPPORT_BASE_URL or the store API URL. */
export function supportBaseUrl(): string {
  const override = process.env.DOGRI_SUPPORT_BASE_URL?.trim().replace(/\/+$/, "");
  if (override) return override;
  const { base } = dogriConfig();
  if (!/\/store-api\/v1$/.test(base)) {
    throw new Error("Set DOGRI_SUPPORT_BASE_URL: it can't be derived from DOGRI_API_BASE_URL.");
  }
  return base.replace(/\/store-api\/v1$/, "/store-support/v1");
}

export type SessionVia = "support" | "account";

export interface Upstream {
  status: number;
  body: unknown;
}

const UNAVAILABLE: Upstream = {
  status: 503,
  body: { error: { code: "unavailable", message: "We couldn't reach our team's chat. Please try again in a moment." } },
};

export async function supportFetch(
  method: "GET" | "POST",
  path: string,
  body?: unknown,
  token?: string,
  ip?: string
): Promise<Upstream> {
  let url: string;
  let key: string;
  try {
    url = `${supportBaseUrl()}${path}`;
    key = dogriConfig().key;
  } catch (error) {
    console.error("[support]", error instanceof Error ? error.message : error);
    return UNAVAILABLE;
  }
  try {
    const response = await fetch(url, {
      method,
      headers: {
        authorization: `Bearer ${key}`,
        apikey: key,
        "content-type": "application/json",
        ...(token ? { "x-dogri-support-session": token } : {}),
        // Lets the API's per-visitor limits see the customer rather than this server.
        ...(ip && ip !== "unknown" ? { "x-forwarded-for": ip } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    const text = await response.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }
    return { status: response.status, body: parsed };
  } catch {
    return UNAVAILABLE;
  }
}

/** Error body safe to show a customer: the API's own message, or a generic one. */
export function publicError(upstream: Upstream): { error: { code: string; message: string } } {
  const error = (upstream.body as { error?: { code?: unknown; message?: unknown } } | null)?.error;
  if (error && typeof error.code === "string" && typeof error.message === "string") {
    return { error: { code: error.code, message: error.message } };
  }
  return { error: { code: "server_error", message: "Something went wrong. Please try again." } };
}

async function readToken(name: string): Promise<string | null> {
  const value = (await cookies()).get(name)?.value ?? "";
  return TOKEN_PATTERN.test(value) ? value : null;
}

export async function setSupportCookie(token: string, expiresAt: string, secure: boolean) {
  const seconds = Math.floor((Date.parse(expiresAt) - Date.now()) / 1000);
  (await cookies()).set(SUPPORT_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: SUPPORT_COOKIE_PATH,
    maxAge: Math.max(60, Math.min(Number.isFinite(seconds) ? seconds : 0, 30 * 24 * 3600)),
  });
}

export async function clearSupportCookie() {
  (await cookies()).set(SUPPORT_COOKIE, "", { httpOnly: true, path: SUPPORT_COOKIE_PATH, maxAge: 0 });
}

export async function getSupportToken(): Promise<string | null> {
  return readToken(SUPPORT_COOKIE);
}

/**
 * A signed-in call: tries the chat session first, then the account session (same API, same
 * kind of token). A chat session the API no longer accepts is cleared.
 */
export async function signedInCall(
  method: "GET" | "POST",
  path: string,
  body: unknown,
  ip: string
): Promise<{ result: Upstream; via: SessionVia | null }> {
  const candidates: { token: string; via: SessionVia }[] = [];
  const support = await readToken(SUPPORT_COOKIE);
  if (support) candidates.push({ token: support, via: "support" });
  const account = await readToken(ACCOUNT_COOKIE);
  if (account) candidates.push({ token: account, via: "account" });

  for (const candidate of candidates) {
    const result = await supportFetch(method, path, body, candidate.token, ip);
    if (result.status === 401) {
      if (candidate.via === "support") await clearSupportCookie();
      continue;
    }
    return { result, via: candidate.via };
  }
  return {
    result: { status: 401, body: { error: { code: "session_invalid", message: "Sign in again." } } },
    via: null,
  };
}
