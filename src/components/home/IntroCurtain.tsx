"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { useHydrated } from "@/lib/use-hydrated";

declare global {
  interface Window {
    /** Set by the pre-paint script below when this page load skips the curtain. */
    __dogriIntroSkip?: boolean;
  }
}

const FLAG = "dogri-intro";
/** The curtain's whole life (see the timeline in globals.css); after this it is taken out of the page. */
const LIFETIME_MS = 1800;

/**
 * Runs while the browser parses the HTML, before the first paint, right ahead of the overlay.
 * First visit in this browser session: remember it and let the curtain play. Any later visit,
 * "reduce motion", or storage that is blocked: mark the page so CSS never shows the curtain and the
 * hero entrance starts at once.
 */
const BOOT = `(function(){var d=document.documentElement;try{if(window.matchMedia("(prefers-reduced-motion: reduce)").matches||sessionStorage.getItem("${FLAG}")){d.dataset.introSeen="1";window.__dogriIntroSkip=true}else{sessionStorage.setItem("${FLAG}","1")}}catch(e){d.dataset.introSeen="1";window.__dogriIntroSkip=true}})()`;

/**
 * Opening curtain for the homepage: deep wine with a faint booti print, the white logo inked in
 * left to right, a gold hairline and "Jaipur", then it lifts away to show the hero (about 1.65s).
 *
 * Everything runs in CSS from the server-rendered HTML (see "OPENING ANIMATION" in globals.css);
 * React only adds the skip handling. The page underneath renders normally, so nothing shifts and the
 * hero photo (the LCP image) loads at full opacity behind it. Any click, tap, key press or scroll
 * skips it. It is aria-hidden, holds no focusable element, and stops catching the pointer as soon as
 * it starts to lift. A client-side navigation to the homepage never plays it.
 */
export function IntroCurtain() {
  const hydrated = useHydrated();
  // True for a full page load (this overlay came from the server), false when the visitor got here
  // through a client-side navigation. Decided once, on the first render.
  const [fromServer] = useState(!hydrated);
  const [gone, setGone] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // No curtain on a client-side navigation, and the hero entrance starts at once. On a skipped load
  // the script already did this; setting it again also survives React's dev-mode remount, which
  // resets <html> attributes.
  useLayoutEffect(() => {
    if (!fromServer || window.__dogriIntroSkip) document.documentElement.dataset.introSeen = "1";
  }, [fromServer]);

  useEffect(() => {
    const root = document.documentElement;
    if (!fromServer || gone || root.dataset.introSeen) return;

    const timers: number[] = [];
    const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    const stop = () => {
      for (const type of events) window.removeEventListener(type, skip);
      timers.forEach((id) => window.clearTimeout(id));
    };
    function skip() {
      // A tap fires several events (pointerdown, touchstart): only the first one counts.
      if (root.dataset.introSkip) return;
      const el = ref.current;
      // The curtain has already lifted: nothing to skip, and the hero entrance must not restart.
      if (!el || getComputedStyle(el).visibility === "hidden") return stop();
      root.dataset.introSkip = "1";
      // The hero entrance restarts from its beginning, now without the curtain delay.
      try {
        for (const animation of document.getAnimations()) {
          if (animation instanceof CSSAnimation && animation.animationName.startsWith("intro-")) {
            animation.currentTime = 0;
          }
        }
      } catch {
        /* the entrance just continues from where it is */
      }
      timers.push(window.setTimeout(() => setGone(true), 500)); // after the 0.45s skip fade
    }

    for (const type of events) window.addEventListener(type, skip, { passive: true });
    timers.push(window.setTimeout(() => setGone(true), LIFETIME_MS));
    return stop;
  }, [fromServer, gone]);

  if (!fromServer || gone) return null;

  return (
    <>
      <script
        // React warns about <script> in client renders; the server still emits a real one, which
        // is the one that runs (see "Preventing flash before hydration" in the Next.js docs).
        type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: BOOT }}
      />
      <div
        ref={ref}
        aria-hidden="true"
        className="intro-curtain print-booti"
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget && e.animationName === "curtain-lift") setGone(true);
        }}
      >
        <div className="intro-curtain__inner">
          <div className="intro-ink">
            <Logo tone="light" priority className="h-[84px] md:h-[124px]" />
          </div>
          <span className="intro-rule" />
          <p className="intro-city label-caps">Jaipur</p>
        </div>
      </div>
    </>
  );
}
