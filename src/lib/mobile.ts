export function indianMobile(value: string): string | null {
  return /^(?:\+?91|0)?([6-9]\d{9})$/.exec(value.replace(/[\s-]/g, ""))?.[1] ?? null;
}

export const MOBILE_ERROR = "Enter a 10-digit WhatsApp number, or leave it empty.";
