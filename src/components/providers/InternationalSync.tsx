"use client";

import { useEffect } from "react";
import { useInternationalStore } from "@/store/international-store";

/** Loads whether the store sells abroad, where, and the outside-India prices (once per visit). */
export function InternationalSync() {
  const apply = useInternationalStore((s) => s.apply);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/international", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (body && typeof body === "object" && "enabled" in body) apply(body);
      })
      .catch(() => {
        // Stay India-only.
      });
    return () => controller.abort();
  }, [apply]);
  return null;
}
