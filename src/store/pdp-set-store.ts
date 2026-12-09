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

export const ALWAYS_SHOWN_TAGS = ["closeup", "back"];

export function photosForSet<T extends { tag?: string | null }>(images: T[], setCode: string): T[] {
  const wanted = setCode || "complete";
  const fits = (img: T) => !img.tag || ALWAYS_SHOWN_TAGS.includes(img.tag) || img.tag === wanted;
  if (!images.some((img) => img.tag === wanted)) return images;
  return images.filter(fits);
}
