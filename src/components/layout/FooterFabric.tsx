"use client";

import { useEffect, useRef } from "react";

const SRC = "/brand/footer-fabric.mp4";

export function FooterFabric() {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          if (!video.getAttribute("src")) video.src = SRC;
          void video.play().catch(() => {});
        } else {
          video.pause();
        }
      },
      { rootMargin: "200px" }
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      muted
      loop
      playsInline
      preload="none"
      poster="/brand/footer-fabric.jpg"
      aria-hidden
      tabIndex={-1}
      className="pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover"
    />
  );
}
