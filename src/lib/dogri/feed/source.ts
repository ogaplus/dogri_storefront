import "server-only";

import { DogriApiError, dogriGet, isNotFound } from "@/lib/dogri/client";
import type { Availability, AvailabilityResult, ProductDetail, Sitemap } from "@/lib/dogri/types";

const CONCURRENCY = 8;
const ATTEMPTS = 3;
const RETRY_DELAY_MS = 500;
const REQUEST_TIMEOUT_MS = 10_000;
const AVAILABILITY_BATCH = 50;
const REUSE_MS = 60_000;

function withTimeout<T>(request: Promise<T>, path: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${path} timed out`)), REQUEST_TIMEOUT_MS);
  });
  return Promise.race([request, timeout]).finally(() => clearTimeout(timer));
}

function isPermanent(error: unknown): boolean {
  return error instanceof DogriApiError && error.status < 500 && error.status !== 429;
}

async function get<T>(path: string, query: Record<string, string> = {}): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const { data } = await withTimeout(dogriGet<T>(path, query, { live: true, revalidate: 0 }), path);
      return data;
    } catch (error) {
      if (isPermanent(error) || attempt >= ATTEMPTS) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * RETRY_DELAY_MS));
    }
  }
}

async function mapInOrder<T, R>(items: T[], work: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  let failed = false;
  const worker = async () => {
    while (!failed && next < items.length) {
      const index = next;
      next += 1;
      try {
        results[index] = await work(items[index]);
      } catch (error) {
        failed = true;
        throw error;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, worker));
  return results;
}

async function loadProduct(handle: string): Promise<ProductDetail | null> {
  try {
    return await get<ProductDetail>(`/products/${encodeURIComponent(handle)}`);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

async function loadStock(handles: string[]): Promise<Map<string, Availability>> {
  const batches: string[][] = [];
  for (let i = 0; i < handles.length; i += AVAILABILITY_BATCH) {
    batches.push(handles.slice(i, i + AVAILABILITY_BATCH));
  }
  const results = await mapInOrder(batches, (batch) =>
    get<AvailabilityResult>("/availability", { handles: batch.join(",") })
  );
  return new Map(
    results.flatMap(({ items }) =>
      items.flatMap((item) =>
        item.options.map((option) => [`${item.handle}|${option.code}`, option.availability] as const)
      )
    )
  );
}

async function loadProducts(): Promise<ProductDetail[]> {
  const { products: listed } = await get<Sitemap>("/sitemap");
  const handles = [...new Set(listed.map((product) => product.handle))];
  const products = (await mapInOrder(handles, loadProduct)).filter(
    (product): product is ProductDetail => product !== null
  );
  const stock = await loadStock(products.map((product) => product.handle));
  return products.map((product) => ({
    ...product,
    options: product.options.map((option) => ({
      ...option,
      availability: stock.get(`${product.handle}|${option.code}`) ?? option.availability,
    })),
  }));
}

let current: { products: Promise<ProductDetail[]>; expiresAt: number } | null = null;

export function getFeedProducts(): Promise<ProductDetail[]> {
  if (current && Date.now() < current.expiresAt) return current.products;
  const entry = { products: loadProducts(), expiresAt: Number.POSITIVE_INFINITY };
  current = entry;
  entry.products.then(
    () => {
      entry.expiresAt = Date.now() + REUSE_MS;
    },
    () => {
      if (current === entry) current = null;
    }
  );
  return entry.products;
}
