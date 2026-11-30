import { dogriGet } from "@/lib/dogri/client";
import { apiError, json } from "@/lib/dogri/api-response";

interface InternationalData {
  enabled: boolean;
  countries: string[];
  products: Record<string, number>;
}

/** Selling outside India: countries served and the outside-India price (INR) per product handle. */
export async function GET() {
  try {
    const { data } = await dogriGet<InternationalData>("/international", {}, { live: true, revalidate: 60 });
    return json(data);
  } catch (error) {
    return apiError("international", error);
  }
}
