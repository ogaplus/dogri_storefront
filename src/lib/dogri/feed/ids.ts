import { createHash } from "node:crypto";
import { groupIdFromHash, itemIdFromGroup } from "@/lib/dogri/feed/id-format";

export function feedGroupId(handle: string): string {
  return groupIdFromHash(createHash("sha1").update(handle).digest("hex"));
}

export function feedItemId(handle: string, code: string): string {
  return itemIdFromGroup(feedGroupId(handle), code);
}
