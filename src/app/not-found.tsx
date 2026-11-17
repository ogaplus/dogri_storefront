import { LinkButton } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="container-premium flex flex-col items-center py-24 text-center md:py-32">
      <p className="display-title text-[clamp(72px,12vw,140px)] leading-none text-rose">404</p>
      <span aria-hidden className="mt-6 flex items-center gap-3">
        <span className="h-px w-10 bg-terracotta/40" />
        <svg viewBox="0 0 100 100" className="h-5 w-5">
          <use href="#booti" />
        </svg>
        <span className="h-px w-10 bg-terracotta/40" />
      </span>
      <h1 className="display-title mt-6 text-[clamp(24px,3vw,34px)]">Page not found</h1>
      <p className="mt-3 max-w-sm text-[13.5px] leading-relaxed text-muted">
        The page you&apos;re looking for doesn&apos;t exist or has moved.
      </p>
      <LinkButton href="/" variant="primary" className="mt-9">
        Return home
      </LinkButton>
    </div>
  );
}
