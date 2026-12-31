export type TrackingKind =
  | "gtm"
  | "ga4"
  | "google_ads"
  | "meta_pixel"
  | "clarity"
  | "tiktok"
  | "pinterest"
  | "snapchat"
  | "linkedin"
  | "hotjar";

export interface SiteCode {
  kind: TrackingKind | "verification";
  name: string;
  value: string;
}

export interface HeadScript {
  key: string;
  src?: string;
  code?: string;
}

const FORMATS: Record<TrackingKind, RegExp> = {
  gtm: /^GTM-[A-Z0-9]{4,12}$/,
  ga4: /^G-[A-Z0-9]{6,14}$/,
  google_ads: /^AW-[0-9]{6,14}$/,
  meta_pixel: /^[0-9]{10,20}$/,
  clarity: /^[a-z0-9]{8,14}$/,
  tiktok: /^[A-Z0-9]{18,24}$/,
  pinterest: /^[0-9]{10,16}$/,
  snapchat: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
  linkedin: /^[0-9]{4,10}$/,
  hotjar: /^[0-9]{4,10}$/,
};
const VERIFICATION_NAME = /^[a-z0-9][a-z0-9.:_-]{2,59}$/;
const VERIFICATION_VALUE = /^[A-Za-z0-9_.=+/:-]{6,200}$/;

export const DEFAULT_CODES: SiteCode[] = [
  { kind: "gtm", name: "", value: "GTM-PRS6NKC7" },
  { kind: "verification", name: "facebook-domain-verification", value: "981d8xrgx696fxgv337p10qkjdwc6o" },
];

function isSafe(code: SiteCode): boolean {
  if (code.kind === "verification") {
    return (
      VERIFICATION_NAME.test(code.name) &&
      (code.name.includes("verif") || code.name === "msvalidate.01") &&
      VERIFICATION_VALUE.test(code.value)
    );
  }
  return Object.hasOwn(FORMATS, code.kind) && FORMATS[code.kind].test(code.value);
}

export function readSiteCodes(raw: unknown): SiteCode[] {
  if (!Array.isArray(raw)) return DEFAULT_CODES;
  return raw.flatMap((item) => {
    const { kind, name, value } = (item ?? {}) as Record<string, unknown>;
    if (typeof kind !== "string" || typeof name !== "string" || typeof value !== "string") return [];
    const code = { kind, name, value } as SiteCode;
    return isSafe(code) ? [code] : [];
  });
}

const GOOGLE_START =
  "window.dataLayer = window.dataLayer || [];\nfunction gtag(){dataLayer.push(arguments);}\ngtag('js', new Date());";

const META_LOADER =
  "!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');";
const CLARITY_LOADER =
  '(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script",';
const TIKTOK_LOADER =
  '!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{};ttq._i[e]=[];ttq._i[e]._u=r;ttq._t=ttq._t||{};ttq._t[e]=+new Date;ttq._o=ttq._o||{};ttq._o[e]=n||{};var o=d.createElement("script");o.type="text/javascript";o.async=!0;o.src=r+"?sdkid="+e+"&lib="+t;var a=d.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)}}(window,document,"ttq");';
const PINTEREST_LOADER =
  '!function(e){if(!window.pintrk){window.pintrk=function(){window.pintrk.queue.push(Array.prototype.slice.call(arguments))};var n=window.pintrk;n.queue=[],n.version="3.0";var t=document.createElement("script");t.async=!0,t.src=e;var r=document.getElementsByTagName("script")[0];r.parentNode.insertBefore(t,r)}}("https://s.pinimg.com/ct/core.js");';
const SNAPCHAT_LOADER =
  '(function(e,t,n){if(e.snaptr)return;var a=e.snaptr=function(){a.handleRequest?a.handleRequest.apply(a,arguments):a.queue.push(arguments)};a.queue=[];var s="script",r=t.createElement(s);r.async=!0;r.src=n;var u=t.getElementsByTagName(s)[0];u.parentNode.insertBefore(r,u)})(window,document,"https://sc-static.net/scevent.min.js");';
const LINKEDIN_LOADER =
  '(function(l){if(!l){window.lintrk=function(a,b){window.lintrk.q.push([a,b])};window.lintrk.q=[]}var s=document.getElementsByTagName("script")[0];var b=document.createElement("script");b.type="text/javascript";b.async=true;b.src="https://snap.licdn.com/li.lms-analytics/insight.min.js";s.parentNode.insertBefore(b,s)})(window.lintrk);';
const HOTJAR_LOADER =
  '(function(h,o,t,j,a,r){h.hj=h.hj||function(){(h.hj.q=h.hj.q||[]).push(arguments)};a=o.getElementsByTagName("head")[0];r=o.createElement("script");r.async=1;r.src=t+h._hjSettings.hjid+j+h._hjSettings.hjsv;a.appendChild(r)})(window,document,"https://static.hotjar.com/c/hotjar-",".js?sv=");';

export function headScripts(codes: SiteCode[]): HeadScript[] {
  const ids = (kind: TrackingKind) => codes.filter((code) => code.kind === kind).map((code) => code.value);
  const calls = (values: string[], call: (id: string) => string) => values.map(call).join("");
  const scripts: HeadScript[] = [];

  const gtm = ids("gtm");
  const googleTags = [...ids("ga4"), ...ids("google_ads")];
  const meta = ids("meta_pixel");
  gtm.forEach((id) => scripts.push({ key: id, src: `https://www.googletagmanager.com/gtm.js?id=${id}` }));
  if (gtm.length + googleTags.length > 0) {
    scripts.push({ key: "google", code: GOOGLE_START + calls(googleTags, (id) => `\ngtag('config', '${id}');`) });
  }
  if (googleTags.length > 0) {
    scripts.push({ key: "google-tag", src: `https://www.googletagmanager.com/gtag/js?id=${googleTags[0]}` });
  }

  if (ids("ga4").length + meta.length > 0) {
    scripts.push({ key: "own-tags", code: `window.dogriTags=${JSON.stringify({ ga4: ids("ga4"), meta })};` });
  }
  if (meta.length > 0) {
    scripts.push({
      key: "meta",
      code: META_LOADER + calls(meta, (id) => `fbq('init','${id}');fbq('trackSingle','${id}','PageView');`),
    });
  }
  ids("clarity")
    .slice(0, 1)
    .forEach((id) => scripts.push({ key: "clarity", code: `${CLARITY_LOADER}"${id}");` }));
  const tiktok = ids("tiktok");
  if (tiktok.length > 0) {
    scripts.push({ key: "tiktok", code: `${TIKTOK_LOADER}${calls(tiktok, (id) => `ttq.load("${id}");`)}ttq.page();` });
  }
  const pinterest = ids("pinterest");
  if (pinterest.length > 0) {
    scripts.push({
      key: "pinterest",
      code: `${PINTEREST_LOADER}${calls(pinterest, (id) => `pintrk("load","${id}");`)}pintrk("page");`,
    });
  }
  const snapchat = ids("snapchat");
  if (snapchat.length > 0) {
    scripts.push({
      key: "snapchat",
      code: `${SNAPCHAT_LOADER}${calls(snapchat, (id) => `snaptr("init","${id}");`)}snaptr("track","PAGE_VIEW");`,
    });
  }
  const linkedin = ids("linkedin");
  if (linkedin.length > 0) {
    scripts.push({
      key: "linkedin",
      code: `window._linkedin_partner_id="${linkedin[0]}";window._linkedin_data_partner_ids=window._linkedin_data_partner_ids||[];${calls(linkedin, (id) => `window._linkedin_data_partner_ids.push("${id}");`)}${LINKEDIN_LOADER}`,
    });
  }
  ids("hotjar")
    .slice(0, 1)
    .forEach((id) =>
      scripts.push({ key: "hotjar", code: `window._hjSettings={hjid:${id},hjsv:6};${HOTJAR_LOADER}` })
    );
  return scripts;
}
