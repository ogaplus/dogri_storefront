import "server-only";

export function forwardedIpHeaders(ip: string | null | undefined): Record<string, string> {
  if (!ip || ip === "unknown") return {};
  const secret = process.env.DOGRI_PROXY_SECRET?.trim();
  return {
    "x-forwarded-for": ip,
    ...(secret ? { "x-dogri-client-ip": ip, "x-dogri-proxy-secret": secret } : {}),
  };
}
