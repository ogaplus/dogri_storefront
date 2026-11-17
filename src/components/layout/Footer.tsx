import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { BRAND } from "@/lib/constants";
import { isExternalHref } from "@/lib/dogri/links";
import { SocialIcon } from "@/components/ui/SocialIcon";
import { Logo } from "@/components/ui/Logo";

export interface FooterColumn {
  title: string;
  links: { label: string; href: string | null }[];
}

const linkClass =
  "text-[13px] text-charcoal/75 underline decoration-transparent underline-offset-[5px] transition-colors hover:text-terracotta hover:decoration-terracotta/50";

function FooterLink({ label, href }: { label: string; href: string | null }) {
  if (!href) return <span className="text-[13px] text-charcoal/75">{label}</span>;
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

const heading = "label-caps mb-5 font-sans text-[11px] font-bold tracking-[0.22em] text-terracotta";

/**
 * Light beige footer: the brand and a line about it, one column per Storefront Studio footer
 * group, the contact block, then a deep-maroon strip with the copyright. Hairlines, no boxes.
 */
export function Footer({ columns }: { columns: FooterColumn[] }) {
  const tel = `tel:${BRAND.phone.replace(/\s+/g, "")}`;

  return (
    <footer id="contact" className="print-booti mt-auto bg-sand text-charcoal">
      <span aria-hidden className="print-kinari" />
      <div className="container-premium">
        <div
          className="grid grid-cols-2 gap-x-8 gap-y-12 py-14 md:py-20 lg:grid-cols-[minmax(0,1.5fr)_repeat(var(--footer-cols),minmax(0,1fr))_minmax(0,1.5fr)] lg:gap-x-14"
          style={{ "--footer-cols": Math.max(columns.length, 1) } as React.CSSProperties}
        >
          <div className="col-span-2 lg:col-span-1">
            <Link href="/" aria-label={`${BRAND.name} home`} className="inline-block">
              <Logo className="h-16" />
            </Link>
            <p className="mt-5 max-w-xs text-[13px] leading-relaxed text-charcoal/75">{BRAND.description}</p>
            {BRAND.socials.length > 0 && (
              <div className="mt-6 flex gap-2.5">
                {BRAND.socials.map((social) => (
                  <a
                    key={social.href}
                    href={social.href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={social.label}
                    className="grid h-9 w-9 place-items-center border border-charcoal/25 transition-colors hover:border-terracotta hover:text-terracotta"
                  >
                    <SocialIcon name={social.label} />
                  </a>
                ))}
              </div>
            )}
          </div>

          {columns.map((column) => (
            <div key={column.title}>
              <h2 className={heading}>{column.title}</h2>
              <ul className="space-y-3">
                {column.links.map((link, i) => (
                  <li key={`${link.label}-${i}`}>
                    <FooterLink {...link} />
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="col-span-2 lg:col-span-1">
            <h2 className={heading}>Visit us</h2>
            <address className="space-y-4 text-[13px] not-italic leading-relaxed text-charcoal/75">
              <p className="flex gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" strokeWidth={1.3} aria-hidden />
                <span>{BRAND.address}</span>
              </p>
              <p className="flex gap-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" strokeWidth={1.3} aria-hidden />
                <a href={tel} className="transition-colors hover:text-terracotta">
                  {BRAND.phone}
                </a>
              </p>
              <p className="flex gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" strokeWidth={1.3} aria-hidden />
                <a href={`mailto:${BRAND.email}`} className="break-all transition-colors hover:text-terracotta">
                  {BRAND.email}
                </a>
              </p>
            </address>
          </div>
        </div>
      </div>

      <div className="bg-wine text-ivory/80">
        <div className="container-premium flex flex-col gap-1.5 py-5 text-[10.5px] uppercase tracking-[0.16em] md:flex-row md:items-center md:justify-between">
          <p>
            © {new Date().getFullYear()} {BRAND.name}, Jaipur. All rights reserved.
          </p>
          <p className="text-ivory/60">Handcrafted in Jaipur</p>
        </div>
      </div>
    </footer>
  );
}
