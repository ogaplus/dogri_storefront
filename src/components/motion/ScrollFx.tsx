"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useHydrated } from "@/lib/use-hydrated";

/**
 * Runs while the browser parses the HTML, before the first paint of the sections below it.
 * Unless the visitor asked for "reduce motion", it switches the scroll animations on (`sa-on`) and
 * the colour wash on (`sa-wash`). Without JavaScript neither class is ever set, so the page is
 * simply visible and static. The timer is a safety net: if the page's scripts never come up,
 * the classes come off again so no section stays hidden.
 */
const BOOT = `(function(){try{var d=document.documentElement;if(!window.matchMedia("(prefers-reduced-motion: reduce)").matches){d.classList.add("sa-on","sa-wash");setTimeout(function(){if(!d.dataset.saReady)d.classList.remove("sa-on","sa-wash")},8000)}}catch(e){}})()`;

/** The band of the screen (a thin strip a little above the middle) that decides the page tone. */
const TONE_BAND = "-42% 0px -56% 0px";

/** Watches every `data-tone` section and sets the layer's `data-wash` to the one in the band. */
function watchTones(layer: HTMLElement): () => void {
  if (typeof IntersectionObserver === "undefined") return () => {};
  let first = true;
  let frame = 0;
  const io = new IntersectionObserver(
    (entries) => {
      // Two sections can report together (one leaving, one arriving): the one covering more of the band wins.
      let best: IntersectionObserverEntry | null = null;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        if (!best || entry.intersectionRect.height >= best.intersectionRect.height) best = entry;
      }
      const tone = (best?.target as HTMLElement | undefined)?.dataset.tone;
      if (!tone || layer.dataset.wash === tone) return;
      if (first) {
        // The very first reading (e.g. a reload part-way down) sets the tone without a fade.
        first = false;
        layer.classList.add("sa-wash--still");
        layer.dataset.wash = tone;
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => layer.classList.remove("sa-wash--still"));
        });
        return;
      }
      layer.dataset.wash = tone;
    },
    { rootMargin: TONE_BAND, threshold: 0 }
  );
  document.querySelectorAll("[data-tone]").forEach((el) => io.observe(el));
  return () => {
    cancelAnimationFrame(frame);
    io.disconnect();
  };
}

/**
 * Homepage scroll-animation controller. Render it once, ahead of the sections.
 *
 *  - Turns the animations on (`sa-on` on <html>) and the colour wash on (`sa-wash`), unless the
 *    visitor prefers reduced motion (also followed live). Both come off again when the page unmounts.
 *  - Renders the fixed background layer behind the page: three tinted panes (sand, beige, blush)
 *    that cross-fade over the ivory page by opacity only, as the section in the middle of the
 *    screen changes. Sections that declare `data-tone` (and have no `data-keep-bg`) turn
 *    transparent while the wash is on, so the layer shows through them.
 *
 * Like the opening curtain, the switch is made by a small inline script on a full page load (so the
 * very first paint is right) and again after hydration (which covers client-side navigation).
 */
export function ScrollFx() {
  const hydrated = useHydrated();
  // True for a full page load (the server rendered this), false after a client-side navigation.
  const [fromServer] = useState(!hydrated);
  const layer = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stop = () => {};
    const apply = () => {
      stop();
      stop = () => {};
      if (query.matches) {
        root.classList.remove("sa-on", "sa-wash");
        return;
      }
      root.classList.add("sa-on", "sa-wash");
      if (layer.current) stop = watchTones(layer.current);
    };
    root.dataset.saReady = "1";
    apply();
    query.addEventListener("change", apply);
    return () => {
      query.removeEventListener("change", apply);
      stop();
      delete root.dataset.saReady;
      root.classList.remove("sa-on", "sa-wash");
    };
  }, []);

  return (
    <>
      {fromServer && (
        <script
          // Same approach as the opening curtain: the server emits a real script, which is the one
          // that runs; the client render never re-runs it (see "Preventing flash before hydration").
          type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: BOOT }}
        />
      )}
      <div ref={layer} aria-hidden="true" className="sa-wash__layer" data-wash="ivory">
        <i data-t="sand" />
        <i data-t="beige" />
        <i data-t="blush" />
      </div>
    </>
  );
}
