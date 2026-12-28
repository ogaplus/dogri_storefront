import { dogriConfig } from "@/lib/dogri/client";
import { storePhotoPath } from "@/lib/dogri/feed/images";

export const maxDuration = 60;

const ATTEMPTS = 2;
const TIMEOUT_MS = 25_000;

function failure(status: number): Response {
  return new Response(null, { status, headers: { "cache-control": "no-store" } });
}

async function loadPhoto(url: URL): Promise<Response> {
  const upstream = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (upstream.status === 404) return failure(404);
  const type = upstream.headers.get("content-type") ?? "";
  if (!upstream.ok || !type.startsWith("image/")) throw new Error(`photo returned ${upstream.status}`);
  const photo = await upstream.arrayBuffer();
  return new Response(photo, {
    headers: {
      "content-type": type,
      "content-length": String(photo.byteLength),
      "cache-control": "public, max-age=86400, s-maxage=2592000",
    },
  });
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const path = storePhotoPath((await params).file);
  if (!path) return failure(404);
  const url = new URL(path, dogriConfig().base);
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await loadPhoto(url);
    } catch (error) {
      if (attempt >= ATTEMPTS) {
        console.error(`[dogri] feed photo: ${String(error)}`);
        return failure(502);
      }
    }
  }
}
