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
  MessageCircle,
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
import { whatsappChatHref } from "@/lib/whatsapp";
import { SocialIcon } from "@/components/ui/SocialIcon";
import { Logo } from "@/components/ui/Logo";
import { PaymentIcons } from "@/components/ui/PaymentIcons";
import { CurrencySwitcher } from "@/components/layout/CurrencySwitcher";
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
  "text-[13px] uppercase tracking-[0.08em] text-charcoal/80 underline decoration-transparent underline-offset-[5px] transition-colors hover:text-terracotta hover:decoration-terracotta/50";

function FooterLink({ label, href }: { label: string; href: string | null }) {
  if (!href) return <span className="text-[13px] uppercase tracking-[0.08em] text-charcoal/80">{label}</span>;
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

const heading = "mb-6 flex items-center gap-3 text-[12px] font-bold uppercase tracking-[0.24em] text-terracotta";
const contactLink = "-my-1.5 inline-block py-1.5 underline-offset-4 transition-colors hover:text-white hover:underline";

export function Footer({ columns, cards }: { columns: FooterColumn[]; cards?: FooterCard[] | null }) {
  const tel = `tel:${BRAND.phone.replace(/\s+/g, "")}`;
  const promises = promisesFrom(cards);

  return (
    <footer id="contact" className="mt-auto bg-ivory text-charcoal">
      <div className="border-t border-border bg-[#faf8f5]">
      {promises.length > 0 && (
      <div className="px-3 pt-6 sm:px-6 md:px-10 md:pt-8">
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
            className="group flex items-center gap-3 bg-white px-3.5 py-3 md:gap-3.5 md:px-5 md:py-3.5"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center text-terracotta">
              <Icon className="h-[19px] w-[19px]" strokeWidth={1.4} aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-[13.5px] font-bold tracking-[0.03em] text-charcoal md:text-[14.5px]">{title}</span>
              <span className="block text-[12px] leading-snug text-charcoal/65 md:text-[12.5px]">
                {note}
                {link && (
                  <>
                    {" "}
                    <Link href={link.href} className="py-2 text-terracotta underline underline-offset-[3px] transition-colors hover:text-terracotta-dark">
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

            <div className="pt-6 md:pt-8">
        <div className="overflow-hidden border-t border-border bg-white">
          <div
            className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,var(--links-fr))_minmax(0,1fr)]"
            style={{ "--links-fr": `${Math.max(columns.length, 1) * 0.75}fr` } as React.CSSProperties}
          >
            {/* Store and contact */}
            <div className="relative bg-[#8b2c28] px-6 py-10 text-white sm:px-10 md:py-12">
              <address className="space-y-6 text-[14px] not-italic leading-relaxed text-white/90">
                <p className="flex gap-3.5">
                  <MapPin className="mt-1 h-[18px] w-[18px] shrink-0 text-white/75" strokeWidth={1.3} aria-hidden />
                  <span className="max-w-[30ch]">{BRAND.address}</span>
                </p>
                <p className="flex gap-3.5">
                  <Mail className="mt-1 h-[18px] w-[18px] shrink-0 text-white/75" strokeWidth={1.3} aria-hidden />
                  <a href={`mailto:${BRAND.email}`} className={cn(contactLink, "break-all")}>
                    {BRAND.email}
                  </a>
                </p>
                <p className="flex flex-wrap items-center gap-x-6 gap-y-3">
                  <a href={tel} className={cn(contactLink, "inline-flex items-center gap-3.5 whitespace-nowrap")}>
                    <Phone className="h-[18px] w-[18px] shrink-0 text-white/75" strokeWidth={1.3} aria-hidden />
                    {BRAND.phone}
                  </a>
                  <a
                    href={whatsappChatHref()}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-white/50 px-4 py-1.5 text-[12px] font-bold uppercase tracking-[0.18em] text-white transition-colors hover:bg-white hover:text-[#8b2c28]"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" strokeWidth={1.4} aria-hidden />
                    Chat
                    <span className="sr-only"> with us on WhatsApp (opens in a new tab)</span>
                  </a>
                </p>
                <p className="flex gap-3.5 text-[13px] text-white/75">
                  <Clock className="mt-0.5 h-[18px] w-[18px] shrink-0 text-white/75" strokeWidth={1.3} aria-hidden />
                  <span>Customer care: {SUPPORT_HOURS_TEXT}</span>
                </p>
              </address>

            </div>

            {/* Studio footer groups */}
            <div
              className="grid grid-cols-2 gap-x-6 gap-y-10 px-6 py-10 sm:px-10 md:py-12 lg:grid-cols-[repeat(var(--cols),minmax(0,1fr))] lg:gap-0 lg:pl-12 lg:pr-0"
              style={{ "--cols": Math.max(columns.length, 1) } as React.CSSProperties}
            >
              {columns.map((column) => (
                <div key={column.title} className="lg:border-r lg:border-border lg:px-10 lg:first:pl-0">
                  <h2 className={heading}>
                    {column.title}
                  </h2>
                  <ul className="space-y-3.5">
                    {column.links.map((link, i) => (
                      <li key={`${link.label}-${i}`}>
                        <FooterLink {...link} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Brand */}
            <div className="flex flex-col border-t border-border px-6 py-10 sm:px-10 md:py-12 lg:border-t-0">
              <Link href="/" aria-label={`${BRAND.name} home`} className="inline-block self-start">
                <Logo className="h-14" />
              </Link>
              <p className="mt-5 max-w-sm text-[12.5px] uppercase leading-relaxed tracking-[0.06em] text-charcoal/70">{BRAND.description}</p>
              <p className="mt-6 inline-flex items-center gap-2 self-start border border-border px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-terracotta">
                <Globe2 className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden /> Shipping worldwide
              </p>
              <div className="mt-7">
                <p className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.2em] text-charcoal/60">Shop in your currency</p>
                <CurrencySwitcher variant="footer" />
              </div>
              {BRAND.socials.length > 0 && (
                <div className="mt-6 flex gap-2.5">
                  {BRAND.socials.map((social) => (
                    <a
                      key={social.href}
                      href={social.href}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={social.label}
                      className="grid h-9 w-9 place-items-center rounded-full border border-charcoal/20 transition-colors hover:border-terracotta hover:bg-terracotta hover:text-ivory"
                    >
                      <SocialIcon name={social.label} />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Copyright row on a block-print edge */}
          <span aria-hidden className="block h-px bg-border" />
          <div className="flex flex-col gap-3 px-6 py-4 text-[11px] uppercase tracking-[0.16em] text-charcoal/55 sm:px-10 md:flex-row md:items-center md:justify-between">
            <p>
              © {new Date().getFullYear()} {BRAND.name}, Jaipur. All rights reserved.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="text-charcoal/50">We accept</span>
              <PaymentIcons />
              <span className="hidden text-terracotta lg:inline">· Handcrafted in Jaipur</span>
            </div>
          </div>
        </div>
      </div>
      </div>
    </footer>
  );
}
