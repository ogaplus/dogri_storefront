import { getSiteCodes } from "@/lib/dogri/catalog";
import { headScripts } from "@/lib/site-codes";
import { siteUrl } from "@/lib/site";

const LIVE_SITE = "https://dogrijaipur.com";

export async function SiteCodes() {
  const codes = await getSiteCodes();
  const scripts = siteUrl() === LIVE_SITE ? headScripts(codes) : [];
  return (
    <>
      {codes
        .filter((code) => code.kind === "verification")
        .map((code) => (
          <meta key={`${code.name}-${code.value}`} name={code.name} content={code.value} />
        ))}
      {scripts.map(({ key, src, code }) =>
        src ? (
          <script key={key} async src={src} />
        ) : (
          <script key={key} dangerouslySetInnerHTML={{ __html: code ?? "" }} />
        )
      )}
    </>
  );
}
