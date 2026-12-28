import { beforeEach, describe, expect, it, vi } from "vitest";

const dogriGet = vi.hoisted(() => vi.fn());

vi.mock("@/lib/dogri/client", () => {
  class DogriApiError extends Error {
    constructor(readonly status: number) {
      super(`status ${status}`);
    }
  }
  return {
    dogriGet,
    DogriApiError,
    isNotFound: (error: unknown) => error instanceof DogriApiError && error.status === 404,
  };
});

async function setup() {
  vi.resetModules();
  const { DogriApiError } = await import("@/lib/dogri/client");
  const { getFeedProducts } = await import("@/lib/dogri/feed/source");
  const fail = (status: number) => new (DogriApiError as unknown as new (status: number) => Error)(status);
  return { getFeedProducts, fail };
}

const detail = (handle: string) => ({
  data: { handle, options: [{ code: "M", price: 1, compareAtPrice: null, availability: "In Stock" }] },
});

function serve(overrides: Record<string, () => unknown> = {}) {
  dogriGet.mockImplementation(async (path: string) => {
    if (overrides[path]) return overrides[path]();
    if (path === "/sitemap") return { data: { products: [{ handle: "a" }, { handle: "b" }] } };
    if (path === "/availability") {
      return { data: { items: [{ handle: "a", options: [{ code: "M", availability: "Sold Out" }] }] } };
    }
    return detail(path.split("/").pop()!);
  });
}

beforeEach(() => {
  dogriGet.mockReset();
});

describe("feed products", () => {
  it("uses live stock and never reads the site cache or a draft", async () => {
    const { getFeedProducts } = await setup();
    serve();
    const products = await getFeedProducts();
    expect(products.map((p) => [p.handle, p.options[0].availability])).toEqual([
      ["a", "Sold Out"],
      ["b", "In Stock"],
    ]);
    for (const call of dogriGet.mock.calls) expect(call[2]).toEqual({ live: true, revalidate: 0 });
  });

  it("retries a temporary error", async () => {
    const { getFeedProducts, fail } = await setup();
    let tries = 0;
    serve({
      "/products/a": () => {
        tries += 1;
        if (tries === 1) throw fail(503);
        return detail("a");
      },
    });
    expect(await getFeedProducts()).toHaveLength(2);
    expect(tries).toBe(2);
  });

  it("skips a product that was just unpublished", async () => {
    const { getFeedProducts, fail } = await setup();
    serve({
      "/products/a": () => {
        throw fail(404);
      },
    });
    expect((await getFeedProducts()).map((p) => p.handle)).toEqual(["b"]);
  });

  it("fails instead of returning a partial list, then recovers", async () => {
    const { getFeedProducts, fail } = await setup();
    serve({
      "/products/a": () => {
        throw fail(401);
      },
    });
    await expect(getFeedProducts()).rejects.toThrow();
    serve();
    expect(await getFeedProducts()).toHaveLength(2);
  });

  it("loads once when both feeds are opened together", async () => {
    const { getFeedProducts } = await setup();
    serve();
    await Promise.all([getFeedProducts(), getFeedProducts()]);
    expect(dogriGet.mock.calls.filter(([path]) => path === "/sitemap")).toHaveLength(1);
  });
});
