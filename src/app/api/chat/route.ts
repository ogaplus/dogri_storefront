import { answerChat } from "@/lib/chat/engine";
import { clientIp, errorJson, isSameOrigin, noStoreJson, rateLimit } from "@/lib/chat/rate-limit";
import { chatRequestSchema } from "@/lib/chat/schema";

/** Product search and the AI call can take a few seconds. */
export const maxDuration = 30;

const MAX_BODY_BYTES = 16_000;
/** 20 customer messages per 5 minutes per visitor. */
const LIMIT = 20;
const WINDOW_MS = 5 * 60 * 1000;
const SITE_LIMIT = 300;

/** Bot reply to the customer's latest message. See src/lib/chat/engine.ts. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return errorJson(403, "forbidden", "This request isn't allowed.");

  const siteLimit = rateLimit("chat:site", SITE_LIMIT, WINDOW_MS);
  const limit = siteLimit.ok ? rateLimit(`chat:${clientIp(request)}`, LIMIT, WINDOW_MS) : siteLimit;
  if (!limit.ok) {
    return errorJson(429, "rate_limited", "You're sending messages quickly. Please wait a moment and try again.", {
      "retry-after": String(limit.retryAfter),
    });
  }

  const raw = await request.text().catch(() => "");
  if (raw.length > MAX_BODY_BYTES) return errorJson(413, "too_large", "That message is too long.");

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return errorJson(400, "invalid_json", "Couldn't read that message.");
  }
  const parsed = chatRequestSchema.safeParse(json);
  if (!parsed.success) {
    const tooLong = parsed.error.issues.some((issue) => issue.code === "too_big");
    return errorJson(
      422,
      "invalid_message",
      tooLong ? "That message is too long. Please keep it shorter." : "Please type a message first."
    );
  }

  try {
    return noStoreJson(await answerChat(parsed.data));
  } catch (error) {
    console.error("[chat] unexpected:", error instanceof Error ? error.message : error);
    return errorJson(500, "chat_unavailable", "Sorry, I couldn't reply just now. Please try again.");
  }
}
