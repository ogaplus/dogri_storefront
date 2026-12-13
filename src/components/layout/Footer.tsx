import Link from "next/link";
import { ArrowRight, Banknote, Clock, Globe2, Mail, MapPin, MessageCircle, Phone, RotateCcw, ShieldCheck, Store } from "lucide-react";
import { BRAND } from "@/lib/constants";
import { SUPPORT_HOURS_TEXT } from "@/lib/support-hours";
import { cn } from "@/lib/utils";
import { isExternalHref } from "@/lib/dogri/links";
import { whatsappChatHref } from "@/lib/whatsapp";
import { SocialIcon } from "@/components/ui/SocialIcon";
import { Logo } from "@/components/ui/Logo";
import { PaymentIcons } from "@/components/ui/PaymentIcons";
import { CurrencySwitcher } from "@/components/layout/CurrencySwitcher";

export interface FooterColumn {
  title: string;
  links: { label: string; href: string | null }[];
}

/** The four service promises that open the footer on every page. */
const PROMISES = [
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
  "text-[14px] text-charcoal/80 underline decoration-transparent underline-offset-[5px] transition-colors hover:text-terracotta hover:decoration-terracotta/50";

function FooterLink({ label, href }: { label: string; href: string | null }) {
  if (!href) return <span className="text-[14px] text-charcoal/80">{label}</span>;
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

/** Petal centres and the outward direction each one blooms towards on hover. */
const PETALS = [
  { cx: 50, cy: 22, dx: 0, dy: -1 },
  { cx: 76, cy: 38, dx: 0.93, dy: -0.36 },
  { cx: 68, cy: 68, dx: 0.67, dy: 0.74 },
  { cx: 32, cy: 68, dx: -0.67, dy: 0.74 },
  { cx: 24, cy: 38, dx: -0.93, dy: -0.36 },
];

/**
 * Hand-block booti in the footer medallion. It turns slowly, its gold centre breathes, and on
 * hover the petals open outwards (see "BOOTI MEDALLION" in globals.css). Reduce motion stills it.
 */
function Booti({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={className}>
      <g className="booti-spin">
        {PETALS.map((p) => (
          <circle
            key={`${p.cx}-${p.cy}`}
            cx={p.cx}
            cy={p.cy}
            r="11"
            className="booti-petal fill-terracotta"
            style={{ "--dx": `${p.dx * 5}px`, "--dy": `${p.dy * 5}px` } as React.CSSProperties}
          />
        ))}
      </g>
      <circle cx="50" cy="48" r="9" className="booti-core fill-gold" />
    </svg>
  );
}

const heading = "mb-6 flex items-center gap-3 text-[12px] font-bold uppercase tracking-[0.24em] text-terracotta";
const contactLink = "-my-1.5 inline-block py-1.5 transition-colors hover:text-white";

/**
 * Site footer: four service promises on white cards, then a panel set on a sand, block-printed
 * frame. Inside: the store and contact block on a brand-red,
 * block-printed column; one column per Storefront Studio footer group; the brand block; and a
 * kinari-edged copyright row.
 */
export function Footer({ columns }: { columns: FooterColumn[] }) {
  const tel = `tel:${BRAND.phone.replace(/\s+/g, "")}`;
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${BRAND.name} ${BRAND.address}`)}`;

  return (
    <footer id="contact" className="mt-auto bg-ivory text-charcoal">
      {/* One block-printed sand frame holds both the promise cards and the main panel. */}
      <div className="print-frame print-booti">
      {/* Service promises: flat cards on the printed frame */}
      <div className="px-3 pb-2 pt-8 sm:px-6 md:px-10 md:pt-12">
      <ul className="relative mx-auto grid max-w-[1440px] grid-cols-1 gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-4">
        {PROMISES.map(({ icon: Icon, title, note, link }) => (
          <li
            key={title}
            className="neu-card group flex items-center gap-4 rounded-2xl px-5 py-5 md:gap-5 md:px-6 md:py-6"
          >
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-terracotta text-ivory ring-1 ring-gold/60 ring-offset-[3px] ring-offset-sand transition-transform duration-300 group-hover:scale-105">
              <Icon className="h-[21px] w-[21px]" strokeWidth={1.4} aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-[15px] font-bold tracking-[0.03em] text-charcoal md:text-[16px]">{title}</span>
              <span className="mt-0.5 block text-[13px] leading-relaxed text-charcoal/65">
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

      {/* The main panel, pressed into the frame */}
      <div className="px-3 py-6 sm:px-6 md:px-10 md:pb-12 md:pt-6">
        <div className="neu-panel mx-auto max-w-[1440px] rounded-[20px] bg-ivory">
          <div
            className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,var(--links-fr))_minmax(0,1fr)]"
            style={{ "--links-fr": `${Math.max(columns.length, 1) * 0.75}fr` } as React.CSSProperties}
          >
            {/* Store and contact */}
            <div className="print-booti relative rounded-t-[20px] bg-wine px-6 py-10 lg:rounded-tr-none text-ivory [--print-color:var(--ivory)] [--print-opacity:0.07] sm:px-10 md:py-12">
              <a href={maps} target="_blank" rel="noreferrer" className="group inline-flex items-start gap-3">
                <Store className="mt-0.5 h-7 w-7 shrink-0" strokeWidth={1.2} aria-hidden />
                <span className="text-[14px] font-bold uppercase leading-snug tracking-[0.18em]">
                  Visit our
                  <br />
                  Jaipur store
                  <span className="mt-3 flex items-center gap-1.5 text-[10.5px] tracking-[0.2em] text-ivory/70 transition-colors group-hover:text-ivory">
                    Get directions
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" strokeWidth={1.8} aria-hidden />
                  </span>
                </span>
              </a>

              <address className="mt-9 space-y-6 text-[14px] not-italic leading-relaxed text-ivory/85">
                <p className="flex gap-3.5">
                  <MapPin className="mt-1 h-[18px] w-[18px] shrink-0 text-ivory" strokeWidth={1.3} aria-hidden />
                  <span className="max-w-[30ch]">{BRAND.address}</span>
                </p>
                <p className="flex gap-3.5">
                  <Mail className="mt-1 h-[18px] w-[18px] shrink-0 text-ivory" strokeWidth={1.3} aria-hidden />
                  <a href={`mailto:${BRAND.email}`} className={cn(contactLink, "break-all")}>
                    {BRAND.email}
                  </a>
                </p>
                <p className="flex flex-wrap items-center gap-x-6 gap-y-3">
                  <a href={tel} className={cn(contactLink, "inline-flex items-center gap-3.5 whitespace-nowrap")}>
                    <Phone className="h-[18px] w-[18px] shrink-0 text-ivory" strokeWidth={1.3} aria-hidden />
                    {BRAND.phone}
                  </a>
                  <a
                    href={whatsappChatHref()}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 border border-ivory/50 px-3.5 py-1.5 text-[12px] font-bold uppercase tracking-[0.18em] text-ivory transition-colors hover:bg-ivory hover:text-terracotta"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" strokeWidth={1.4} aria-hidden />
                    Chat
                    <span className="sr-only"> with us on WhatsApp (opens in a new tab)</span>
                  </a>
                </p>
                <p className="flex gap-3.5 text-[13px] text-ivory/70">
                  <Clock className="mt-0.5 h-[18px] w-[18px] shrink-0 text-ivory" strokeWidth={1.3} aria-hidden />
                  <span>Customer care: {SUPPORT_HOURS_TEXT}</span>
                </p>
              </address>

              <span className="booti-medallion absolute -right-10 top-1/2 hidden h-20 w-20 -translate-y-1/2 place-items-center rounded-full bg-ivory shadow-[0_10px_30px_-12px_rgba(46,36,34,0.5)] ring-1 ring-gold/50 ring-offset-4 ring-offset-ivory lg:grid">
                <Booti className="h-12 w-12" />
              </span>
            </div>

            {/* Studio footer groups */}
            <div
              className="grid grid-cols-2 gap-x-6 gap-y-10 px-6 py-10 sm:px-10 md:py-12 lg:grid-cols-[repeat(var(--cols),minmax(0,1fr))] lg:gap-0 lg:pl-20 lg:pr-0"
              style={{ "--cols": Math.max(columns.length, 1) } as React.CSSProperties}
            >
              {columns.map((column) => (
                <div key={column.title} className="lg:border-r lg:border-border lg:px-10 lg:first:pl-0">
                  <h2 className={heading}>
                    {column.title}
                    <span aria-hidden className="h-px w-6 bg-gold/70" />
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
              <p className="mt-5 max-w-sm text-[13.5px] leading-relaxed text-charcoal/70">{BRAND.description}</p>
              <p className="mt-6 inline-flex items-center gap-2 self-start bg-sand px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-terracotta">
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
          <span aria-hidden className="print-kinari [--print-opacity:0.28]" />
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
