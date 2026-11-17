"use client";

import { CartDrawer } from "@/components/layout/CartDrawer";
import { SearchOverlay } from "@/components/layout/SearchOverlay";
import { AccountSync } from "@/components/account/AccountSync";
import { ThreadProgress } from "@/components/motion/SmoothScroll";
import { ChatWidget } from "@/components/chat/ChatWidget";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <CartDrawer />
      <SearchOverlay />
      <AccountSync />
      <ThreadProgress />
      <ChatWidget />
    </>
  );
}
