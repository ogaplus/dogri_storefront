import "server-only";

import { BRAND } from "@/lib/constants";
import { formatPrice } from "@/lib/utils";
import { getSupportStatus, SUPPORT_HOURS_TEXT } from "@/lib/support-hours";
import { clipText, formatSections, loadPolicy, pickSections, type PolicyDoc } from "./content";
import {
  hasProductFilters,
  mergeFollowUp,
  parseMessage,
  type Intent,
  type ParsedMessage,
  type ProductFilters,
} from "./intents";
import { getCollections } from "@/lib/dogri/catalog";
import { findProducts, getProductFacts, productHandleFromPath, toChatCards, type ProductFacts } from "./products";
import type { ChatLink, ChatReply } from "./types";

/**
 * Rule-based answers, used when no AI key is configured (or the AI call fails). Everything
 * comes from live store data: Studio pages, the catalogue and the support hours.
 */

export interface TurnInput {
  /** Customer messages, oldest first; the last one is being answered. */
  userMessages: string[];
  /** Storefront path the customer is on, e.g. /products/green-muslin-kurta-set-2. */
  path?: string;
}

const CARE = "Talk to customer care";
const DEFAULT_SUGGESTIONS = ["Track my order", "Shipping & delivery", "Returns & exchange", "Size help", CARE];

function reply(text: string, extra: Partial<ChatReply> = {}): ChatReply {
  return { text, source: "rules", ...extra };
}

function careLine(): string {
  const status = getSupportStatus();
  return status.open
    ? `Our team is online until ${status.closesLabel} IST today.`
    : `Our team is offline right now (${SUPPORT_HOURS_TEXT}); you can leave a message and we'll reply when we're back.`;
}

function unavailable(what: string): ChatReply {
  return reply(
    `I couldn't load ${what} just now. Please try again in a moment, or talk to our team.`,
    { handoff: true, suggestions: [CARE] }
  );
}

/* ------------------------------------------------------------------ policy answers */

function policyReply(
  doc: PolicyDoc,
  hints: string[],
  query: string,
  opts: { intro: string; link: ChatLink; max?: number; maxEach?: number; suggestions?: string[]; handoff?: boolean }
): ChatReply {
  const sections = pickSections(doc, hints, query, opts.max ?? 2);
  return reply(`${opts.intro}\n\n${formatSections(sections, doc.title, opts.maxEach ?? 340)}`, {
    links: [opts.link],
    suggestions: opts.suggestions ?? DEFAULT_SUGGESTIONS.filter((s) => s !== CARE).slice(0, 3).concat(CARE),
    handoff: opts.handoff,
  });
}

async function shippingReply(parsed: ParsedMessage, query: string): Promise<ChatReply> {
  const doc = await loadPolicy("shipping-policy");
  if (!doc || doc.sections.length === 0) return unavailable("our shipping policy");
  return policyReply(doc, parsed.topics, query, {
    intro: "Here's what our shipping policy says.",
    max: 3,
    // The overview is three short lines; a specific question gets the full section.
    maxEach: parsed.topics.length >= 3 ? 150 : 340,
    link: { label: "Read the full shipping policy", href: "/pages/shipping-policy" },
    suggestions: ["Track my order", "Returns & exchange", CARE],
  });
}

async function returnsReply(parsed: ParsedMessage, query: string): Promise<ChatReply> {
  const doc = await loadPolicy("returns-exchanges");
  if (!doc || doc.sections.length === 0) return unavailable("our returns policy");
  return policyReply(doc, parsed.topics, query, {
    intro: "Here's what our returns and exchanges policy says.",
    link: { label: "Read the full returns policy", href: "/pages/returns-exchanges" },
    suggestions: ["Size help", "Shipping & delivery", CARE],
    handoff: true,
  });
}

async function trackingReply(): Promise<ChatReply> {
  const doc = await loadPolicy("shipping-policy");
  const tracking = doc ? pickSections(doc, ["tracking"], "tracking", 1)[0] : undefined;
  const policyText = tracking ? ` ${clipText(tracking.text.replace(/\n+/g, " "), 300)}` : "";
  return reply(
    `I can't look up individual orders here. Sign in to your account and open My Orders to see the latest status of each one.${policyText}\n\nIf you'd like our team to check on an order, keep your order number handy. ${careLine()}`,
    {
      links: [
        { label: "My orders", href: "/account/orders" },
        { label: "Shipping policy", href: "/pages/shipping-policy" },
      ],
      suggestions: ["Shipping & delivery", "Returns & exchange", CARE],
      handoff: true,
    }
  );
}

/* ------------------------------------------------------------------ products */

const TYPE_ORDER = ["a-line", "farsi", "kurta", "pant", "sharara", "anarkali", "co-ord"];

/** "kurta" -> "kurtas", ["kurta", "pant"] -> "kurta pant sets". */
function typeNoun(filters: ProductFilters): string | undefined {
  const labels = filters.groups
    .filter((g) => g.kind === "type")
    .map((g) => g.label)
    .sort((a, b) => TYPE_ORDER.indexOf(a) - TYPE_ORDER.indexOf(b));
  if (labels.length === 0) return undefined;
  if (labels.length === 1 && (labels[0] === "kurta" || labels[0] === "anarkali")) return `${labels[0]}s`;
  return `${labels.join(" ")} sets`;
}

function describe(filters: ProductFilters): string {
  const label = (kind: "colour" | "fabric") =>
    filters.groups.find((g) => g.kind === kind)?.label.replace(/ \/ /g, " or ");
  const parts = [label("colour"), label("fabric"), typeNoun(filters)].filter(Boolean);
  let text = parts.length ? parts.join(" ") : "pieces";
  if (filters.badge === "new") text = `new ${text}`;
  if (filters.badge === "bestseller") text = `bestselling ${text}`;
  if (filters.onSale) text = `${text} on sale`;
  if (filters.maxPrice !== null) text += ` under ${formatPrice(filters.maxPrice)}`;
  if (filters.minPrice !== null) text += ` above ${formatPrice(filters.minPrice)}`;
  if (filters.sizes.length) text += ` in size ${filters.sizes.join(" or ")}`;
  return text;
}

/** A link to the live collection with this handle, or Shop all if the store has none. */
async function collectionLink(handle: string, label: string): Promise<ChatLink> {
  try {
    if ((await getCollections()).some((c) => c.handle === handle)) return { label, href: `/collections/${handle}` };
  } catch {
    // fall through to Shop all
  }
  return { label: "Shop all", href: "/collections/all" };
}

async function searchLink(filters: ProductFilters): Promise<ChatLink> {
  if (filters.onSale) return collectionLink("sale", "See everything on sale");
  const q = filters.groups.map((g) => g.label).join(" ");
  if (filters.groups.length === 0) {
    if (filters.badge === "new") return collectionLink("new-arrivals", "See all new arrivals");
    if (filters.badge === "bestseller") return collectionLink("bestsellers", "See all bestsellers");
  }
  const simple = filters.groups.every((g) => !g.label.includes(" / "));
  return simple && q
    ? { label: "See all matches", href: `/search?q=${encodeURIComponent(q)}` }
    : { label: "Shop all", href: "/collections/all" };
}

async function productReply(filters: ProductFilters, opts: { discount?: boolean } = {}): Promise<ChatReply> {
  const found = await findProducts(filters);
  const wanted = describe(filters);
  const noPromise = "I can't promise discounts or codes in chat. If you have a discount code, you can enter it at checkout.";

  if (found.items.length === 0) {
    const text = opts.discount
      ? `${noPromise} Nothing is marked down at the moment, but you can browse everything in Shop all.`
      : `I couldn't find any ${wanted}. Try another colour or fabric, or browse everything in Shop all.`;
    return reply(text, {
      links: [{ label: "Shop all", href: "/collections/all" }],
      suggestions: ["Show new arrivals", "Size help", CARE],
      handoff: true,
    });
  }

  const cards = await toChatCards(found.items);
  const shown = cards.length;
  const nothingFor = found.droppedTerms.length > 0 && found.applied.groups.length === 0;
  const dropped = found.relaxed.length
    ? ` I couldn't match your ${found.relaxed.map((r) => (r === "words" ? `“${found.droppedTerms.join(" ")}”` : r)).join(" and ")} exactly, so these are the closest.`
    : "";
  const lead = nothingFor
    ? `I couldn't find anything for “${found.droppedTerms.join(" ")}”. Here are some pieces you might like instead`
    : opts.discount
    ? `${noPromise} These pieces are marked down right now`
    : `Here ${shown === 1 ? "is" : "are"} ${found.total > shown ? `${shown} of ${found.total}` : shown} ${wanted === "pieces" ? "pieces" : describe(found.applied)}`;
  const soldOut = cards.some((c) => !c.inStock) ? " Anything marked sold out is not available right now." : "";

  return reply(`${lead}.${nothingFor ? "" : dropped}${soldOut}`, {
    products: cards,
    links: found.total > shown ? [await searchLink(found.applied)] : undefined,
    suggestions: ["Show cheaper options", "Size help", CARE],
    handoff: opts.discount ? true : undefined,
  });
}

function sizeList(facts: ProductFacts): string {
  return facts.options
    .map((o) => `${o.size} ${o.inStock ? "in stock" : "sold out"} (${formatPrice(o.price)})`)
    .join(", ");
}

async function productFactsReply(facts: ProductFacts, askedSizes: string[]): Promise<ChatReply> {
  const chart = facts.hasSizeChart ? " The size guide is on the product page." : "";
  let lead: string;
  if (askedSizes.length > 0) {
    const bits = askedSizes.map((size) => {
      const option = facts.options.find((o) => o.size === size);
      if (!option) return `${size} isn't offered for this piece`;
      return `${size} is ${option.inStock ? "in stock" : "sold out right now"}`;
    });
    lead = `${facts.title}: ${bits.join("; ")}.`;
  } else {
    lead = `${facts.title}: ${sizeList(facts)}.`;
  }
  return reply(`${lead}${chart}\n\nFor fit advice, our team can help.`, {
    products: [facts.card],
    suggestions: ["Shipping & delivery", "Returns & exchange", CARE],
    handoff: true,
  });
}

async function sizeReply(): Promise<ChatReply> {
  const faq = await loadPolicy("faqs");
  const entry = faq?.sections.find((s) => /size/i.test(s.heading));
  const base = entry
    ? clipText(entry.text.replace(/\n+/g, " "), 240)
    : "Each product page shows the sizes available, and a size guide where one is provided.";
  return reply(
    `Our pieces come in sizes S to 2XL, and not every piece is made in every size. ${base}\n\nTell me which piece you're looking at (or ask me from its product page), and I'll check which sizes are in stock. I can also show you pieces available in a particular size, for example "kurta set in M".`,
    {
      links: [{ label: "FAQs", href: "/pages/faqs" }],
      suggestions: ["Kurta set in M", "Kurta set in XL", CARE],
      handoff: true,
    }
  );
}

/* ------------------------------------------------------------------ other intents */

function hoursReply(): ChatReply {
  const status = getSupportStatus();
  const text = status.open
    ? `Our customer care team is available right now, until ${status.closesLabel} IST today. Our hours are ${SUPPORT_HOURS_TEXT}.`
    : `Our customer care team is offline right now. Our hours are ${SUPPORT_HOURS_TEXT}, and we're next in on ${status.opensLabelLong}. You can leave a message and we'll reply when we're back.`;
  return reply(text, { handoff: true, suggestions: [CARE] });
}

function contactReply(): ChatReply {
  return reply(
    `You can call us on ${BRAND.phone} or write to ${BRAND.email}. Our studio is at ${BRAND.address}.\n\nCustomer care hours: ${SUPPORT_HOURS_TEXT}. ${careLine()}`,
    { links: [{ label: "Contact page", href: "/pages/contact-us" }], handoff: true, suggestions: [CARE] }
  );
}

async function pageReply(
  handle: "privacy-policy" | "terms-and-conditions" | "about-us",
  label: string,
  query: string
): Promise<ChatReply> {
  const doc = await loadPolicy(handle);
  if (!doc || doc.sections.length === 0) return unavailable(`the ${label.toLowerCase()} page`);
  const sections = pickSections(doc, [], query, 1);
  return reply(`From our ${label.toLowerCase()}:\n\n${formatSections(sections, doc.title, 420)}`, {
    links: [{ label: `Read the ${label.toLowerCase()}`, href: `/pages/${handle}` }],
    suggestions: [...DEFAULT_SUGGESTIONS.slice(0, 2), CARE],
  });
}

async function cancelReply(): Promise<ChatReply> {
  const faq = await loadPolicy("faqs");
  const entry = faq?.sections.find((s) => /change my order|change.*order/i.test(s.heading));
  const line = entry
    ? clipText(entry.text.replace(/\n+/g, " "), 200)
    : "Changes and cancellations need our team, so the sooner you reach us the better.";
  return reply(
    `${line} Keep your order number handy. ${careLine()}`,
    { handoff: true, suggestions: [CARE, "Returns & exchange"] }
  );
}

function accountReply(): ChatReply {
  return reply(
    "You can sign in with just your email: we send you a 6-digit code, so there's no password to remember. Your orders and saved addresses are in My Account.",
    {
      links: [
        { label: "My account", href: "/account" },
        { label: "My orders", href: "/account/orders" },
      ],
      suggestions: ["Track my order", CARE],
    }
  );
}

/* ------------------------------------------------------------------ entry */

export async function answerWithRules(input: TurnInput): Promise<ChatReply> {
  const last = input.userMessages[input.userMessages.length - 1] ?? "";
  const parsed = parseMessage(last);
  const contextHandle = productHandleFromPath(input.path);

  // A short follow-up ("in green?", "under 1000", "cheaper ones") keeps the earlier product request.
  let filters = parsed.filters;
  let intent: Intent = parsed.intent;
  const earlier = [...input.userMessages.slice(0, -1)]
    .reverse()
    .slice(0, 3)
    .map((m) => parseMessage(m))
    .find((p) => p.intent === "product" && hasProductFilters(p.filters));
  const isFragment = last.trim().split(/\s+/).length <= 6;
  const namesType = parsed.filters.groups.some((g) => g.kind === "type");
  if (earlier && isFragment && !namesType && (intent === "product" || intent === "unknown")) {
    const wantsCheaper = /\b(cheaper|cheap|sasta|sasti|kam|less)\b/i.test(last);
    const wantsMore = /\b(cheaper|cheap|sasta|sasti|kam|less|more|other|another|aur|different|else)\b/i.test(last);
    if (hasProductFilters(parsed.filters) || wantsMore) {
      filters = mergeFollowUp(
        wantsCheaper ? { ...parsed.filters, sort: "cheapest" } : parsed.filters,
        earlier.filters
      );
      intent = "product";
    }
  }

  const hasType = filters.groups.some((g) => g.kind === "type");

  // On a product page, size and stock questions are about that piece.
  if (contextHandle && !hasType && (intent === "size" || intent === "stock" || (intent === "product" && filters.sizes.length > 0))) {
    const facts = await getProductFacts(contextHandle).catch(() => null);
    if (facts) return productFactsReply(facts, filters.sizes);
  }

  try {
    switch (intent) {
      case "greeting":
        return reply(
          "Hello! I'm DOGRI's help assistant. I can help you find a kurta set, check sizes and stock, or answer questions about delivery and returns. What would you like to know?",
          { suggestions: DEFAULT_SUGGESTIONS }
        );
      case "thanks":
        return reply("You're welcome! Is there anything else I can help you with?", { suggestions: DEFAULT_SUGGESTIONS });
      case "bye":
        return reply("Thank you for visiting DOGRI. Come back any time.");
      case "human":
        return reply("Of course. Here is how to reach our team.", { handoff: true, openCare: true });
      case "hours":
        return hoursReply();
      case "contact":
        return contactReply();
      case "tracking":
        return trackingReply();
      case "shipping":
        return shippingReply(parsed, last);
      case "returns":
        return returnsReply(parsed, last);
      case "cancel_change":
        return cancelReply();
      case "size":
        return sizeReply();
      case "stock":
        if (hasProductFilters(filters)) return productReply(filters);
        return reply(
          "Which piece are you asking about? Tell me what you're looking for, for example \"green cotton kurta set\", or ask me from the product's page and I'll check its stock.",
          { suggestions: ["Show new arrivals", "Size help", CARE] }
        );
      case "payment":
        return reply(
          "You'll see the payment options available at checkout, before you place your order. For a problem with a payment, or a question about a specific payment, our team can help.",
          { handoff: true, suggestions: ["Track my order", CARE] }
        );
      case "discount":
        return productReply({ ...filters, onSale: true }, { discount: true });
      case "account":
        return accountReply();
      case "privacy":
        return pageReply("privacy-policy", "Privacy policy", last);
      case "terms":
        return pageReply("terms-and-conditions", "Terms & conditions", last);
      case "about":
        return pageReply("about-us", "Our story", last);
      case "product":
        return productReply(filters);
      default:
        return reply(
          "I'm not sure I understood that. I can help with finding pieces, sizes and stock, delivery, returns and order help, or you can talk to our team.",
          { suggestions: DEFAULT_SUGGESTIONS, handoff: true }
        );
    }
  } catch (error) {
    console.error("[chat] rules:", error instanceof Error ? error.message : error);
    return reply(
      "Sorry, I couldn't get that information just now. Please try again in a moment, or talk to our team.",
      { handoff: true, suggestions: [CARE] }
    );
  }
}
