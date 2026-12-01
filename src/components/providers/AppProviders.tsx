"use client";

import { BottomNav } from "@/components/layout/BottomNav";
import { CartDrawer } from "@/components/layout/CartDrawer";
import { SearchOverlay } from "@/components/layout/SearchOverlay";
import { AccountSync } from "@/components/account/AccountSync";
import { ThreadProgress } from "@/components/motion/SmoothScroll";
import { ChatWidget } from "@/components/chat/ChatWidget";
import { CurrencySync } from "@/components/providers/CurrencySync";
import { InternationalSync } from "@/components/providers/InternationalSync";
import { FocusRefresh } from "@/components/providers/FocusRefresh";
import { FormErrorFx } from "@/components/providers/FormErrorFx";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <BottomNav />
      <CartDrawer />
      <SearchOverlay />
      <AccountSync />
      <ThreadProgress />
      <ChatWidget />
      <CurrencySync />
      <InternationalSync />
      <FormErrorFx />
      <FocusRefresh />
    </>
  );
}
