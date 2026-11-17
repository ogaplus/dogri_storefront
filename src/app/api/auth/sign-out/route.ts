import { clearSessionCookie, getSessionToken, isSameOrigin, supportCall } from "@/lib/dogri/account";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: { code: "forbidden" } }, { status: 403 });
  const token = await getSessionToken();
  if (token) await supportCall("/auth/sign-out", {}, token);
  await clearSessionCookie();
  return Response.json({ data: { signedOut: true } }, { headers: { "cache-control": "private, no-store" } });
}
