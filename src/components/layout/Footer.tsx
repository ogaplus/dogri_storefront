import { Fragment } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Banknote,
  Clock,
  Gift,
  Globe2,
  Headphones,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  Scissors,
  ShieldCheck,
  Star,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { BRAND } from "@/lib/constants";
import { SUPPORT_HOURS_TEXT } from "@/lib/support-hours";
import { cn } from "@/lib/utils";
import { isExternalHref } from "@/lib/dogri/links";
import { SocialIcon } from "@/components/ui/SocialIcon";
import { Logo } from "@/components/ui/Logo";
import { PaymentIcons } from "@/components/ui/PaymentIcons";
import { FooterFabric } from "@/components/layout/FooterFabric";
import { FooterNewsletter, type FooterNewsletterProps } from "@/components/layout/FooterNewsletter";
import type { FooterCard } from "@/lib/dogri/catalog";

export interface FooterColumn {
  title: string;
  links: { label: string; href: string | null }[];
}

const CARD_ICONS: Record<string, LucideIcon> = {
  returns: RotateCcw,
  worldwide: Globe2,
  shipping: Truck,
  secure: ShieldCheck,
  cod: Banknote,
  gift: Gift,
  support: Headphones,
  handmade: Scissors,
  quality: BadgeCheck,
  star: Star,
};

const CARD_COLUMNS = ["", "lg:grid-cols-1", "lg:grid-cols-2", "lg:grid-cols-3", "lg:grid-cols-4"];

interface ServicePromise {
  icon: LucideIcon;
  title: string;
  note: string;
  link?: { label: string; href: string };
}

function promisesFrom(cards: FooterCard[] | null | undefined): ServicePromise[] {
  if (!cards) return PROMISES;
  return cards.slice(0, 4).map((card) => ({
    icon: CARD_ICONS[card.icon] ?? Star,
    title: card.title,
    note: card.text,
    link: card.link ?? undefined,
  }));
}

/** The four service promises that open the footer on every page. */
const PROMISES: ServicePromise[] = [
  {
    icon: RotateCcw,
    title: "Easy returns",
    note: "Return within 7 days of delivery.",
    link: { label: "See policy", href: "/pages/returns-exchanges" },
  },
  { icon: Globe2, title: "We ship worldwide", note: "From our Jaipur studio to your door, anywhere." },
  { icon: ShieldCheck, title: "Secure payment", note: "Safe, encrypted checkout with UPI, cards and more." },
  { icon: Banknote, title: "Cash on delivery", note: "COD available on orders across India." },
];

const linkClass =
  "text-[12.5px] uppercase tracking-[0.08em] text-charcoal/85 underline decoration-transparent underline-offset-[5px] transition-colors hover:text-terracotta hover:decoration-terracotta/50";

function FooterLink({ label, href }: { label: string; href: string | null }) {
  if (!href) return <span className="text-[12.5px] uppercase tracking-[0.08em] text-charcoal/85">{label}</span>;
  if (isExternalHref(href)) {
    return (
      <a href={href} className={linkClass} target="_blank" rel="noreferrer">
        {label}
      </a>
    );
  }
  return (
    <Link href={href} className={linkClass}>
      {label}
    </Link>
  );
}

const heading = "mb-3.5 text-[12px] font-bold uppercase tracking-[0.24em] text-terracotta";
const contactLink =
  "justify-self-start underline-offset-4 transition-colors hover:text-white hover:underline";
const contactRow = "grid grid-cols-[18px_minmax(0,1fr)] items-start gap-x-3";
const contactIcon = "mt-px h-[18px] w-[18px] text-white/75";

export function Footer({
  columns,
  cards,
  newsletter,
}: {
  columns: FooterColumn[];
  cards?: FooterCard[] | null;
  newsletter?: FooterNewsletterProps | null;
}) {
  const tel = `tel:${BRAND.phone.replace(/\s+/g, "")}`;
  const promises = promisesFrom(cards);

  return (
    <footer id="contact" className="mt-auto bg-ivory text-charcoal max-lg:[body:has([data-listing-bar])_&]:pb-12">
      <div className="border-t border-border bg-[#faf8f5]">
      {promises.length > 0 && (
      <div className="px-3 pt-4 sm:px-6 md:px-10 md:pt-4">
      <ul
        className={cn(
          "relative mx-auto grid max-w-[1440px] grid-cols-2 gap-px overflow-hidden border border-border bg-border",
          promises.length === 1 && "grid-cols-1",
          CARD_COLUMNS[promises.length]
        )}
      >
        {promises.map(({ icon: Icon, title, note, link }, index) => (
          <li
            key={`${index}-${title}`}
            className="group flex items-center gap-3 bg-white px-3.5 py-2 md:gap-3 md:px-4 md:py-2"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#8b2c28] text-white">
              <Icon className="h-[17px] w-[17px]" strokeWidth={1.6} aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-[13.5px] font-bold leading-tight tracking-[0.03em] text-charcoal md:text-[14px]">{title}</span>
              <span className="block text-[12px] leading-snug text-charcoal/65">
                {note}
                {link && (
                  <>
                    {" "}
                    <Link href={link.href} className="text-terracotta underline underline-offset-[3px] transition-colors hover:text-terracotta-dark">
                      {link.label}
                    </Link>
                  </>
                )}
              </span>
            </span>
          </li>
        ))}
      </ul>
      </div>
      )}
        <div className="mt-4 border-t border-border bg-white">
          <div
            className="grid grid-cols-1 lg:grid-cols-[minmax(19rem,0.95fr)_minmax(0,var(--links-fr))_minmax(0,1.5fr)]"
            style={{ "--links-fr": `${Math.max(columns.length, 1) * 0.85}fr` } as React.CSSProperties}
          >
            <div className="relative isolate overflow-hidden bg-[#8b2c28] px-6 py-7 text-white sm:px-10 lg:py-6 lg:pr-6">
              <FooterFabric />
              <h2 className="mb-3.5 text-[12px] font-bold uppercase tracking-[0.24em] text-white">Contact us</h2>
              <address className="grid gap-x-6 gap-y-2 text-[12.5px] not-italic leading-relaxed text-white/90 sm:grid-cols-2 lg:grid-cols-1">
                <p className={contactRow}>
                  <MapPin className={contactIcon} strokeWidth={1.3} aria-hidden />
                  <span>
                    {BRAND.addressLines.map((line) => (
                      <span key={line} className="block">
                        {line}
                      </span>
                    ))}
                  </span>
                </p>
                <div className="space-y-2">
                  <p className={contactRow}>
                    <Mail className={contactIcon} strokeWidth={1.3} aria-hidden />
                    <a href={`mailto:${BRAND.email}`} className={cn(contactLink, "break-all")}>
                      {BRAND.email}
                    </a>
                  </p>
                  <p className={contactRow}>
                    <Phone className={contactIcon} strokeWidth={1.3} aria-hidden />
                    <a href={tel} className={cn(contactLink, "whitespace-nowrap")}>
                      {BRAND.phone}
                    </a>
                  </p>
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    {[...BRAND.socials, ...BRAND.footerSocials].map((social, index) => (
                      <Fragment key={social.href}>
                        {index > 0 && <span aria-hidden className="h-3.5 w-px bg-white/50" />}
                        <span className={cn("flex items-center", index > 0 ? "gap-x-2" : "gap-x-3")}>
                          <SocialIcon name={social.label} className="h-[18px] w-[18px] shrink-0 text-white/75" />
                          <a href={social.href} target="_blank" rel="noreferrer" className={contactLink}>
                            {social.name}
                            <span className="sr-only"> on {social.label} (opens in a new tab)</span>
                          </a>
                        </span>
                      </Fragment>
                    ))}
                  </p>
                </div>
              </address>
            </div>

            <div
              className="grid grid-cols-2 gap-x-4 gap-y-7 px-6 py-7 sm:px-10 lg:grid-cols-[repeat(var(--cols),minmax(0,1fr))] lg:gap-0 lg:px-0 lg:py-6"
              style={{ "--cols": Math.max(columns.length, 1) } as React.CSSProperties}
            >
              {columns.map((group) => (
                <div key={group.title} className="lg:border-r lg:border-border lg:px-7 xl:px-10">
                  <h2 className={heading}>{group.title}</h2>
                  <ul className="space-y-2.5 text-[12.5px] leading-snug lg:space-y-1.5">
                    {group.links.map((link, i) => (
                      <li key={`${link.label}-${i}`}>
                        <FooterLink {...link} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="border-t border-border px-6 py-7 sm:px-10 lg:border-t-0 lg:py-6 lg:pl-7 lg:pr-24 xl:pl-10">
              <Link href="/" aria-label={`${BRAND.name} home`} className="inline-block">
                <Logo className="h-11" />
              </Link>
              <p className="mt-1.5 text-[11px] uppercase tracking-[0.2em] text-charcoal/70">{BRAND.tagline}</p>
              {newsletter && <FooterNewsletter {...newsletter} />}
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-border px-6 py-4 text-[11px] uppercase tracking-[0.14em] text-charcoal/70 sm:px-10 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-x-6 md:gap-y-2 md:py-3 md:pr-48">
            <p className="max-md:pr-16">
              © {new Date().getFullYear()} {BRAND.name}, Jaipur. All rights reserved.
            </p>
            <p className="flex items-center gap-2 max-md:pr-16">
              <Clock className="h-4 w-4 shrink-0 text-terracotta" strokeWidth={1.5} aria-hidden />
              <span>
                <span className="sr-only">Customer care hours: </span>
                {SUPPORT_HOURS_TEXT}
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="w-full sm:w-auto">We accept</span>
              <PaymentIcons />
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
