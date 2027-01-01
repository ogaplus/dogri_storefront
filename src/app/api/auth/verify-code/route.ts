import { isSameOrigin, setSessionCookie, supportCall } from "@/lib/dogri/account";
import { clientIp, errorJson, rateLimit } from "@/lib/chat/rate-limit";

const WINDOW_MS = 15 * 60_000;

/** Step 2 of sign-in: check the code, keep the session in an httpOnly cookie. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: { code: "forbidden" } }, { status: 403 });
  const body = (await request.json().catch(() => ({}))) as {
    email?: unknown;
    code?: unknown;
    name?: unknown;
    phone?: unknown;
  };
  const ip = clientIp(request);
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase().slice(0, 254) : "";
  const limits = [rateLimit(`auth:verify:ip:${ip}`, 10, WINDOW_MS), rateLimit(`auth:verify:email:${email}`, 8, WINDOW_MS)];
  const blocked = limits.find((limit) => !limit.ok);
  if (blocked) {
    return errorJson(429, "rate_limited", "Too many attempts. Please wait a few minutes and try again.", {
      "retry-after": String(blocked.retryAfter),
    });
  }
  const result = await supportCall(
    "/auth/verify-code",
    {
      email: body.email,
      code: body.code,
      name: typeof body.name === "string" ? body.name : undefined,
      phone: typeof body.phone === "string" ? body.phone.slice(0, 20) : undefined,
    },
    undefined,
    ip
  );
  const data = (result.body as { data?: { sessionToken?: string; expiresAt?: string; customer?: unknown } })
    ?.data;
  if (result.status !== 200 || !data?.sessionToken || !data.expiresAt) {
    return Response.json(result.body ?? {}, { status: result.status === 200 ? 502 : result.status });
  }
  await setSessionCookie(data.sessionToken, data.expiresAt, new URL(request.url).protocol === "https:");
  // The token never goes to the browser.
  return Response.json({ data: { customer: data.customer } }, { headers: { "cache-control": "private, no-store" } });
}
