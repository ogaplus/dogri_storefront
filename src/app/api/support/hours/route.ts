import { noStoreJson } from "@/lib/chat/rate-limit";
import { getSupportStatus } from "@/lib/support-hours";

/**
 * Whether customer care is open right now, worked out on the server in India time. The chat
 * panel uses the server's clock so a wrong clock on the visitor's device can't show the wrong
 * state. `data.now` is the server time this answer is for.
 */
export function GET() {
  return noStoreJson({ data: getSupportStatus() });
}
