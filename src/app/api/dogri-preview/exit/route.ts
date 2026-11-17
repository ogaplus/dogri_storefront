import { cookies, draftMode } from "next/headers";
import { PREVIEW_COOKIE } from "@/lib/dogri/client";

/** "Exit preview": forget the token, leave draft mode and go back to the live site. */
export async function GET() {
  (await cookies()).delete(PREVIEW_COOKIE);
  (await draftMode()).disable();
  return new Response(null, {
    status: 303,
    headers: { location: "/", "cache-control": "private, no-store" },
  });
}
