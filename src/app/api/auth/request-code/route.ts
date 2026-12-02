import { isSameOrigin, jsonResponse, supportCall } from "@/lib/dogri/account";
import { clientIp, errorJson, rateLimit } from "@/lib/chat/rate-limit";

const WINDOW_MS = 15 * 60_000;

/** Step 1 of sign-in: email a 6-digit code. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: { code: "forbidden" } }, { status: 403 });
  const body = (await request.json().catch(() => ({}))) as { email?: unknown };
  const ip = clientIp(request);
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase().slice(0, 254) : "";
  const limits = [rateLimit(`auth:code:ip:${ip}`, 5, WINDOW_MS), rateLimit(`auth:code:email:${email}`, 3, WINDOW_MS)];
  const blocked = limits.find((limit) => !limit.ok);
  if (blocked) {
    return errorJson(429, "rate_limited", "Too many attempts. Please wait a few minutes and try again.", {
      "retry-after": String(blocked.retryAfter),
    });
  }
  return jsonResponse(await supportCall("/auth/request-code", { email: body.email }, undefined, ip));
}
