import "server-only";

import { aiConfigured, answerWithClaude } from "./anthropic";
import { answerWithRules } from "./fallback";
import type { ChatRequest } from "./schema";
import type { ChatReply } from "./types";

/**
 * Answers one customer message. Claude when ANTHROPIC_API_KEY is set; the rule-based engine
 * otherwise, and also if the AI call fails or times out.
 */
export async function answerChat(request: ChatRequest): Promise<ChatReply> {
  if (aiConfigured()) {
    try {
      return await answerWithClaude(request);
    } catch (error) {
      console.error("[chat] AI failed, using rules:", error instanceof Error ? error.message : error);
    }
  }
  return answerWithRules({
    userMessages: request.messages.filter((m) => m.role === "user").map((m) => m.content),
    path: request.path,
  });
}
