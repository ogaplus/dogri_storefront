import { z } from "zod";
import { clientIp, errorJson, isSameOrigin, noStoreJson, rateLimit } from "@/lib/chat/rate-limit";
import {
  clearSupportCookie,
  getSupportToken,
  publicError,
  setSupportCookie,
  signedInCall,
  supportFetch,
  type Upstream,
} from "@/lib/chat/support-server";
import { SUPPORT_LIMITS } from "@/lib/chat/types";

/**
 * Proxy to DOGRI's store-support API (email-code sign-in, then one conversation with the
 * team). Only the routes below are forwarded, every body is validated here, and the session
 * token stays in an httpOnly cookie. See docs/store-api/support-chat.md in the DOGRI repo.
 *
 *   POST /api/support/auth/request-code   { email }
 *   POST /api/support/auth/verify-code    { email, code, name? }  (sets the cookie)
 *   POST /api/support/auth/sign-out
 *   GET  /api/support/conversation        ?after=<ISO time>
 *   POST /api/support/messages            { body, clientId?, sourcePath? }
 *   POST /api/support/waitlist            { email, collection, sourcePath? }
 */

const MINUTE = 60_000;
const MAX_BODY_BYTES = 8_000;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address.");

const sourcePath = z
  .string()
  .max(200)
  .regex(/^\/[A-Za-z0-9\-._~/%]*$/);

const schemas = {
  contact: z.object({
    name: z.string().trim().min(1, "Enter your name.").max(80),
    email,
    phone: z.string().trim().max(20).optional(),
    topic: z.enum(["order", "product", "sizing", "bulk", "feedback", "other"]).optional(),
    orderNumber: z.string().trim().max(20).optional(),
    message: z.string().trim().min(5, "Write a little more (at least 5 characters).").max(3000),
    sourcePath: z.string().max(200).optional(),
    // Honeypot: real people never fill it.
    website: z.string().max(0).optional(),
  }),
  waitlist: z.object({
    email,
    collection: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80),
    sourcePath: sourcePath.optional(),
    website: z.string().max(0).optional(),
  }),
  requestCode: z.object({ email }),
  verifyCode: z.object({
    email,
    code: z.string().trim().regex(/^[0-9]{6}$/, "Enter the 6-digit code."),
    name: z.string().trim().max(80).optional(),
  }),
  message: z.object({
    body: z.string().trim().min(1, "Write a message first.").max(SUPPORT_LIMITS.message),
    clientId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/).optional(),
    sourcePath: sourcePath.optional(),
  }),
};

function invalid(error: z.ZodError): Response {
  return errorJson(422, "invalid_input", error.issues[0]?.message ?? "Please check what you entered.");
}

function limited(key: string, limit: number, windowMs: number): Response | null {
  const result = rateLimit(key, limit, windowMs);
  return result.ok
    ? null
    : errorJson(429, "rate_limited", "Too many attempts. Please wait a few minutes and try again.", {
        "retry-after": String(result.retryAfter),
      });
}

function relay(upstream: Upstream, ok: number[]): Response {
  return ok.includes(upstream.status)
    ? noStoreJson(upstream.body ?? {}, upstream.status)
    : noStoreJson(publicError(upstream), upstream.status >= 400 ? upstream.status : 502);
}

async function readJson(request: Request): Promise<unknown> {
  const text = await request.text().catch(() => "");
  if (text.length > MAX_BODY_BYTES) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

type Context = { params: Promise<{ path: string[] }> };

async function handle(request: Request, { params }: Context): Promise<Response> {
  const key = (await params).path.join("/");
  const method = request.method;
  const ip = clientIp(request);

  if (method === "POST" && !isSameOrigin(request)) return errorJson(403, "forbidden", "This request isn't allowed.");

  if (method === "POST" && key === "contact") {
    const blocked = limited(`support:contact:ip:${ip}`, 5, 60 * MINUTE);
    if (blocked) return blocked;
    const parsed = schemas.contact.safeParse(await readJson(request));
    if (!parsed.success) return invalid(parsed.error);
    const { website: _honeypot, ...form } = parsed.data;
    void _honeypot;
    const token = (await getSupportToken()) ?? undefined;
    return relay(await supportFetch("POST", "/contact", form, token, ip), [201]);
  }

  if (method === "POST" && key === "waitlist") {
    const blocked = limited(`support:waitlist:ip:${ip}`, 10, 60 * MINUTE);
    if (blocked) return blocked;
    const parsed = schemas.waitlist.safeParse(await readJson(request));
    if (!parsed.success) return invalid(parsed.error);
    const { website: _honeypot, ...form } = parsed.data;
    void _honeypot;
    return relay(await supportFetch("POST", "/waitlist", form, undefined, ip), [201]);
  }

  if (method === "POST" && key === "auth/request-code") {
    const parsed = schemas.requestCode.safeParse(await readJson(request));
    if (!parsed.success) return invalid(parsed.error);
    const blocked =
      limited(`support:code:ip:${ip}`, 5, 15 * MINUTE) ?? limited(`support:code:email:${parsed.data.email}`, 3, 15 * MINUTE);
    if (blocked) return blocked;
    return relay(await supportFetch("POST", "/auth/request-code", { email: parsed.data.email }, undefined, ip), [200]);
  }

  if (method === "POST" && key === "auth/verify-code") {
    const parsed = schemas.verifyCode.safeParse(await readJson(request));
    if (!parsed.success) return invalid(parsed.error);
    const blocked =
      limited(`support:verify:ip:${ip}`, 10, 15 * MINUTE) ??
      limited(`support:verify:email:${parsed.data.email}`, 8, 15 * MINUTE);
    if (blocked) return blocked;
    const upstream = await supportFetch(
      "POST",
      "/auth/verify-code",
      { email: parsed.data.email, code: parsed.data.code, name: parsed.data.name },
      undefined,
      ip
    );
    const data = (upstream.body as { data?: { sessionToken?: string; expiresAt?: string; customer?: unknown } } | null)
      ?.data;
    if (upstream.status !== 200 || !data?.sessionToken || !data.expiresAt) {
      return noStoreJson(publicError(upstream), upstream.status === 200 ? 502 : upstream.status);
    }
    await setSupportCookie(data.sessionToken, data.expiresAt, new URL(request.url).protocol === "https:");
    // The token never goes to the browser.
    return noStoreJson({ data: { customer: data.customer } });
  }

  if (method === "POST" && key === "auth/sign-out") {
    const blocked = limited(`support:signout:${ip}`, 10, MINUTE);
    if (blocked) return blocked;
    // Only the chat session ends here; an account sign-in on this device is left alone.
    const token = await getSupportToken();
    if (token) await supportFetch("POST", "/auth/sign-out", {}, token, ip);
    await clearSupportCookie();
    return noStoreJson({ data: { signedOut: true } });
  }

  if (method === "GET" && key === "conversation") {
    const blocked = limited(`support:thread:${ip}`, 40, MINUTE);
    if (blocked) return blocked;
    const after = new URL(request.url).searchParams.get("after");
    if (after !== null && (after.length > 64 || Number.isNaN(Date.parse(after)))) {
      return errorJson(422, "invalid_after", "after must be a date and time.");
    }
    const { result, via } = await signedInCall(
      "GET",
      `/conversation${after ? `?after=${encodeURIComponent(after)}` : ""}`,
      undefined,
      ip
    );
    if (result.status === 200) {
      const data = (result.body as { data?: Record<string, unknown> } | null)?.data ?? {};
      return noStoreJson({ data: { ...data, via } });
    }
    return relay(result, []);
  }

  if (method === "POST" && key === "messages") {
    const blocked = limited(`support:send:${ip}`, 30, 5 * MINUTE);
    if (blocked) return blocked;
    const parsed = schemas.message.safeParse(await readJson(request));
    if (!parsed.success) return invalid(parsed.error);
    const { result } = await signedInCall(
      "POST",
      "/messages",
      {
        body: parsed.data.body,
        clientId: parsed.data.clientId ?? crypto.randomUUID(),
        sourcePath: parsed.data.sourcePath,
      },
      ip
    );
    return relay(result, [200, 201]);
  }

  return errorJson(404, "unknown_endpoint", "Not found.");
}

export { handle as GET, handle as POST };
