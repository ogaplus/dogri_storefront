# Website (template-2) — bugs and security findings

Found 2 Dec 2026 by unit tests (`npx vitest run`) and a security review. **All 8 fixed 2 Dec 2026 (not deployed yet)** — 24/24 tests pass, tsc + eslint + next build clean. Bug 1 needs the same random value in `DOGRI_PROXY_SECRET` (Vercel, website) and `STORE_PROXY_SECRET` (Supabase secret) plus a store-support deploy; bug 4's server check needs migration 20261202130000. Bug 6 is hardened per server instance; a shared limit needs Upstash / Vercel WAF.

| S.No | Severity | Area | Bug | Where | Found by |
|---|---|---|---|---|---|
| 1 | High | Login / security | All customers share one OTP limit. `/api/auth/request-code` (checkout + account sign-in) doesn't pass the shopper's IP, and store-support reads `cf-connecting-ip` first, which is the website server's IP. The per-IP cap (20 codes an hour) is then hit by everyone together, so sign-in codes stop for all shoppers. The website routes `/api/auth/*` also have no rate limit of their own. | src/app/api/auth/request-code, verify-code; src/lib/dogri/account.ts; admin repo supabase/functions/store-api/http.ts clientIp | review |
| 2 | Medium | Security | jsPDF 3.0.1 has a critical known vulnerability (DoS, path traversal, PDF injection). Upgrade to 4.x. | package.json, src/lib/invoice-pdf.ts | npm audit |
| 3 | Medium | Security | No security headers: no CSP, no frame-ancestors / X-Frame-Options (the site can be framed for clickjacking), no HSTS, nosniff, Referrer-Policy or Permissions-Policy. | next.config.ts / vercel.json | review |
| 4 | Medium | Checkout / GST | GSTIN check is loose (`[A-Z0-9]{10}` instead of the PAN pattern) and has no check digit, and the server accepts any text. A mistyped GSTIN can be printed on the tax invoice. | src/app/checkout/page.tsx GSTIN_RE; admin repo store checkout (no format check) | review |
| 5 | Low | Bag | "This product is no longer available." stays on the line after the product is back on sale. | src/store/cart-store.ts syncLines | cart.test.ts |
| 6 | Low | Security / cost | Chat rate limit lives in one server instance's memory (each instance has its own), so the chat API can be called far more than 20 per 5 min per IP; the limiter also clears every bucket once it holds 5000 keys. | src/lib/chat/rate-limit.ts | review |
| 7 | Low | Security | Private-preview password page (`/__unlock`) has no limit on wrong tries. Only matters while SITE_PASSWORD is set. | src/proxy.ts | review |
| 8 | Low | Security / cost | Image optimizer accepts any `*.r2.dev` host, so anyone's R2 images can be resized through this site's Vercel image quota. | next.config.ts remotePatterns | review |

## Checked and fine
Bag add / merge / cap 10 / size change / totals / price-change notice, currency choice + broken
feed guard + formatting, set pricing (without dupatta / pant), gift wrap per piece / box / order,
delivery estimate zones, GSTIN vs billing state / PIN / country, shop filters + sort + URL params,
labels, SEO text clip, ratings, look-alike spreading, links. Existing tests (support hours, chat
intents) pass.

Security: account proxy allow-lists routes and keeps the session token in an httpOnly SameSite=Lax
cookie (never sent to the browser); POSTs check same-origin; every customer API call is scoped to
the session customer server-side (orders, invoice); OTP has 5 tries per code and per-email limits;
CMS HTML is built by a server renderer that escapes text and allows only safe links / images; CMS
link URLs are limited to https / http / mailto in the database; webhook checks an HMAC signature
with a time window and replay guard; API inputs are size-limited; errors don't leak details;
Store API and chat keys stay on the server.
