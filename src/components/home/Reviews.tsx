"use client";

import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { Reveal } from "@/components/motion/Motion";
import { SectionTitle } from "@/components/ui/SectionTitle";
import type { CustomerReview } from "@/lib/reviews";
import { cn } from "@/lib/utils";

/** "From the people": one quote at a time, gently cross-fading (never moves with reduced motion). */
export function Reviews({ reviews, sample }: { reviews: CustomerReview[]; sample: boolean }) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = reviews.length;

  useEffect(() => {
    if (reduce || paused || count < 2) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % count), 6500);
    return () => clearInterval(id);
  }, [reduce, paused, count]);

  if (count === 0) return null;
  const review = reviews[index % count];

  return (
    <section
      data-tone="sand"
      className="bg-sand/60 py-14 md:py-20"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className="container-premium">
        <SectionTitle center title="From the people" />
        {sample && (
          <p className="label-caps mt-3 text-center text-[10px] text-terracotta">Sample text, shown only while developing</p>
        )}
        <Reveal className="mx-auto mt-8 max-w-2xl text-center md:mt-10">
          <div className="min-h-[220px] md:min-h-[190px]" aria-live="polite">
            <AnimatePresence mode="wait">
              <motion.figure
                key={index}
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, y: -10 }}
                transition={{ duration: 0.45 }}
              >
                <div className="flex justify-center gap-1" role="img" aria-label={`${review.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className={cn("h-3.5 w-3.5", i < review.rating ? "fill-gold text-gold" : "text-charcoal/20")} />
                  ))}
                </div>
                <blockquote className="mt-5 font-serif text-[17px] italic leading-[1.8] md:text-[20px]">“{review.text}”</blockquote>
                <figcaption className="label-caps mt-5 text-[11px] text-charcoal">
                  {review.name}
                  <span className="text-muted">, {review.city}</span>
                </figcaption>
              </motion.figure>
            </AnimatePresence>
          </div>
          {count > 1 && (
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                aria-label="Previous review"
                onClick={() => setIndex((i) => (i - 1 + count) % count)}
                className="grid h-9 w-9 place-items-center border border-border bg-ivory text-charcoal transition-colors hover:border-terracotta hover:bg-terracotta hover:text-ivory"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.4} />
              </button>
              <div className="flex">
                {reviews.map((_, i) => (
                  <button key={i} type="button" aria-label={`Show review ${i + 1}`} aria-current={i === index} onClick={() => setIndex(i)} className="grid h-6 w-6 place-items-center">
                    <span className={cn("block h-[2px] transition-all", i === index ? "w-6 bg-terracotta" : "w-3 bg-charcoal/25")} />
                  </button>
                ))}
              </div>
              <button
                type="button"
                aria-label="Next review"
                onClick={() => setIndex((i) => (i + 1) % count)}
                className="grid h-9 w-9 place-items-center border border-border bg-ivory text-charcoal transition-colors hover:border-terracotta hover:bg-terracotta hover:text-ivory"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.4} />
              </button>
            </div>
          )}
        </Reveal>
      </div>
    </section>
  );
}
