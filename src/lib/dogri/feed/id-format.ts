export function groupIdFromHash(hash: string): string {
  return `DOGRI${hash.slice(0, 10).toUpperCase()}`;
}

export function itemIdFromGroup(groupId: string, code: string): string {
  return `${groupId}-${code.replace(/[^A-Za-z0-9]+/g, "-")}`.slice(0, 50);
}
