/** Group the product master's free-text colours ("PISTA GREEN", "Firozi") into shoppable families. */
export const COLOUR_FAMILIES = [
  { id: "pink", name: "Pinks", hex: "#e7a3b0", match: /pink|rose|peach|rani|blush/ },
  { id: "red", name: "Reds", hex: "#b23a35", match: /red|maroon|wine|rust|burgundy/ },
  { id: "yellow", name: "Yellows", hex: "#e3a72f", match: /mustard|golden|gold|yellow|haldi/ },
  { id: "green", name: "Greens", hex: "#7aa05a", match: /green|pista|chutny|mehndi|lime|olive|mint/ },
  { id: "blue", name: "Blues", hex: "#3f8fa8", match: /blue|firozi|teal|aqua|navy|sky/ },
  { id: "purple", name: "Purples", hex: "#6c4f9a", match: /purple|violet|lavender|lilac|mauve/ },
  { id: "neutral", name: "Neutrals", hex: "#e6d8bf", match: /cream|beige|white|ivory|off|black|grey|gray|brown|coffee/ },
] as const;

export function colourFamily(colour: string | null): string {
  const value = (colour ?? "").toLowerCase();
  return COLOUR_FAMILIES.find((f) => f.match.test(value))?.id ?? "other";
}
