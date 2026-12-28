import { createHash } from "node:crypto";

export function feedGroupId(handle: string): string {
  return `DOGRI${createHash("sha1").update(handle).digest("hex").slice(0, 10).toUpperCase()}`;
}

export function feedItemId(handle: string, code: string): string {
  return `${feedGroupId(handle)}-${code.replace(/[^A-Za-z0-9]+/g, "-")}`.slice(0, 50);
}
