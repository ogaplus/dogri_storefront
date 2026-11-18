import { FadeIn } from "@/components/motion/Motion";

export function RichTextBlock({ heading, bodyHtml }: { heading: string; bodyHtml: string }) {
  if (!heading && !bodyHtml) return null;
  return (
    <section data-tone="ivory" className="bg-ivory py-12 md:py-16">
      <FadeIn className="container-premium max-w-3xl">
        {heading && (
          <h2 className="mb-6 text-center font-serif text-[18px] uppercase tracking-[0.14em] md:text-[22px]">{heading}</h2>
        )}
        {bodyHtml && (
          <div
            className="dogri-rich-text text-[14px] leading-[1.9] text-charcoal/85 md:text-[15px]"
            dangerouslySetInnerHTML={{ __html: bodyHtml }}
          />
        )}
      </FadeIn>
    </section>
  );
}
