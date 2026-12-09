/** Group the product master's free-text colours ("PISTA GREEN", "Firozi") into shoppable families. */
export const COLOUR_FAMILIES = [
  { id: "multi", name: "Multi", hex: "conic-gradient(#e7a3b0,#e3a72f,#7aa05a,#3f8fa8,#6c4f9a,#e7a3b0)", match: /multi|rainbow|ombre/ },
  { id: "maroon", name: "Maroons", hex: "#7a2430", match: /maroon|wine|burgundy|oxblood|mehroon/ },
  { id: "peach", name: "Peaches", hex: "#f2b08f", match: /peach|coral|salmon|apricot/ },
  { id: "orange", name: "Oranges", hex: "#e07a2f", match: /orange|rust|saffron|kesari|tangerine|carrot/ },
  { id: "pink", name: "Pinks", hex: "#e7a3b0", match: /pink|rose|rani|blush|magenta|fuchsia|gulabi/ },
  { id: "red", name: "Reds", hex: "#c0392b", match: /red|cherry|scarlet|crimson|lal/ },
  { id: "gold", name: "Golds", hex: "#c9a14a", match: /gold|copper|bronze|metallic|zari/ },
  { id: "yellow", name: "Yellows", hex: "#efc23c", match: /mustard|yellow|haldi|lemon|butter/ },
  { id: "mint", name: "Mints", hex: "#a8d5ba", match: /mint|pista|sage|pastel green|seafoam/ },
  { id: "green", name: "Greens", hex: "#5f8f45", match: /green|chutny|mehndi|lime|olive|emerald|bottle|parrot|tota/ },
  { id: "teal", name: "Teals", hex: "#2a9d9a", match: /teal|firozi|turquoise|aqua|peacock|ferozi/ },
  { id: "navy", name: "Navy", hex: "#22325c", match: /navy|ink|midnight/ },
  { id: "blue", name: "Blues", hex: "#4a83c4", match: /blue|sky|powder|indigo|cobalt|denim/ },
  { id: "purple", name: "Purples", hex: "#6c4f9a", match: /purple|violet|lavender|lilac|mauve|plum|onion|jamuni/ },
  { id: "white", name: "Whites", hex: "#f7f3ea", match: /white|ivory|off|cream|pearl/ },
  { id: "beige", name: "Beiges", hex: "#d8c3a0", match: /beige|brown|coffee|tan|camel|nude|khaki|mocha|chikoo|fawn/ },
  { id: "black", name: "Blacks", hex: "#2b2b2b", match: /black|grey|gray|charcoal|silver|smoke/ },
] as const;

export function colourFamily(colour: string | null): string {
  const value = (colour ?? "").toLowerCase();
  return COLOUR_FAMILIES.find((f) => f.match.test(value))?.id ?? "other";
}
