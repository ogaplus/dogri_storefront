import { clearSessionCookie, getSessionToken, isSameOrigin, supportCall } from "@/lib/dogri/account";
import { clientIp } from "@/lib/chat/rate-limit";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: { code: "forbidden" } }, { status: 403 });
  const token = await getSessionToken();
  if (token) await supportCall("/auth/sign-out", {}, token, clientIp(request));
  await clearSessionCookie();
  return Response.json({ data: { signedOut: true } }, { headers: { "cache-control": "private, no-store" } });
}
