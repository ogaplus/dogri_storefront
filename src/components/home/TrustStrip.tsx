import { MapPin, Ruler, ShieldCheck, Truck } from "lucide-react";

const ITEMS = [
  { icon: Ruler, title: "Sizes S to 2XL", note: "Every style, size-wise prices" },
  { icon: Truck, title: "Ships across India", note: "Charges by state at checkout" },
  { icon: ShieldCheck, title: "Secure checkout", note: "Sign in with a one-time code" },
  { icon: MapPin, title: "Made in Jaipur", note: "From Bais Godam, with love" },
];

export function TrustStrip() {
  return (
    <section data-tone="ivory" className="border-y border-border bg-ivory">
      <ul className="container-premium grid grid-cols-2 gap-x-4 gap-y-8 py-10 lg:grid-cols-4">
        {ITEMS.map(({ icon: Icon, title, note }) => (
          <li key={title} className="flex flex-col items-center gap-2 text-center">
            <Icon className="h-6 w-6 text-terracotta" strokeWidth={1.2} aria-hidden />
            <span className="label-caps text-[11px] text-charcoal md:text-[12px]">{title}</span>
            <span className="text-[12px] text-muted">{note}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
