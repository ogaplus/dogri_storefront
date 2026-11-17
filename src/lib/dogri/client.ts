import "server-only";

import { cookies, draftMode } from "next/headers";
import type { ErrorResponse, Meta } from "./types";

/** Every cached DOGRI fetch carries this tag, so one webhook can refresh the whole site. */
export const DOGRI_TAG = "dogri";
/** httpOnly cookie that holds the CMS preview token while draft mode is on. */
export const PREVIEW_COOKIE = "dogri_preview";
export const PREVIEW_TOKEN_PATTERN = /^dpt_[0-9a-f]{64}$/;

/** Seconds a cached response may be reused before it is fetched again (webhook purges sooner). */
const CONTENT_TTL = 60;

export class DogriApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "DogriApiError";
  }
}

export function dogriConfig() {
  const base = process.env.DOGRI_API_BASE_URL?.trim().replace(/\/+$/, "");
  const key = process.env.DOGRI_ANON_KEY?.trim();
  if (!base || !key) {
    throw new Error(
      "DOGRI_API_BASE_URL and DOGRI_ANON_KEY must be set (see .env.example)."
    );
  }
  return { base, key };
}

/** The preview token, only while draft mode is on and the cookie holds a well-formed token. */
export async function getPreviewToken(): Promise<string | null> {
  const { isEnabled } = await draftMode();
  if (!isEnabled) return null;
  const token = (await cookies()).get(PREVIEW_COOKIE)?.value ?? "";
  return PREVIEW_TOKEN_PATTERN.test(token) ? token : null;
}

type Query = Record<string, string | number | undefined | null>;

interface FetchOptions {
  /** Cache lifetime in seconds for live (non-preview) requests. */
  revalidate?: number;
  /** Force the live API even when a preview is active. */
  live?: boolean;
}

/**
 * GET one Store API path (for example "/products") and return its envelope.
 * Live requests are cached and tagged; preview requests are never cached.
 */
export async function dogriGet<T>(
  path: string,
  query: Query = {},
  options: FetchOptions = {}
): Promise<{ data: T; meta: Meta }> {
  const { base, key } = dogriConfig();
  const token = options.live ? null : await getPreviewToken();

  const url = new URL(`${base}${token ? "/preview" : ""}${path}`);
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(name, String(value));
    }
  }

  const headers: Record<string, string> = {
    authorization: `Bearer ${key}`,
    apikey: key,
    accept: "application/json",
  };
  if (token) headers["x-dogri-preview-token"] = token;

  const response = await fetch(
    url,
    token
      ? { headers, cache: "no-store" }
      : {
          headers,
          next: { revalidate: options.revalidate ?? CONTENT_TTL, tags: [DOGRI_TAG] },
        }
  );

  if (!response.ok) {
    let code = `http_${response.status}`;
    let message = `DOGRI Store API ${path} failed with ${response.status}`;
    try {
      const body = (await response.json()) as ErrorResponse;
      code = body.error?.code ?? code;
      message = body.error?.message ?? message;
    } catch {
      // Non-JSON error body: keep the generic message.
    }
    // An expired or revoked preview must not break the page: fall back to live content.
    if (token && code === "invalid_preview_token") {
      return dogriGet<T>(path, query, { ...options, live: true });
    }
    throw new DogriApiError(response.status, code, message);
  }

  return (await response.json()) as { data: T; meta: Meta };
}

export function isNotFound(error: unknown): boolean {
  return error instanceof DogriApiError && error.status === 404;
}
