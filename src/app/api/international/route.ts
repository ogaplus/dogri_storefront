import { dogriGet } from "@/lib/dogri/client";
import { apiError } from "@/lib/dogri/api-response";

export const dynamic = "force-static";
export const revalidate = 60;

interface InternationalData {
  enabled: boolean;
  countries: string[];
  products: Record<string, number>;
}

/** Selling outside India: countries served and the outside-India price (INR) per product handle. */
export async function GET() {
  try {
    const { data } = await dogriGet<InternationalData>("/international", {}, { live: true, revalidate: 60 });
    return Response.json(data);
  } catch (error) {
    return apiError("international", error);
  }
}
