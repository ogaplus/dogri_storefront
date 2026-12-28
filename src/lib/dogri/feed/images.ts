import { absoluteUrl } from "@/lib/site";

const STORE_PHOTO = /\/functions\/v1\/store-images\/v1\/photos\/([0-9a-f]{32})$/;
const FEED_FILE = /^([0-9a-f]{32})\.jpg$/;

export function feedImageUrl(url: string): string {
  const token = STORE_PHOTO.exec(url)?.[1];
  return token ? absoluteUrl(`/feed-images/${token}.jpg`) : url;
}

export function storePhotoPath(file: string): string | null {
  const token = FEED_FILE.exec(file)?.[1];
  return token ? `/functions/v1/store-images/v1/photos/${token}` : null;
}
