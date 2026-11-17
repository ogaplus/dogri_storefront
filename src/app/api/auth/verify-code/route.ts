import { isSameOrigin, setSessionCookie, supportCall } from "@/lib/dogri/account";

/** Step 2 of sign-in: check the code, keep the session in an httpOnly cookie. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: { code: "forbidden" } }, { status: 403 });
  const body = (await request.json().catch(() => ({}))) as {
    email?: unknown;
    code?: unknown;
    name?: unknown;
  };
  const result = await supportCall("/auth/verify-code", {
    email: body.email,
    code: body.code,
    name: typeof body.name === "string" ? body.name : undefined,
  });
  const data = (result.body as { data?: { sessionToken?: string; expiresAt?: string; customer?: unknown } })
    ?.data;
  if (result.status !== 200 || !data?.sessionToken || !data.expiresAt) {
    return Response.json(result.body ?? {}, { status: result.status === 200 ? 502 : result.status });
  }
  await setSessionCookie(data.sessionToken, data.expiresAt, new URL(request.url).protocol === "https:");
  // The token never goes to the browser.
  return Response.json({ data: { customer: data.customer } }, { headers: { "cache-control": "private, no-store" } });
}
