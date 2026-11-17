# DOGRI Storefront

The DOGRI e-commerce website (Next.js App Router). Content, products, prices and stock come
from the **DOGRI Store API**, managed in Storefront Studio (the DOGRI admin app).

## Getting started

```bash
cp .env.example .env.local   # fill in DOGRI_API_BASE_URL and DOGRI_ANON_KEY
npm install
npm run dev                  # http://localhost:3000
```

Keep the anon key server-side: never prefix DOGRI variables with `NEXT_PUBLIC_`.

## How it fits together

- `src/lib/dogri/` — server-only Store API client (`client.ts`), data loaders (`catalog.ts`),
  listing filters/sorting (`listing.ts`), link mapping (`links.ts`) and the API types
  (`types.ts`, copied from DOGRI's `docs/store-api/types.ts`).
- Live content is cached for 60 s with the `dogri` tag; `POST /api/dogri-webhook` refreshes
  everything when Studio publishes or rolls back (needs `DOGRI_WEBHOOK_SECRET`).
- `GET /api/dogri-preview?token=…` starts a Studio preview (draft mode); `/api/dogri-preview/exit`
  ends it.
- Browser components fetch through the site's own routes (`/api/products/lines`, `/api/search`,
  `/api/availability`, `/api/products/recommended`), so the key never reaches the browser.
- Bag, wishlist and recently viewed live in localStorage. Prices in the browser are display
  values only; DOGRI prices orders on its server.

## Design

DOGRI palette (logo red `#ac2d2c`, wine `#3a1219` footer, ivory), Manrope + Fraunces, native
scroll (no smooth-scroll library). Homepage order: editorial hero (Studio hero + `home_hero`
banners) → Our Categories → Studio sections (rows, promo banner, bestsellers) → shop by colour →
craft story → reviews → remaining Studio sections → recently viewed → trust strip. Studio controls
the order, visibility and content of its sections. Reveal animations respect
`prefers-reduced-motion`. Reviews: samples show only in dev; real ones go in `src/lib/reviews.ts`.

## Routes

| Route | Page |
| --- | --- |
| `/` | Homepage (Studio sections) |
| `/collections/[handle]` | Collection listing with filters; `/collections/all` = every product |
| `/products/[handle]` | Product page |
| `/pages/[handle]` | Content pages from Studio |
| `/search` | Search |
| `/cart`, `/wishlist` | Bag and wishlist (synced to the account when signed in) |
| `/checkout` | Email-code sign-in → address → server quote → place order |
| `/account`, `/account/orders/[number]` | Orders, saved addresses, profile |

## Customer accounts

Sign-in uses DOGRI's email code (`store-support`); the session token lives in the httpOnly
`dogri_session` cookie. `/api/auth/*` signs in and out; `/api/account/*` forwards an allow-list of
calls to DOGRI's `store-account` function (addresses, bag/wishlist sync, quote, orders).

## Deploying (Vercel)

1. Import the repo in Vercel (framework: Next.js, defaults are fine).
2. Add the environment variables from `.env.example` in Project → Settings → Environment
   Variables **before the first build** (`next.config.ts` reads `DOGRI_API_BASE_URL` at build time
   to allow product image hosts). Set `SITE_URL` to the Vercel/real domain.
3. Deploy. The site reads the **published** Studio release: after a Studio publish, changes appear
   within ~60 s (cache), or instantly if the webhook is set up.
4. Optional instant refresh: set the same random secret as `DOGRI_WEBHOOK_SECRET` on Vercel and
   `STORE_WEBHOOK_SECRET` on the DOGRI Supabase project, with
   `STORE_WEBHOOK_URL=https://<site>/api/dogri-webhook`.
5. Studio preview: point DOGRI's `VITE_STORE_WEBSITE_PREVIEW_URL` at `https://<site>/api/dogri-preview`.
6. Order emails: set `STORE_WEBSITE_URL=https://<site>` on the DOGRI Supabase project so
   "View your order" links work.

## Not connected yet

Online payment (no gateway yet — orders are placed with payment pending), COD, shipping rates
(none entered in Studio yet, so shipping is ₹0), GST.
