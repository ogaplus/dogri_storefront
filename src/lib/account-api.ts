"use client";

/** Browser client for the website's own /api/auth and /api/account routes. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly field: string | null = null
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const accountCache = new Map<string, unknown>();
const accountInflight = new Map<string, Promise<unknown>>();

export function peekAccount<T>(path: string): T | undefined {
  return accountCache.get(path) as T | undefined;
}

export function loadAccount<T>(path: string): Promise<T> {
  const running = accountInflight.get(path);
  if (running) return running as Promise<T>;
  const request = api<T>("GET", path)
    .then((data) => {
      accountCache.set(path, data);
      return data;
    })
    .finally(() => accountInflight.delete(path));
  accountInflight.set(path, request);
  return request;
}

export function prefetchAccount(path: string): void {
  if (accountCache.has(path) || accountInflight.has(path)) return;
  void loadAccount(path).catch(() => undefined);
}

export function clearAccountCache(): void {
  accountCache.clear();
  accountInflight.clear();
}

export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  if (method !== "GET") clearAccountCache();
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "network", "You seem to be offline. Check your connection and try again.");
  }
  const json = (await res.json().catch(() => null)) as
    | { data?: T; error?: { code?: string; message?: string; field?: string | null } }
    | null;
  if (!res.ok || !json || json.error) {
    throw new ApiError(
      res.status,
      json?.error?.code ?? "error",
      json?.error?.message ?? "Something went wrong. Please try again.",
      json?.error?.field ?? null
    );
  }
  return json.data as T;
}

export const ORDER_STATUS_LABEL: Record<string, string> = {
  placed: "Order placed",
  unfulfilled: "Order placed",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
};

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  pending: "Payment pending",
  paid: "Paid",
  failed: "Payment failed",
  refunded: "Refunded",
};
