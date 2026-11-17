"use client";

import { useEffect } from "react";

/** Thin red "thread" that fills as the page scrolls, with a needle at its tip. */
export function ThreadProgress() {
  useEffect(() => {
    const line = document.getElementById("thread-progress");
    if (!line) return;
    let ticking = false;
    const update = () => {
      ticking = false;
      const max = document.documentElement.scrollHeight - innerHeight;
      const p = max > 0 ? Math.min(Math.max(scrollY / max, 0), 1) : 0;
      line.style.transform = `scaleX(${p})`;
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div aria-hidden className="fixed top-0 inset-x-0 h-[2px] z-[90] pointer-events-none">
      <div
        id="thread-progress"
        className="h-full origin-left bg-terracotta/70"
        style={{ transform: "scaleX(0)" }}
      />
    </div>
  );
}
