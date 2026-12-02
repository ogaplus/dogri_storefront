import { accountCall, isSameOrigin, jsonResponse } from "@/lib/dogri/account";
import { clientIp } from "@/lib/chat/rate-limit";

/**
 * Proxy for the signed-in account API (store-account). Only the routes below are forwarded;
 * the session token is added on the server from the httpOnly cookie.
 */
const ROUTES: { method: string; pattern: RegExp }[] = [
  { method: "GET", pattern: /^me$/ },
  { method: "PATCH", pattern: /^me$/ },
  { method: "GET", pattern: /^addresses$/ },
  { method: "POST", pattern: /^addresses$/ },
  { method: "PATCH", pattern: /^addresses\/[0-9a-f-]{36}$/ },
  { method: "DELETE", pattern: /^addresses\/[0-9a-f-]{36}$/ },
  { method: "GET", pattern: /^bag$/ },
  { method: "PUT", pattern: /^bag$/ },
  { method: "PUT", pattern: /^wishlist$/ },
  { method: "POST", pattern: /^quote$/ },
  { method: "GET", pattern: /^orders$/ },
  { method: "POST", pattern: /^orders$/ },
  { method: "GET", pattern: /^orders\/[A-Z]{2,5}-[0-9]{1,12}$/ },
  { method: "POST", pattern: /^orders\/[A-Z]{2,5}-[0-9]{1,12}\/pay$/ },
  { method: "POST", pattern: /^orders\/[A-Z]{2,5}-[0-9]{1,12}\/pay\/verify$/ },
  { method: "POST", pattern: /^orders\/[A-Z]{2,5}-[0-9]{1,12}\/pay\/cancel$/ },
  { method: "GET", pattern: /^orders\/[A-Z]{2,5}-[0-9]{1,12}\/invoice$/ },
  { method: "POST", pattern: /^orders\/[A-Z]{2,5}-[0-9]{1,12}\/cancel$/ },
  { method: "POST", pattern: /^orders\/[A-Z]{2,5}-[0-9]{1,12}\/concerns$/ },
  { method: "GET", pattern: /^concerns$/ },
  { method: "GET", pattern: /^concerns\/[A-Z]{2,5}-[0-9]{1,12}$/ },
  { method: "POST", pattern: /^concerns\/[A-Z]{2,5}-[0-9]{1,12}\/messages$/ },
  { method: "GET", pattern: /^restock$/ },
  { method: "POST", pattern: /^restock$/ },
  { method: "DELETE", pattern: /^restock\/[0-9a-f-]{36}$/ },
  { method: "GET", pattern: /^notifications$/ },
  { method: "POST", pattern: /^notifications\/read$/ },
];

type Context = { params: Promise<{ path: string[] }> };

async function forward(request: Request, { params }: Context) {
  const path = (await params).path.join("/");
  const method = request.method;
  if (!ROUTES.some((r) => r.method === method && r.pattern.test(path))) {
    return Response.json({ error: { code: "unknown_endpoint", message: "Not found." } }, { status: 404 });
  }
  if (method !== "GET" && !isSameOrigin(request)) {
    return Response.json({ error: { code: "forbidden" } }, { status: 403 });
  }
  const search = new URL(request.url).search;
  const body = method === "GET" || method === "DELETE" ? undefined : await request.json().catch(() => ({}));
  return jsonResponse(await accountCall(method, `/${path}${search}`, body, clientIp(request)));
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
