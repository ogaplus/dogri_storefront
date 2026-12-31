import type { Metadata } from "next";
import { ContactForm } from "@/components/pages/ContactForm";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { SectionRenderer } from "@/components/sections/SectionRenderer";
import { TocNav, type TocItem } from "@/components/pages/TocNav";
import { getPage } from "@/lib/dogri/catalog";
import { isHandle } from "@/lib/dogri/links";
import type { PageDetail } from "@/lib/dogri/types";
import { BRAND } from "@/lib/constants";
import { OG_BASE, pageTitle } from "@/lib/site";

interface PageProps {
  params: Promise<{ handle: string }>;
}

export async function generateStaticParams() {
  return [];
}

async function loadPage(params: PageProps["params"]) {
  const { handle } = await params;
  return isHandle(handle) ? getPage(handle) : null;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const page = await loadPage(params);
  if (!page) return { title: "Page Not Found", robots: { index: false } };
  const description = page.seo.description || `${page.title} at ${BRAND.name}, ethnic wear from Jaipur.`;
  const url = `/pages/${page.handle}`;
  return {
    title: pageTitle(page.seo.title),
    description,
    alternates: { canonical: url },
    openGraph: {
      ...OG_BASE,
      title: page.seo.title,
      description,
      url,
      ...(page.seo.image ? { images: [page.seo.image.url] } : {}),
    },
  };
}

const decode = (s: string) =>
  s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ").trim();
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";

/**
 * One reading column out of a page's text sections: each section's heading becomes an <h2>
 * (skipping one that just repeats the page title), and every <h2> gets an id for the
 * "On this page" list.
 */
function textBody(page: PageDetail) {
  const parts: string[] = [];
  for (const s of page.sections) {
    if (s.type !== "rich_text") continue;
    const heading = s.heading.trim();
    if (heading && heading.toLowerCase() !== page.title.trim().toLowerCase()) {
      parts.push(`<h2>${heading.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</h2>`);
    }
    parts.push(s.body.html);
  }
  const toc: TocItem[] = [];
  const used = new Set<string>();
  const html = parts.join("").replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/g, (_, attrs: string, inner: string) => {
    const label = decode(inner);
    let id = slug(label);
    for (let n = 2; used.has(id); n++) id = `${slug(label)}-${n}`;
    used.add(id);
    toc.push({ id, label });
    return `<h2${attrs} id="${id}">${inner}</h2>`;
  });
  return { html, toc };
}

const CONTACT_KINDS: Record<string, string> = {
  visit: "visit",
  address: "visit",
  call: "call",
  phone: "call",
  email: "email",
  mail: "email",
  whatsapp: "whatsapp",
};

function contactLines(html: string) {
  return html.replace(
    /<p(?:\s[^>]*)?>\s*<strong>\s*([A-Za-z ]+?)\s*:?\s*<\/strong>\s*:?\s*([\s\S]*?)<\/p>/g,
    (all, label: string, rest: string) => {
      const kind = CONTACT_KINDS[label.trim().toLowerCase()];
      if (!kind) return all;
      let body = rest.trim();
      if (kind === "call" && !/<a\b/.test(body)) {
        body = `<a href="tel:${decode(body).replace(/[^\d+]/g, "")}">${body}</a>`;
      }
      return `<p class="contact-line" data-kind="${kind}"><span class="sr-only">${label.trim()}: </span>${body}</p>`;
    }
  );
}

function VisitMap() {
  const place = encodeURIComponent(BRAND.address);
  return (
    <figure className="overflow-hidden rounded-2xl border border-border bg-white shadow-[0_18px_40px_-28px_rgb(46_36_34/0.45)]">
      <iframe
        title={`Map to ${BRAND.name} in Jaipur`}
        src={`https://maps.google.com/maps?q=${place}&z=15&output=embed`}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        className="block h-[240px] w-full border-0 [filter:grayscale(0.35)_sepia(0.12)] md:h-[270px]"
      />
      <figcaption className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4">
        <span>
          <span className="label-caps block text-[11px] text-terracotta">Find us</span>
          <span className="mt-1 block text-[14px] text-charcoal">Jaipur, Rajasthan</span>
        </span>
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${place}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-terracotta px-4 py-2 text-[12px] uppercase tracking-[0.14em] text-terracotta transition-colors hover:bg-terracotta hover:text-ivory"
        >
          Get directions <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
        </a>
      </figcaption>
    </figure>
  );
}

/** Centred page title with a hairline, booti and hairline underneath. */
function PageTitle({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-3xl pb-10 text-center md:pb-14">
      <h1 className="display-title text-[clamp(26px,3.2vw,40px)]">{title}</h1>
      <span aria-hidden className="mt-6 flex items-center justify-center gap-3">
        <span className="h-px w-10 bg-terracotta/40" />
        <svg viewBox="0 0 100 100" className="h-5 w-5">
          <use href="#booti" />
        </svg>
        <span className="h-px w-10 bg-terracotta/40" />
      </span>
    </div>
  );
}

/** Content pages built in Storefront Studio (About, Contact, policies…). */
export default async function ContentPage({ params }: PageProps) {
  const page = await loadPage(params);
  if (!page) notFound();

  const startsWithHero = page.sections[0]?.type === "hero";
  // Text-only pages (policies, FAQs, contact) get the reading layout.
  const textOnly = page.sections.length > 0 && page.sections.every((s) => s.type === "rich_text");

  if (textOnly) {
    const isContact = page.handle === "contact-us" || page.handle === "contact";
    const body = textBody(page);
    const toc = body.toc;
    const hasToc = toc.length > 1 && !isContact;
    const html = isContact ? contactLines(body.html) : body.html;
    const article = (
      <article
        className={
          "dogri-rich-text page-text text-[14.5px] leading-[1.9] tracking-[0.02em] text-charcoal/85 md:text-[15px] " +
          "[&>:first-child]:mt-0 [&_h2]:mt-12 [&_h2]:text-[clamp(1.2rem,1.05rem+0.5vw,1.5rem)] [&_h2]:leading-snug " +
          "[&_h3]:text-[1.1rem] [&_a]:text-terracotta [&_a]:decoration-terracotta/40 " +
          (hasToc || isContact ? "max-w-[720px]" : "mx-auto max-w-[720px]")
        }
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );

    return (
      <div className="container-premium pb-20 pt-6 md:pb-28 md:pt-10">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: page.title }]} />
        <PageTitle title={page.title} />

        <div
          className={
            isContact
              ? "grid grid-cols-1 items-start gap-12 border-t border-border pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] xl:gap-20"
              : hasToc
                ? "grid grid-cols-1 gap-12 border-t border-border pt-12 lg:grid-cols-[200px_minmax(0,720px)] lg:justify-center xl:gap-24"
                : "border-t border-border pt-12"
          }
        >
          {/* On this page */}
          {hasToc && (
            <aside className="hidden lg:block">
              <div className="sticky top-24">
                <TocNav items={toc} />
              </div>
            </aside>
          )}

          {/* Text */}
          {isContact ? (
            <div className="min-w-0 max-w-[720px] space-y-10">
              {article}
              <VisitMap />
            </div>
          ) : (
            article
          )}
          {isContact && <ContactForm />}
        </div>

      </div>
    );
  }

  return (
    <>
      {!startsWithHero && (
        <div className="container-premium pt-6 md:pt-10">
          <Breadcrumb items={[{ label: "Home", href: "/" }, { label: page.title }]} />
          <PageTitle title={page.title} />
        </div>
      )}
      <SectionRenderer sections={page.sections} heroIsPageHeading={startsWithHero} />
      {page.sections.length === 0 && (
        <p className="container-premium py-12 text-center text-[13px] text-muted">This page has no content yet.</p>
      )}
    </>
  );
}
