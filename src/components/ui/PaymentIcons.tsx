import { cn } from "@/lib/utils";

const badge = "grid h-7 w-11 place-items-center rounded-md shadow-[0_2px_6px_-3px_rgba(46,36,34,0.4)]";

/** Accepted payment methods as small card badges (footer). Decorative marks; the label is for screen readers. */
export function PaymentIcons({ className }: { className?: string }) {
  return (
    <ul className={cn("flex items-center gap-2 normal-case tracking-normal", className)} aria-label="We accept Visa, Mastercard, RuPay and UPI">
      <li className={cn(badge, "bg-[#1434CB]")} aria-hidden>
        <span className="text-[11px] font-black italic tracking-[0.02em] text-white">VISA</span>
      </li>
      <li className={cn(badge, "bg-[#231f20]")} aria-hidden>
        <svg viewBox="0 0 32 20" className="h-4 w-7">
          <circle cx="12" cy="10" r="7" fill="#EB001B" />
          <circle cx="20" cy="10" r="7" fill="#F79E1B" />
          <path d="M16 4.3a7 7 0 0 1 0 11.4 7 7 0 0 1 0-11.4Z" fill="#FF5F00" />
        </svg>
      </li>
      <li className={cn(badge, "border border-border bg-white")} aria-hidden>
        <span className="flex items-center text-[9.5px] font-black italic leading-none tracking-[-0.02em] text-[#1d3a8a]">
          RuPay
          <svg viewBox="0 0 8 10" className="ml-px h-2 w-1.5">
            <path d="M0 0l4 5-4 5z" fill="#f47920" />
            <path d="M3 0l4 5-4 5z" fill="#2e8a3c" />
          </svg>
        </span>
      </li>
      <li className={cn(badge, "border border-border bg-white")} aria-hidden>
        <span className="flex items-center text-[10px] font-black italic leading-none text-[#3f3f3f]">
          UPI
          <svg viewBox="0 0 8 10" className="ml-0.5 h-2 w-1.5">
            <path d="M0 0l4 5-4 5z" fill="#f47920" />
            <path d="M3 0l4 5-4 5z" fill="#097939" />
          </svg>
        </span>
      </li>
    </ul>
  );
}
