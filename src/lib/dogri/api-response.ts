import "server-only";

import { DogriApiError } from "./client";
import { isHandle } from "./links";

/** JSON for the website's own /api routes. Never cached by browsers or CDNs. */
export function json(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}

export function apiError(scope: string, error: unknown): Response {
  const status = error instanceof DogriApiError && error.status === 429 ? 429 : 502;
  console.error(`[dogri] ${scope}:`, error instanceof Error ? error.message : error);
  return json({ error: "Store data is unavailable right now." }, status);
}

export function handlesParam(request: Request, max: number): string[] {
  const raw = new URL(request.url).searchParams.get("handles") ?? "";
  return [
    ...new Set(
      raw
        .split(",")
        .map((h) => h.trim())
        .filter(isHandle)
    ),
  ].slice(0, max);
}
