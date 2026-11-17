import { cookies, draftMode } from "next/headers";
import { PREVIEW_COOKIE, PREVIEW_TOKEN_PATTERN, dogriConfig } from "@/lib/dogri/client";
import type { PreviewInfo } from "@/lib/dogri/types";

const NO_STORE = { "cache-control": "private, no-store", "referrer-policy": "no-referrer" };

function text(message: string, status: number) {
  return new Response(message, { status, headers: { ...NO_STORE, "content-type": "text/plain" } });
}

/**
 * Entry point for "Preview on website" in Storefront Studio:
 * GET /api/dogri-preview?token=dpt_… → checks the token, stores it in an httpOnly cookie,
 * turns on draft mode and redirects to the home page without the token in the URL.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token") ?? "";
  if (!PREVIEW_TOKEN_PATTERN.test(token)) return text("Invalid preview link.", 400);

  const { base, key } = dogriConfig();
  let res: Response;
  try {
    res = await fetch(`${base}/preview/store`, {
      headers: { authorization: `Bearer ${key}`, apikey: key, "x-dogri-preview-token": token },
      cache: "no-store",
    });
  } catch {
    return text("Preview is unavailable right now.", 503);
  }
  if (res.status === 401) {
    return text("This preview link has expired. Open a new preview from Storefront Studio.", 401);
  }
  if (!res.ok) return text("Preview is unavailable right now.", 503);

  const { meta } = (await res.json()) as { meta: { preview?: PreviewInfo } };
  const secondsLeft = meta.preview
    ? Math.floor((Date.parse(meta.preview.expiresAt) - Date.now()) / 1000)
    : 0;
  const maxAge = Math.max(0, Math.min(secondsLeft, 1800));
  if (maxAge === 0) return text("This preview link has expired.", 401);

  (await cookies()).set(PREVIEW_COOKIE, token, {
    httpOnly: true,
    secure: url.protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge,
  });
  (await draftMode()).enable();

  return new Response(null, { status: 303, headers: { ...NO_STORE, location: "/" } });
}
