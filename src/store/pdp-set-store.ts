"use client";

import { create } from "zustand";

interface PdpSetState {
  handle: string | null;
  setCode: string;
  select: (handle: string, setCode: string) => void;
}

export const usePdpSetStore = create<PdpSetState>()((set) => ({
  handle: null,
  setCode: "",
  select: (handle, setCode) => set({ handle, setCode }),
}));


/**
 * Every photo and video always stays in the gallery. Choosing a set (e.g. "Top only") only moves
 * the photos tagged for it to the front; the complete set keeps the Studio order.
 */
export function photosForSet<T extends { tag?: string | null }>(images: T[], setCode: string): T[] {
  if (!setCode || !images.some((img) => img.tag === setCode)) return images;
  return [...images.filter((img) => img.tag === setCode), ...images.filter((img) => img.tag !== setCode)];
}
