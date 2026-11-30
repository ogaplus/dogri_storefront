import { cn } from "@/lib/utils";

/** Small spinning ring for buttons and inline waits. */
export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "dogri-loader-ring inline-block h-4 w-4 rounded-full border-2 border-current border-r-transparent",
        className
      )}
    />
  );
}

/** Branded loader: the Dogri mark breathing inside a turning maroon ring, with a quiet label. */
export function Loader({ label = "Loading", className }: { label?: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={cn("flex flex-col items-center justify-center gap-4", className)}>
      <span className="relative grid h-16 w-16 place-items-center">
        <span aria-hidden className="absolute inset-0 rounded-full border-[1.5px] border-[#e8dccd]" />
        <span
          aria-hidden
          className="dogri-loader-ring absolute inset-0 rounded-full border-[1.5px] border-transparent border-t-[#8f2f33] border-r-[#8f2f33]/40"
        />
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny static mark, no optimisation needed */}
        <img src="/brand/dogri-logo-maroon.png" alt="" aria-hidden className="dogri-loader-logo h-auto w-9" />
      </span>
      <span className="text-[11px] font-medium uppercase tracking-[0.28em] text-charcoal">
        {label}
        <span className="dogri-loader-dot">.</span>
        <span className="dogri-loader-dot [animation-delay:0.15s]">.</span>
        <span className="dogri-loader-dot [animation-delay:0.3s]">.</span>
      </span>
    </div>
  );
}

/** Full-area loader for pages. */
export function PageLoader({ label }: { label?: string }) {
  return <Loader label={label} className="container-premium min-h-[45vh] py-16" />;
}
