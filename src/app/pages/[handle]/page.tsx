import type { Metadata } from "next";
import { ContactForm } from "@/components/pages/ContactForm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Mail, Phone } from "lucide-react";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { SectionRenderer } from "@/components/sections/SectionRenderer";
import { TocNav, type TocItem } from "@/components/pages/TocNav";
import { getPage, getPages } from "@/lib/dogri/catalog";
import { isHandle } from "@/lib/dogri/links";
import type { PageDetail } from "@/lib/dogri/types";
import { BRAND } from "@/lib/constants";
import { OG_BASE } from "@/lib/site";

interface PageProps {
  params: Promise<{ handle: string }>;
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
    title: page.seo.title,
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
    const { html, toc } = textBody(page);
    const others = (await getPages().catch(() => [])).filter((p) => p.handle !== page.handle);
    const tel = `tel:${BRAND.phone.replace(/\s+/g, "")}`;
    const isContact = page.handle === "contact-us" || page.handle === "contact";
    const hasToc = toc.length > 1 && !isContact;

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
          <article
            className={
              "dogri-rich-text page-text text-[14.5px] leading-[1.9] tracking-[0.02em] text-charcoal/85 md:text-[15px] " +
              "[&>:first-child]:mt-0 [&_h2]:mt-12 [&_h2]:text-[clamp(1.2rem,1.05rem+0.5vw,1.5rem)] [&_h2]:leading-snug " +
              "[&_h3]:text-[1.1rem] [&_a]:text-terracotta [&_a]:decoration-terracotta/40 " +
              (hasToc || isContact ? "max-w-[720px]" : "mx-auto max-w-[720px]")
            }
            dangerouslySetInnerHTML={{ __html: html }}
          />
          {isContact && <ContactForm />}
        </div>

        {/* Help */}
        <div className="mt-16 grid gap-12 border-t border-border pt-12 md:mt-24 md:grid-cols-2 md:gap-16">
          <div>
            <p className="kicker">Need help?</p>
            <p className="display-title mt-4 max-w-sm text-[clamp(22px,2.4vw,28px)] leading-snug">
              We&apos;re a call or an email away.
            </p>
            <div className="mt-6 space-y-3 text-[13px]">
              <a href={tel} className="flex items-center gap-3 whitespace-nowrap transition-colors hover:text-terracotta">
                <Phone className="h-4 w-4 text-terracotta" strokeWidth={1.3} /> {BRAND.phone}
              </a>
              <a
                href={`mailto:${BRAND.email}`}
                className="flex items-center gap-3 break-all transition-colors hover:text-terracotta"
              >
                <Mail className="h-4 w-4 shrink-0 text-terracotta" strokeWidth={1.3} /> {BRAND.email}
              </a>
            </div>
          </div>
          {others.length > 0 && (
            <div>
              <p className="kicker">More help</p>
              <ul className="mt-4 divide-y divide-border border-y border-border">
                {others.map((p) => (
                  <li key={p.handle}>
                    <Link
                      href={`/pages/${p.handle}`}
                      className="group flex items-center justify-between py-3.5 text-[13px] transition-colors hover:text-terracotta"
                    >
                      {p.title}
                      <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" strokeWidth={1.3} />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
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
