/** "Celebrate in Colour" → ["Celebrate in", "Colour"]: the last word gets the italic serif accent. */
export function splitAccent(text: string): [string, string] {
  const words = text.trim().split(/\s+/);
  if (words.length < 2) return ["", text.trim()];
  return [words.slice(0, -1).join(" "), words[words.length - 1]];
}
