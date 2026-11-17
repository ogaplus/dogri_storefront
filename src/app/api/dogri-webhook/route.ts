import { createHmac, timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { DOGRI_TAG } from "@/lib/dogri/client";
import type { DogriWebhookPayload } from "@/lib/dogri/types";

/** Signatures older or newer than this are rejected (replay protection). */
const TOLERANCE_SECONDS = 300;

/*
 * Best-effort memory of processed deliveries and the newest release applied. It resets when
 * the server restarts; that is safe because revalidating twice is harmless.
 * TODO: move to a shared store (e.g. Vercel KV) if the site runs on many instances.
 */
const seenDeliveries = new Map<string, number>();
let lastRelease = 0;

function verifySignature(header: string | null, rawBody: string, secret: string): boolean {
  if (!header) return false;
  let timestamp = 0;
  const signatures: string[] = [];
  for (const part of header.split(",")) {
    const [name, value] = part.trim().split("=", 2);
    if (name === "t") timestamp = Number(value);
    if (name === "v1" && value) signatures.push(value);
  }
  if (!Number.isFinite(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > TOLERANCE_SECONDS) {
    return false;
  }
  const expected = Buffer.from(
    createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex"),
    "utf8"
  );
  return signatures.some((signature) => {
    const given = Buffer.from(signature.toLowerCase(), "utf8");
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

function remember(deliveryId: string) {
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  for (const [id, at] of seenDeliveries) if (at < cutoff) seenDeliveries.delete(id);
  seenDeliveries.set(deliveryId, Date.now());
}

/** Receives release.published / release.rolled_back from DOGRI and refreshes the whole site. */
export async function POST(request: Request) {
  const secret = process.env.DOGRI_WEBHOOK_SECRET?.trim();
  if (!secret) return new Response("Webhook secret is not configured", { status: 503 });

  const rawBody = await request.text(); // raw text: re-serialised JSON breaks the signature
  if (!verifySignature(request.headers.get("x-dogri-signature"), rawBody, secret)) {
    return new Response("Invalid signature", { status: 401 });
  }

  let payload: DogriWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as DogriWebhookPayload;
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }
  const deliveryId = request.headers.get("x-dogri-delivery") ?? "";
  if (!deliveryId || payload.deliveryId !== deliveryId) {
    return new Response("Delivery id mismatch", { status: 400 });
  }

  if (seenDeliveries.has(deliveryId)) return Response.json({ ok: true, duplicate: true });
  remember(deliveryId);

  if (payload.event !== "release.published" && payload.event !== "release.rolled_back") {
    return Response.json({ ok: true, ignored: payload.event }); // webhook.test and future events
  }
  const release = payload.release?.number ?? 0;
  if (release <= lastRelease) return Response.json({ ok: true, stale: true });
  lastRelease = release;

  // Expire every DOGRI response now, then re-render pages on their next visit.
  revalidateTag(DOGRI_TAG, { expire: 0 });
  revalidatePath("/", "layout");
  return Response.json({ ok: true, release });
}
