import { draftMode } from "next/headers";
import { dogriGet } from "@/lib/dogri/client";
import type { StoreInfo } from "@/lib/dogri/types";

/** Shown on every page while a CMS preview is active. */
export async function PreviewBanner() {
  const { isEnabled } = await draftMode();
  if (!isEnabled) return null;

  let label: string | null = null;
  let expiresAt: string | null = null;
  try {
    const { meta } = await dogriGet<StoreInfo>("/store");
    label = meta.preview?.label ?? null;
    expiresAt = meta.preview?.expiresAt ?? null;
  } catch {
    // Treated like an expired preview below.
  }

  const until = expiresAt
    ? new Date(expiresAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <div className="sticky top-0 z-[80] flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-wine-deep px-4 py-2 text-[10.5px] uppercase tracking-[0.16em] text-ivory">
      <span>
        {label
          ? `Preview: ${label}${until ? ` · until ${until}` : ""}`
          : "This preview has expired. Open a new preview from Storefront Studio."}
      </span>
      {/* A plain link: prefetching the exit route would end the preview by accident. */}
      <a href="/api/dogri-preview/exit" className="font-bold underline underline-offset-[5px]">
        Exit preview
      </a>
    </div>
  );
}
