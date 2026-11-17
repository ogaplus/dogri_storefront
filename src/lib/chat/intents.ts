/**
 * Intent and filter detection for the rule-based chat fallback (English + Hinglish).
 *
 * Pure and import-free so it can be unit-tested with plain Node (intents.test.mjs) and reused
 * on the server. Keep to erasable TypeScript: no enums, no parameter properties.
 */

export type Intent =
  | "greeting"
  | "thanks"
  | "bye"
  | "human"
  | "hours"
  | "contact"
  | "tracking"
  | "shipping"
  | "returns"
  | "size"
  | "stock"
  | "product"
  | "payment"
  | "discount"
  | "cancel_change"
  | "account"
  | "privacy"
  | "terms"
  | "about"
  | "unknown";

/** One filter: a product matches when its text contains ANY of `anyOf`. Groups are ANDed. */
export interface FilterGroup {
  kind: "type" | "colour" | "fabric";
  label: string;
  anyOf: string[];
}

export interface ProductFilters {
  groups: FilterGroup[];
  /** Content words we do not recognise (dropped when they match nothing). */
  terms: string[];
  maxPrice: number | null;
  minPrice: number | null;
  /** In-stock sizes the customer asked for, e.g. ["M", "XL"]. */
  sizes: string[];
  badge: "new" | "bestseller" | null;
  onSale: boolean;
  sort: "cheapest" | "priciest" | null;
}

export interface ParsedMessage {
  intent: Intent;
  /** Lower-case heading fragments of the policy sections that answer the question. */
  topics: string[];
  filters: ProductFilters;
  /** The message was only a product follow-up ("in green?", "under 1000"). */
  followUp: boolean;
}

export const SIZE_CODES = ["S", "M", "L", "XL", "2XL"] as const;

/* ------------------------------------------------------------------ text helpers */

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’‛]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/₹/g, " rs ")
    .replace(/[^\p{L}\p{N}\p{M}'&+.,\-/\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const test = (re: RegExp, text: string): boolean => re.test(text);

/* ------------------------------------------------------------------ vocab */

const TYPES: { label: string; re: RegExp; anyOf: string[] }[] = [
  { label: "kurta", re: /\b(kurta|kurtas|kurti|kurtis|kurte)\b|कुर्ता|कुर्ती/, anyOf: ["kurta"] },
  { label: "anarkali", re: /\b(anarkali|anarkalis)\b/, anyOf: ["anarkali"] },
  { label: "sharara", re: /\b(sharara|shararas|gharara)\b/, anyOf: ["sharara"] },
  { label: "co-ord", re: /\b(co-?ords?|co ords?|coords?|cord sets?)\b/, anyOf: ["co-ord", "coord", "cord"] },
  { label: "farsi", re: /\b(farsi|farshi|farsi pajama)\b/, anyOf: ["farsi"] },
  { label: "a-line", re: /\b(a-?line|a line)\b/, anyOf: ["a-line", "a line", "aline"] },
  { label: "pant", re: /\b(pants?|pant sets?|trouser|trousers|pajama)\b/, anyOf: ["pant"] },
];

/** Colours in the catalogue plus Hinglish names. `anyOf` is matched as a substring of the product text. */
const COLOURS: { re: RegExp; label: string; anyOf: string[] }[] = [
  { re: /\bpista( green)?\b/, label: "pista green", anyOf: ["pista"] },
  { re: /\bsky blue\b|\baasmani\b/, label: "sky blue", anyOf: ["sky blue"] },
  { re: /\bice blue\b/, label: "ice blue", anyOf: ["ice blue"] },
  { re: /\brose pink\b/, label: "rose pink", anyOf: ["rose pink"] },
  { re: /\blime( green)?\b/, label: "lime green", anyOf: ["lime"] },
  { re: /\bmehndi( green)?\b|\bmehendi( green)?\b/, label: "mehndi green", anyOf: ["mehndi"] },
  { re: /\boff[- ]?white\b/, label: "off white", anyOf: ["off white", "off  white"] },
  { re: /\bpink\b|\bgulabi\b/, label: "pink", anyOf: ["pink"] },
  { re: /\bgreen\b|\bhara\b|\bhari\b/, label: "green", anyOf: ["green"] },
  { re: /\bmustard\b|\bsarson\b|\bsarso\b/, label: "mustard", anyOf: ["mustard"] },
  { re: /\bblue\b|\bneela\b|\bneeli\b|\bnila\b/, label: "blue", anyOf: ["blue"] },
  { re: /\bfirozi\b|\bfiroz\b|\bferozi\b|\bferoza\b|\bturquoise\b/, label: "firozi", anyOf: ["firoz"] },
  { re: /\bmaroon\b|\bmehroon\b|\bmeroon\b/, label: "maroon", anyOf: ["maroon"] },
  { re: /\bred\b|\blaal\b|\blal\b/, label: "red", anyOf: ["red"] },
  { re: /\bpurple\b|\bjamuni\b|\bbaingani\b|\bviolet\b/, label: "purple", anyOf: ["purple"] },
  { re: /\bbeige\b/, label: "beige", anyOf: ["beige"] },
  { re: /\brani\b/, label: "rani", anyOf: ["rani"] },
  { re: /\brust\b/, label: "rust", anyOf: ["rust"] },
  { re: /\byellow\b|\bpeela\b|\bpeeli\b|\bpila\b/, label: "yellow", anyOf: ["yellow"] },
  { re: /\bblack\b|\bkala\b|\bkali\b/, label: "black", anyOf: ["black"] },
  { re: /\bcream\b|\bcreme\b/, label: "cream", anyOf: ["cream", "creme"] },
  { re: /\bbrown\b|\bbhura\b/, label: "brown", anyOf: ["brown"] },
  { re: /\bwhite\b|\bsafed\b|\bsafaid\b/, label: "white", anyOf: ["white"] },
  { re: /\bwine\b/, label: "wine", anyOf: ["wine"] },
  { re: /\bgrey\b|\bgray\b|\bslate\b/, label: "grey", anyOf: ["grey", "gray"] },
  { re: /\blilac\b|\blavender\b/, label: "lilac", anyOf: ["lilac", "lavender"] },
  { re: /\bpeach\b/, label: "peach", anyOf: ["peach"] },
  { re: /\bteal\b/, label: "teal", anyOf: ["teal"] },
  { re: /\borange\b|\bnarangi\b/, label: "orange", anyOf: ["orange"] },
  { re: /\bcoffee\b/, label: "coffee", anyOf: ["coffee"] },
  { re: /\bmagenta\b/, label: "magenta", anyOf: ["magenta"] },
  { re: /\bgolden\b|\bgold\b|\bsunehri\b/, label: "golden", anyOf: ["golden", "gold"] },
];

const FABRICS: { re: RegExp; label: string; anyOf: string[] }[] = [
  { re: /\b(mul ?chanderi|mulchanderi)\b/, label: "mul chanderi", anyOf: ["mul chanderi", "mulchanderi"] },
  { re: /\bchanderi\b/, label: "chanderi", anyOf: ["chanderi"] },
  { re: /\bdigital( print(ed)?)?( cotton)?\b/, label: "digital cotton", anyOf: ["digital"] },
  { re: /\b(cotton|sooti|soothi)\b/, label: "cotton", anyOf: ["cotton"] },
  { re: /\bmuslin\b/, label: "muslin", anyOf: ["muslin"] },
  { re: /\brussian silk\b/, label: "russian silk", anyOf: ["russian silk"] },
  { re: /\bdola( silk)?\b/, label: "dola silk", anyOf: ["dola"] },
  { re: /\b(banarasi|banarsi|banaras|benarasi|benarsi)\b/, label: "banarasi", anyOf: ["banarasi", "banarsi"] },
  { re: /\bsilk\b|\breshmi\b/, label: "silk", anyOf: ["silk"] },
  { re: /\bchinon\b/, label: "chinon", anyOf: ["chinon"] },
  { re: /\bcrepe\b/, label: "crepe", anyOf: ["crepe"] },
  { re: /\bmul ?mul\b/, label: "mul mul", anyOf: ["mul mul", "mulmul"] },
  { re: /\btissue\b/, label: "tissue", anyOf: ["tissue"] },
];

const STOP_WORDS = new Set(
  (
    "a an the and or of to in on at for with without from by is are was be am do does did can could would should will shall " +
    "i me my mine we us our you your yours it its this that these those there here what which who whom how when where why " +
    "show tell give get find see want need looking look search buy order please pls plz hi hello hey ok okay yes no not " +
    "have has any some more less than under below above over upto up within around about near maximum minimum max min " +
    "price prices cost costs budget range rs rupees rupee inr colour color colours colors fabric fabrics material size sizes " +
    "set sets piece pieces item items product products collection collections catalogue catalog design designs wear dress dresses suit suits outfit " +
    "mujhe mera meri mere hum humein hamara aap aapka aapke aapki tum tumhare ka ke ki ko se me mein pe par wala wali wale " +
    "hai hain ho hoga hogi hoon kya kyun kaise kab kahan kaun koi kuch aur ya bhi bas sirf abhi " +
    "chahiye chahie chaiye chahti chahta dikhao dikha dikhaiye dikhana dedo dena do dijiye batao bataiye bata " +
    "accha acha achha best new latest naya nayi low high good nice beautiful pretty cute some few many all each " +
    "aise jaisa jaise tak liye lie wale wali lena leni lene karna karni karo kar " +
    "anything something cheaper cheapest option options similar other another different else show them these those ones one " +
    "wedding festive party casual daily office mehndi sangeet haldi diwali eid navratri karwa occasion function shaadi"
  ).split(" ")
);

/* ------------------------------------------------------------------ filters */

function parsePrice(text: string): { max: number | null; min: number | null } {
  const num = "(\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?)\\s*(k|hazaar|hazar|thousand)?";
  const toNumber = (raw: string, unit: string | undefined): number => {
    const value = Number(raw.replace(/,/g, ""));
    return unit ? value * 1000 : value;
  };
  const valid = (n: number) => Number.isFinite(n) && n >= 100 && n <= 100000;

  let max: number | null = null;
  let min: number | null = null;

  const maxRe = new RegExp(
    `(?:under|below|less than|upto|up to|within|max(?:imum)?|not more than|at most|budget(?: is| of)?)\\s*(?:rs\\.?|inr)?\\s*${num}` +
      `|${num}\\s*(?:rs|rupees?)?\\s*(?:tak|ke andar|se kam|se neeche|ke neeche|or less|and below|or below|max)`,
    "i"
  );
  const minRe = new RegExp(
    `(?:above|over|more than|at least|min(?:imum)?|starting|atleast)\\s*(?:rs\\.?|inr)?\\s*${num}` +
      `|${num}\\s*(?:rs|rupees?)?\\s*(?:se zyada|se upar|ke upar|se jyada|or more|and above|or above|plus|\\+)`,
    "i"
  );

  const maxMatch = text.match(maxRe);
  if (maxMatch) {
    const n = maxMatch[1] ? toNumber(maxMatch[1], maxMatch[2]) : toNumber(maxMatch[3] ?? "", maxMatch[4]);
    if (valid(n)) max = n;
  }
  const minMatch = text.match(minRe);
  if (minMatch) {
    const n = minMatch[1] ? toNumber(minMatch[1], minMatch[2]) : toNumber(minMatch[3] ?? "", minMatch[4]);
    if (valid(n)) min = n;
  }
  // A bare "1500 rs" / "rs 1500" is read as a ceiling: people name what they can spend.
  if (max === null && min === null) {
    const bare = text.match(new RegExp(`(?:rs\\.?|inr)\\s*${num}|${num}\\s*(?:rs|rupees?|inr)\\b`, "i"));
    if (bare) {
      const n = bare[1] ? toNumber(bare[1], bare[2]) : toNumber(bare[3] ?? "", bare[4]);
      if (valid(n)) max = n;
    }
  }
  return { max, min };
}

function parseSizes(text: string): string[] {
  const found = new Set<string>();
  const add = (raw: string) => {
    const s = raw.toUpperCase();
    if (s === "XXL") found.add("2XL");
    else if (["S", "M", "L", "XL", "2XL"].includes(s)) found.add(s);
  };
  const re = /\b(?:size|sizes|in|ka|ke|mein|me)\s+(?:is\s+)?(xxl|2xl|xl|s|m|l)\b|\b(xxl|2xl|xl|s|m|l)\s+size\b/g;
  for (const m of text.matchAll(re)) add(m[1] ?? m[2] ?? "");
  // "2xl" and "xxl" are unambiguous even without the word "size".
  for (const m of text.matchAll(/\b(xxl|2xl|xl)\b/g)) add(m[1] ?? "");
  return [...found];
}

export function parseFilters(text: string): ProductFilters {
  const groups: FilterGroup[] = [];
  let rest = text;

  for (const t of TYPES) {
    if (test(t.re, rest)) {
      groups.push({ kind: "type", label: t.label, anyOf: t.anyOf });
      rest = rest.replace(new RegExp(t.re.source, "g"), " ");
    }
  }
  // Colours: OR together, as one group ("pink or green").
  const colours: FilterGroup[] = [];
  for (const c of COLOURS) {
    if (test(c.re, rest)) {
      colours.push({ kind: "colour", label: c.label, anyOf: c.anyOf });
      rest = rest.replace(new RegExp(c.re.source, "g"), " ");
    }
  }
  if (colours.length) {
    groups.push({
      kind: "colour",
      label: colours.map((c) => c.label).join(" / "),
      anyOf: colours.flatMap((c) => c.anyOf),
    });
  }
  const fabrics: FilterGroup[] = [];
  for (const f of FABRICS) {
    if (test(f.re, rest)) {
      fabrics.push({ kind: "fabric", label: f.label, anyOf: f.anyOf });
      rest = rest.replace(new RegExp(f.re.source, "g"), " ");
    }
  }
  if (fabrics.length) {
    groups.push({
      kind: "fabric",
      label: fabrics.map((f) => f.label).join(" / "),
      anyOf: fabrics.flatMap((f) => f.anyOf),
    });
  }

  const { max, min } = parsePrice(text);
  const sizes = parseSizes(text);

  const badge: ProductFilters["badge"] = /\b(bestsellers?|best sellers?|best selling|popular|trending|most loved)\b/.test(text)
    ? "bestseller"
    : /\b(new arrivals?|newly|just in|latest|naya|nayi|nai)\b/.test(text)
      ? "new"
      : null;
  const onSale = /\b(sale|on sale|discounted|marked down|offers?|deals?)\b/.test(text);
  const sort: ProductFilters["sort"] = /\b(cheapest|cheaper|cheap|sasta|sasti|saste|lowest price|affordable|low budget|budget friendly)\b/.test(text)
    ? "cheapest"
    : /\b(costliest|expensive|premium|priciest|mehenga|mehnga|highest price|luxury)\b/.test(text)
      ? "priciest"
      : null;

  const terms = rest
    .replace(/[\d,.]+k?\b/g, " ")
    .split(/[^\p{L}\p{N}-]+/u)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w) && !/^(sale|offers?|deals?|bestsellers?|cheap|cheaper|cheapest|sasta|sasti|popular|trending|arrivals?|arrival|premium|expensive|luxury)$/.test(w));

  return { groups, terms: [...new Set(terms)].slice(0, 4), maxPrice: max, minPrice: min, sizes, badge, onSale, sort };
}

export function hasProductFilters(f: ProductFilters): boolean {
  return (
    f.groups.length > 0 ||
    f.maxPrice !== null ||
    f.minPrice !== null ||
    f.sizes.length > 0 ||
    f.badge !== null ||
    f.onSale ||
    f.sort !== null
  );
}

/* ------------------------------------------------------------------ intents */

const RE = {
  greeting: /^(hi+|hii+|hello+|helo|hey+|heya|hola|namaste|namaskar|pranam|good (morning|afternoon|evening)|yo|sup)\b/,
  thanks: /\b(thanks|thank you|thankyou|thx|ty|shukriya|shukria|dhanyavad|dhanyawad|dhanyavaad|bahut accha|great|perfect|awesome)\b/,
  bye: /\b(bye|goodbye|see you|alvida|tata|good night)\b/,
  human:
    /\b(human|real person|live agent|agent|representative|customer (care|support|service)|care team|support team|call (me|us|back)|callback|call back|talk to|speak (to|with)|baat (karni|karna|karo|karwa|kara)|insaan|helpline|complain|complaint|shikayat|escalate|manager|phone number|contact number|mobile number|whatsapp)\b|बात करनी|कस्टमर केयर/,
  hours:
    /\b((office|working|support|care|store|shop|business|your|aapka|aapke|aapki) (hours|timings?|time)|are you (open|available|online)|(open|available) (now|today|abhi)|kab tak (khule|khula|open|available)|khule hain|khula hai|what time (do|are) you|timings?|opening hours|closing time)\b/,
  contact: /\b(address|where are you|where is your|where do you|location|visit|showroom|your (shop|store|studio|office)|email id|email address|mail id|your email|instagram|facebook)\b/,
  tracking:
    /\b(track|tracking|trace|awb|order status|status of (my )?order|where('s| is) my|kahan hai|kaha hai|kidhar hai|dispatch hua|shipped yet|not (received|arrived)|nahi (aaya|mila|pahuncha)|abhi tak nahi|mera order|my order|order (id|number|no)|parcel (kahan|kab))\b|ऑर्डर कहाँ/,
  orderEta: /\border\b.*\b(kab|when|late|delay|delayed|arrive|reach|aayega|milega)\b|\b(kab|when)\b.*\border\b/,
  returns:
    /\b(returns?|refunds?|exchange|exchanges|exchang|replace|replacement|wapas|wapis|vapas|vapsi|wapsi|badal|badalna|badalni|badlo|change (the |my )?size|wrong (item|size|product|piece|colou?r)|galat|defect|defective|faulty|damaged|kharab|torn|phata|paise wapas|paisa wapas|money back)\b|वापस|रिटर्न|एक्सचेंज|रिफंड/,
  shipping:
    /\b(shipping|ship|ships|shipped|delivery|deliver|delivers|delivered|courier|dispatch|dispatched|postage|pincode|pin code|international|outside india|abroad|overseas|kitne din|kitna time|kitne dino|pahunch|pahuch|bhej|bhejo|bhejte|bhejna|how long|kab tak|kab milega|kab aayega|kab ayega|free shipping)\b|डिलीवरी|डिलिवरी/,
  size: /\b(size|sizes|sizing|fit|fits|fitting|chart|measurement|measurements|measure|naap|maap|chest|bust|waist|hips?|length|xs|xl|xxl|2xl|3xl|loose|tight)\b|साइज़|साइज/,
  payment: /\b(payment|payments|pay|paid|upi|gpay|phonepe|paytm|card|credit|debit|netbanking|net banking|cod|cash on delivery|emi|razorpay|transaction)\b/,
  discountCode:
    /\b(coupon|coupons|promo|promocode|promo code|voucher|cashback|code|discount|discounts|offer|offers|deal|deals|sale|bulk|wholesale|negotiate|bargain|student)\b/,
  cancel:
    /\b(cancel|cancelled|cancellation|cancel kar|change (my |the )?(order|address|number|phone)|edit (my |the )?order|modify (my |the )?order|address change|wrong address|galat address|order (change|edit))\b/,
  account: /\b(login|log in|sign in|signin|sign up|signup|register|my account|account|password|otp|verification|email code|profile)\b/,
  privacy: /\b(privacy|personal (data|information)|my data|data safe)\b/,
  terms: /\b(terms|conditions|t&c|tnc|terms of (use|service))\b/,
  about: /\b(about (you|dogri|the brand|us)|who are you|your story|brand story|handmade|handcraft|handcrafted|where (are|is) .* made|kaun ho)\b/,
  stock: /\b(available|availability|in stock|stock|sold out|out of stock|milega|mil jayega|mil sakta|hai kya|available hai|bacha hai)\b/,
  productVerb:
    /\b(show|dikhao|dikha|dikhaiye|chahiye|chahie|chaiye|looking for|looking|want|need|suggest|recommend|collection|collections|catalogue|catalog|new arrivals?|bestsellers?|anything|options|variety|designs?|pieces|buy|browse|shop|ideas?|set|sets|suit|suits|dress|dresses|lehenga|lehengas|saree|sarees|sari|salwar|palazzo|dupatta|gown|gowns|tops?|shirts?|jackets?|shrug|skirts?|blouse|clothes|clothing|outfits?|ethnic|wedding|festive|party|casual|daily wear|office wear|mehndi|sangeet|haldi|diwali|eid|navratri|karwa)\b/,
  sizeQuestion: /\b(chart|guide|measure|measurement|measurements|fit|fitting|naap|maap|which size|what size|konsa size|kaunsa size|kaun sa size|chest|bust|waist|hips?|length|help|suggest|recommend|how (do|to)|tell me)\b|साइज़ गाइड/,
};

export function topicHints(intent: Intent, text: string): string[] {
  if (intent === "shipping") {
    if (/\b(charge|charges|cost|costs|fee|fees|free|how much|kitna lagega|kitne ka|kitne rupaye|delivery charge|shipping charge|postage)\b/.test(text)) return ["charges"];
    if (/\b(international|outside india|abroad|overseas|dubai|usa|uk|canada|country|countries|which cities|available in|pincode|pin code|kahan)\b/.test(text)) return ["where we ship"];
    if (/\b(damaged|missing|opened|broken|torn|crushed)\b/.test(text)) return ["damaged"];
    if (/\b(not at home|not home|nobody|out of town|attempt)\b/.test(text)) return ["not at home"];
    if (/\b(how long|days|when|kab|kitne din|kitna time|kitne dino|dispatch|arrive|reach|pahunch|pahuch|eta|fast|urgent|time)\b/.test(text)) return ["leaves", "how long"];
    return ["leaves", "how long", "charges"];
  }
  if (intent === "returns") {
    if (/\b(refund|refunds|money back|paise|paisa|wapas milega)\b/.test(text)) return ["refund"];
    if (/\b(wrong|faulty|defect|defective|damaged|galat|kharab|torn|phata|broken)\b/.test(text)) return ["wrong or faulty"];
    if (/\b(exchange|exchanges|change (the |my )?size|size change|badal|badalna|badlo|different size|replace|replacement)\b/.test(text) && !/\breturns?\b/.test(text)) return ["exchanges"];
    if (/\b(can('| no)?t|cannot|not (accepted|allowed|eligible)|worn|washed|used|tag|tags|sale|final sale|custom|alter)\b/.test(text)) return ["can't take back", "7-day"];
    if (/\b(how|process|start|steps|kaise|procedure)\b/.test(text)) return ["how to start"];
    return ["7-day", "how to start"];
  }
  if (intent === "tracking") return ["tracking"];
  return [];
}

function isGreetingOnly(text: string): boolean {
  return RE.greeting.test(text) && text.split(" ").length <= 4;
}

/** Full parse of one customer message. */
export function parseMessage(rawText: string): ParsedMessage {
  const text = normalize(rawText);
  const filters = parseFilters(text);
  const filtered = hasProductFilters(filters);
  const result = (intent: Intent, followUp = false): ParsedMessage => ({
    intent,
    topics: topicHints(intent, text),
    filters,
    followUp,
  });

  if (!text) return result("unknown");
  if (isGreetingOnly(text)) return result("greeting");
  if (RE.bye.test(text) && text.split(" ").length <= 4) return result("bye");
  if (RE.thanks.test(text) && text.split(" ").length <= 5 && !filtered) return result("thanks");

  if (RE.human.test(text)) return result("human");
  if (RE.hours.test(text)) return result("hours");
  if (RE.cancel.test(text)) return result("cancel_change");
  if (RE.tracking.test(text) || RE.orderEta.test(text)) return result("tracking");
  if (RE.returns.test(text)) return result("returns");
  if (/\b(cod|cash on delivery)\b/.test(text)) return result("payment");

  const typed = filters.groups.some((g) => g.kind === "type");
  if (RE.shipping.test(text) && !(filtered && RE.productVerb.test(text) && typed && !/\b(delivery|shipping|courier|dispatch)\b/.test(text))) {
    return result("shipping");
  }
  if (RE.size.test(text)) {
    // "kurta set in M under 1500" is a product request; "size chart" or "which size" is a size question.
    const wantsProducts = filtered && filters.groups.length > 0 && !RE.sizeQuestion.test(text);
    return result(wantsProducts ? "product" : "size");
  }
  if (RE.payment.test(text)) return result("payment");
  if (RE.discountCode.test(text) && !typed) return result("discount");
  if (RE.account.test(text)) return result("account");
  if (RE.privacy.test(text)) return result("privacy");
  if (RE.terms.test(text)) return result("terms");
  if (RE.contact.test(text)) return result("contact");
  if (RE.about.test(text)) return result("about");

  if (filtered || RE.productVerb.test(text)) return result("product");
  if (RE.stock.test(text)) return result("stock");
  if (RE.thanks.test(text)) return result("thanks");
  if (RE.greeting.test(text)) return result("greeting");
  return result("unknown");
}

/**
 * Fill gaps in a short follow-up ("in green?", "under 1000", "M size hai?") from the customer's
 * earlier product question, so the conversation reads naturally.
 */
export function mergeFollowUp(current: ProductFilters, earlier: ProductFilters): ProductFilters {
  const kinds = new Set(current.groups.map((g) => g.kind));
  const carried = earlier.groups.filter((g) => !kinds.has(g.kind));
  return {
    groups: [...current.groups, ...carried],
    terms: current.terms.length ? current.terms : earlier.terms,
    maxPrice: current.maxPrice ?? earlier.maxPrice,
    minPrice: current.minPrice ?? earlier.minPrice,
    sizes: current.sizes.length ? current.sizes : earlier.sizes,
    badge: current.badge ?? earlier.badge,
    onSale: current.onSale || earlier.onSale,
    sort: current.sort ?? earlier.sort,
  };
}
