import "server-only";

import { cookies } from "next/headers";
import { dogriConfig } from "./client";
import { forwardedIpHeaders } from "./client-ip";

/** httpOnly cookie holding the customer's session token (from store-support's email code). */
export const SESSION_COOKIE = "dogri_session";
const TOKEN_PATTERN = /^sst_[0-9a-f]{64}$/;

/** Edge Function base, e.g. https://<ref>.supabase.co/functions/v1/store-account/v1 */
function functionUrl(name: "store-support" | "store-account" | "store-courier"): string {
  const { base } = dogriConfig();
  return base.replace(/\/store-api\/v1$/, `/${name}/v1`);
}

export async function getSessionToken(): Promise<string | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? "";
  return TOKEN_PATTERN.test(token) ? token : null;
}

export async function setSessionCookie(token: string, expiresAt: string, secure: boolean) {
  const seconds = Math.floor((Date.parse(expiresAt) - Date.now()) / 1000);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: Math.max(60, Math.min(seconds || 0, 30 * 24 * 3600)),
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}

export interface UpstreamResult {
  status: number;
  body: unknown;
}

async function callFunction(
  name: "store-support" | "store-account" | "store-courier",
  method: string,
  path: string,
  body: unknown,
  sessionHeader: Record<string, string>,
  ip?: string
): Promise<UpstreamResult> {
  const { key } = dogriConfig();
  try {
    const res = await fetch(`${functionUrl(name)}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${key}`,
        apikey: key,
        "content-type": "application/json",
        ...sessionHeader,
        ...forwardedIpHeaders(ip),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
    const text = await res.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }
    return { status: res.status, body: parsed };
  } catch {
    return {
      status: 503,
      body: { error: { code: "unavailable", message: "We couldn't reach the store. Please try again." } },
    };
  }
}

/** Email-code sign-in (store-support). */
export function supportCall(path: string, body: unknown, token?: string, ip?: string) {
  return callFunction("store-support", "POST", path, body, token ? { "x-dogri-support-session": token } : {}, ip);
}

export function courierPincode(pin: string, ip?: string) {
  return callFunction("store-courier", "GET", `/pincode?pin=${encodeURIComponent(pin)}`, undefined, {}, ip);
}

/** Signed-in account call (store-account) with the cookie's session token. */
export async function accountCall(
  method: string,
  path: string,
  body?: unknown,
  ip?: string
): Promise<UpstreamResult> {
  const token = await getSessionToken();
  if (!token) {
    return { status: 401, body: { error: { code: "session_invalid", message: "Sign in to continue." } } };
  }
  const result = await callFunction(
    "store-account",
    method,
    path,
    body,
    { "x-dogri-customer-session": token },
    ip
  );
  const code = (result.body as { error?: { code?: string } } | null)?.error?.code;
  if (result.status === 401 && code !== "session_invalid") {
    return {
      status: 503,
      body: { error: { code: "unavailable", message: "We couldn't reach the store. Please try again." } },
    };
  }
  if (result.status === 401) await clearSessionCookie();
  return result;
}

/** Same-origin check for state-changing requests (on top of the SameSite=Lax cookie). */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // same-origin fetches from some browsers omit it for GET; POSTs send it
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

export function jsonResponse(result: UpstreamResult): Response {
  return Response.json(result.body ?? {}, {
    status: result.status,
    headers: { "cache-control": "private, no-store" },
  });
}
