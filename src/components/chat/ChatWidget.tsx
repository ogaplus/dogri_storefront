"use client";

import dynamic from "next/dynamic";
import { MessageCircle } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/store/chat-store";

/** The panel (and everything in it) loads the first time it is opened. */
const loadPanel = () => import("./ChatPanel").then((m) => m.ChatPanel);
const ChatPanel = dynamic(loadPanel, { ssr: false });

/**
 * Keeps the launcher clear of the fixed bars other pages show at the bottom of the screen:
 * the mobile "Add to bag" bar on product pages (below md) and the Filter | Sort bar on
 * collection pages (below lg).
 */
function launcherOffset(pathname: string): string {
  if (pathname.startsWith("/products/")) return "bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:bottom-6";
  if (pathname.startsWith("/collections/")) return "bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-6";
  return "bottom-[calc(1rem+env(safe-area-inset-bottom))] md:bottom-6";
}

/**
 * Phones only: true while the shopper scrolls down through a page, so the floating launcher steps
 * aside instead of sitting on top of what they are reading. Scrolling up, or reaching the top or
 * the bottom of the page, brings it back.
 */
function useTuckWhileScrolling(): boolean {
  const [tucked, setTucked] = useState(false);
  useEffect(() => {
    const phone = window.matchMedia("(max-width: 767px)");
    let lastY = window.scrollY;
    let ticking = false;
    const update = () => {
      ticking = false;
      const y = window.scrollY;
      const atEnd = y + window.innerHeight >= document.documentElement.scrollHeight - 80;
      if (!phone.matches || y < 160 || atEnd) setTucked(false);
      else if (y > lastY + 6) setTucked(true);
      else if (y < lastY - 6) setTucked(false);
      if (Math.abs(y - lastY) > 6) lastY = y;
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return tucked;
}

/**
 * Help chat: floating launcher (bottom right) and the chat panel. Mount once, e.g. in AppProviders.
 * Anything can open it with useChatStore.getState().openChat() or openChat("care").
 */
export function ChatWidget() {
  const open = useChatStore((s) => s.open);
  const openChat = useChatStore((s) => s.openChat);
  const pathname = usePathname();
  const launcherRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const tucked = useTuckWhileScrolling();
  const onProduct = pathname.startsWith("/products/");

  // The conversation is read from sessionStorage after the first render so server and client match.
  useEffect(() => {
    void useChatStore.persist.rehydrate();
  }, []);

  // Closing the panel hands focus back to the launcher.
  useEffect(() => {
    if (wasOpen.current && !open) launcherRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  return (
    <>
      {!open && (
        <button
          ref={launcherRef}
          type="button"
          aria-label="Open help chat"
          aria-haspopup="dialog"
          onClick={() => openChat()}
          onPointerEnter={() => void loadPanel()}
          onFocus={() => void loadPanel()}
          className={cn(
            "fixed right-4 z-[45] flex items-center justify-center gap-2.5 border border-gold/40 bg-terracotta text-ivory shadow-[0_12px_30px_-12px] shadow-wine/60 transition-[transform,opacity,background-color] duration-300 ease-out hover:bg-terracotta-dark sm:w-auto sm:px-4 md:right-6 md:h-12",
            // Product pages on phones: a smaller button, the page is busy enough.
            onProduct ? "h-10 w-10" : "h-12 w-12",
            tucked && "pointer-events-none translate-x-[calc(100%+1.5rem)] opacity-0",
            launcherOffset(pathname)
          )}
        >
          <MessageCircle className={cn(onProduct ? "h-4 w-4 md:h-5 md:w-5" : "h-5 w-5")} aria-hidden />
          <span className="label-caps hidden text-[11px] sm:inline" aria-hidden>
            Need help?
          </span>
        </button>
      )}
      {open && <ChatPanel />}
    </>
  );
}
