import { isSameOrigin, jsonResponse, supportCall } from "@/lib/dogri/account";

/** Step 1 of sign-in: email a 6-digit code. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: { code: "forbidden" } }, { status: 403 });
  const body = (await request.json().catch(() => ({}))) as { email?: unknown };
  return jsonResponse(await supportCall("/auth/request-code", { email: body.email }));
}
