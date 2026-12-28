import { productFeedResponse } from "@/lib/dogri/feed/response";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export function GET() {
  return productFeedResponse("google");
}
