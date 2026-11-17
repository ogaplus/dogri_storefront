/**
 * Types and limits shared by the chat widget (browser) and the chat engine (server).
 * Types only, no runtime imports, so it is safe in client bundles.
 */

/** A product shown as a small card inside a bot reply. */
export interface ChatProductCard {
  handle: string;
  title: string;
  price: number;
  compareAt: number | null;
  image: { url: string; alt: string } | null;
  inStock: boolean;
  /** Sizes in stock right now, in S to 2XL order. Empty when unknown or sold out. */
  sizes: string[];
}

export interface ChatLink {
  label: string;
  href: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  products?: ChatProductCard[];
  links?: ChatLink[];
  /** Follow-up quick replies offered under this message. */
  suggestions?: string[];
  /** Show the "Talk to customer care" button under this message. */
  handoff?: boolean;
  error?: boolean;
  /** ms since epoch */
  at: number;
}

/** What POST /api/chat returns. */
export interface ChatReply {
  text: string;
  products?: ChatProductCard[];
  links?: ChatLink[];
  suggestions?: string[];
  handoff?: boolean;
  /** Open the customer care step straight away (the customer asked for a person). */
  openCare?: boolean;
  /** "ai" when Claude answered, "rules" for the built-in fallback. */
  source: "ai" | "rules";
}

/** Limits enforced by the browser and re-checked by the server. */
export const CHAT_LIMITS = {
  /** Characters in one customer message. */
  userMessage: 500,
  /** Characters of an earlier bot reply sent back as history. */
  assistantMessage: 1200,
  /** Messages (both sides) sent as history. */
  history: 10,
  /** Product cards in one reply. */
  cards: 4,
} as const;

/** Chat sessions with the team (store-support). */
export const SUPPORT_LIMITS = {
  /** The API accepts 1 to 2,000 characters. */
  message: 2000,
  /** What a customer can type in the box (the rest of the budget is for the chat summary). */
  typed: 1000,
} as const;

/** A message in the live chat with the DOGRI team (shape of store-support's messages). */
export interface SupportMessage {
  id: string;
  sender: "customer" | "team" | string;
  senderName: string | null;
  body: string;
  createdAt: string;
  /** Browser only: the id this message was sent with, to match it to the server's copy. */
  clientId?: string;
  /** Browser only: still being sent, or the send failed. */
  pending?: boolean;
  failed?: boolean;
}

export interface SupportCustomer {
  email: string;
  name: string;
}
