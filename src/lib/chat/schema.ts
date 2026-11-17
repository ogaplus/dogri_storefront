import { z } from "zod";
import { CHAT_LIMITS } from "./types";

/** Storefront paths only: "/products/some-handle", never a full URL. */
const pathSchema = z
  .string()
  .max(200)
  .regex(/^\/[A-Za-z0-9\-._~/%]*$/, "Invalid path");

const userTurn = z.object({
  role: z.literal("user"),
  content: z.string().trim().min(1).max(CHAT_LIMITS.userMessage),
});

const assistantTurn = z.object({
  role: z.literal("assistant"),
  content: z.string().trim().min(1).max(CHAT_LIMITS.assistantMessage),
});

export const chatRequestSchema = z
  .object({
    messages: z
      .array(z.discriminatedUnion("role", [userTurn, assistantTurn]))
      .min(1)
      .max(CHAT_LIMITS.history),
    path: pathSchema.optional(),
  })
  .refine((body) => body.messages[body.messages.length - 1]?.role === "user", {
    message: "The last message must be from the customer.",
    path: ["messages"],
  });

export type ChatRequest = z.infer<typeof chatRequestSchema>;
