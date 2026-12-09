import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Private preview gate. When SITE_PASSWORD is set (Vercel env), every page asks for the password
 * once; the right one stores a 30-day cookie. Without SITE_PASSWORD (local dev) the site is open.
 * Every response also carries "noindex" while the gate is on, so search engines skip the preview.
 * To launch publicly: remove SITE_PASSWORD and redeploy.
 */

const COOKIE = "dogri_preview_pass";
const UNLOCK_PATH = "/__unlock";
const MAX_AGE = 60 * 60 * 24 * 30;
const UNLOCK_LIMIT = 10;
const UNLOCK_WINDOW_MS = 15 * 60 * 1000;
const failedUnlocks = new Map<string, { count: number; resetAt: number }>();

function visitorIp(request: NextRequest): string {
  return (
    request.headers.get("x-real-ip")?.trim() ||
    (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() ||
    "unknown"
  );
}

function unlockLocked(ip: string, now: number): boolean {
  const entry = failedUnlocks.get(ip);
  return Boolean(entry && entry.resetAt > now && entry.count >= UNLOCK_LIMIT);
}

function recordFailedUnlock(ip: string, now: number) {
  if (failedUnlocks.size > 5000) {
    for (const [key, entry] of failedUnlocks) if (entry.resetAt <= now) failedUnlocks.delete(key);
  }
  const entry = failedUnlocks.get(ip);
  if (!entry || entry.resetAt <= now) failedUnlocks.set(ip, { count: 1, resetAt: now + UNLOCK_WINDOW_MS });
  else entry.count += 1;
}

/** Look of the password page (Template 2: brand red on ivory). */
const THEME = { bg: "#ffffff", ink: "#2e2422", accent: "#a0241e", muted: "#6f6461", line: "#e7e2dc" };

const digest = (value: string) => createHash("sha256").update(`dogri-preview:${value}`).digest();

function same(a: Buffer, b: Buffer) {
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Only same-site paths, never "//evil.com". */
function safeNext(value: FormDataEntryValue | string | null): string {
  const next = typeof value === "string" ? value : "/";
  return next.startsWith("/") && !next.startsWith("//") && !next.startsWith(UNLOCK_PATH) ? next : "/";
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function gatePage(next: string, state: "idle" | "failed" | "locked"): NextResponse {
  const t = THEME;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Private preview</title>
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:${t.bg};color:${t.ink};font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;padding:24px}
main{width:100%;max-width:360px;text-align:center}h1{font:400 22px/1.3 Lato,system-ui,sans-serif;margin:0 0 6px;letter-spacing:.02em}p{margin:0 0 22px;color:${t.muted};font-size:13px}
form{display:flex;flex-direction:column;gap:10px}input{height:46px;border:1px solid ${t.line};background:#fff;padding:0 14px;font-size:15px;color:${t.ink};outline:none}input:focus{border-color:${t.accent}}
button{height:46px;border:0;background:${t.accent};color:#fff;font-weight:700;letter-spacing:.18em;text-transform:uppercase;font-size:12px;cursor:pointer}button:hover{filter:brightness(.92)}
.err{color:${t.accent};font-size:13px;margin:0 0 12px}
.pw{position:relative;display:flex}.pw input{flex:1;width:100%;padding-right:48px}
.pw .eye{position:absolute;right:0;top:0;width:46px;height:46px;display:grid;place-items:center;background:transparent;color:${t.muted};letter-spacing:0}.pw .eye:hover{filter:none;color:${t.ink}}
.pw .eye svg{width:18px;height:18px}.pw .eye .off,.pw.show .eye .on{display:none}.pw.show .eye .off{display:block}
.by{position:fixed;right:20px;bottom:20px;margin:0;display:inline-flex;background:#fff;align-items:center;gap:8px;padding:7px 14px;border:1px solid ${t.line};border-radius:999px;font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:${t.muted}}
.by b{color:${t.accent};letter-spacing:.12em}.by svg{width:13px;height:13px;color:${t.accent}}</style></head>
<body><main><h1>This preview is private</h1><p>Enter the password you were given to view the website.</p>
${state === "failed" ? '<p class="err" role="alert">That password isn’t right. Please try again.</p>' : state === "locked" ? '<p class="err" role="alert">Too many wrong tries. Please wait 15 minutes and try again.</p>' : ""}
<form method="post" action="${UNLOCK_PATH}"><input type="hidden" name="next" value="${escapeHtml(next)}"><div class="pw"><input id="pw" type="password" name="password" placeholder="Password" aria-label="Password" autocomplete="current-password" required autofocus><button type="button" class="eye" aria-label="Show password" aria-pressed="false"><svg class="on" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg><svg class="off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 19c-6.5 0-10-7-10-7a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/></svg></button></div><button type="submit">Enter</button></form>
<script>(function(){var w=document.querySelector(".pw"),i=document.getElementById("pw"),b=w.querySelector(".eye");b.addEventListener("click",function(){var s=i.type==="password";i.type=s?"text":"password";w.classList.toggle("show",s);b.setAttribute("aria-pressed",String(s));b.setAttribute("aria-label",s?"Hide password":"Show password");i.focus();});})();</script>
<p class="by"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg><b>Sohail</b></p></main></body></html>`;
  return new NextResponse(html, {
    status: state === "locked" ? 429 : 401,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" },
  });
}

export async function proxy(request: NextRequest) {
  const password = process.env.SITE_PASSWORD;
  if (!password) return NextResponse.next();

  const expected = digest(password);
  const { pathname, search } = request.nextUrl;

  if (pathname === UNLOCK_PATH && request.method === "POST") {
    const form = await request.formData().catch(() => null);
    const given = form?.get("password");
    const next = safeNext(form?.get("next") ?? "/");
    const ip = visitorIp(request);
    const now = Date.now();
    if (unlockLocked(ip, now)) return gatePage(next, "locked");
    if (typeof given === "string" && same(digest(given), expected)) {
      failedUnlocks.delete(ip);
      const response = NextResponse.redirect(new URL(next, request.url), 303);
      response.cookies.set(COOKIE, expected.toString("hex"), {
        httpOnly: true,
        secure: request.nextUrl.protocol === "https:",
        sameSite: "lax",
        path: "/",
        maxAge: MAX_AGE,
      });
      return response;
    }
    recordFailedUnlock(ip, now);
    return gatePage(next, "failed");
  }

  const cookie = request.cookies.get(COOKIE)?.value ?? "";
  if (/^[0-9a-f]{64}$/.test(cookie) && same(Buffer.from(cookie, "hex"), expected)) {
    const response = NextResponse.next();
    response.headers.set("x-robots-tag", "noindex, nofollow");
    return response;
  }

  // API calls without the cookie get a plain 401; pages get the password form.
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: { code: "preview_locked", message: "This preview is private." } }, { status: 401 });
  }
  return gatePage(safeNext(pathname + search), "idle");
}

export const config = {
  matcher: [
    // Everything except static assets, public files, robots.txt and the Studio release webhook
    // (Studio calls it server to server and has no preview cookie).
    "/((?!_next/static|_next/image|favicon\\.ico|icon\\.png|apple-icon\\.png|brand/|robots\\.txt|api/dogri-webhook).*)",
  ],
};
