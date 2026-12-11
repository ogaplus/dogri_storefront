import { courierPincode } from "@/lib/dogri/account";
import { json } from "@/lib/dogri/api-response";
import { clientIp, rateLimit } from "@/lib/chat/rate-limit";

const LIMIT = 30;
const WINDOW_MS = 60_000;

export async function GET(request: Request) {
  const pin = (new URL(request.url).searchParams.get("pincode") ?? "").replace(/\D/g, "");
  if (!/^[1-9]\d{5}$/.test(pin)) return json({ error: "Enter a 6-digit PIN code." }, 422);
  const ip = clientIp(request);
  if (!rateLimit(`delivery:${ip}`, LIMIT, WINDOW_MS).ok) {
    return json({ error: "Too many checks. Try again in a minute." }, 429);
  }
  const result = await courierPincode(pin, ip);
  if (result.status !== 200) return json({ enabled: false, pincode: pin });
  return json(result.body);
}
