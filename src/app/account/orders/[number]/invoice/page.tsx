"use client";

import Link from "next/link";
import { use } from "react";
import { InvoiceViewer } from "@/components/account/InvoiceViewer";
import { SignInForm } from "@/components/account/SignInForm";
import { PageLoader } from "@/components/ui/Loader";
import { useAccountStore } from "@/store/account-store";

/**
 * The customer's invoice from DOGRI (seller details from Store → Settings → Invoice), with a real
 * PDF download. The order page opens the same viewer in a preview window.
 */
export default function InvoicePage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = use(params);
  const status = useAccountStore((s) => s.status);

  if (status === "loading") return <PageLoader />;
  if (status === "guest") {
    return (
      <div className="container-premium flex justify-center py-12">
        <SignInForm title="Sign in to download your invoice" />
      </div>
    );
  }

  return (
    <div className="container-premium max-w-4xl py-8 md:py-12">
      <nav aria-label="Breadcrumb" className="mb-6 text-[12.5px]">
        <Link href="/account" className="hover:text-terracotta hover:underline">My Account</Link>
        <span className="mx-1.5 text-muted">›</span>
        <Link href={`/account/orders/${encodeURIComponent(number)}`} className="hover:text-terracotta hover:underline">
          {number}
        </Link>
        <span className="mx-1.5 text-muted">›</span>
        <span className="text-terracotta">Invoice</span>
      </nav>
      <InvoiceViewer orderNumber={number} />
    </div>
  );
}
