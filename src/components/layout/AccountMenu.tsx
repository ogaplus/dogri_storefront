"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell, LogIn, LogOut, MapPin, MessageSquareWarning, Package, User, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAccountStore } from "@/store/account-store";
import { useNotificationStore } from "@/store/notification-store";

const LINKS = [
  { href: "/account", label: "My Account", icon: UserRound },
  { href: "/account?tab=orders", label: "My Orders", icon: Package },
  { href: "/account?tab=concerns", label: "Returns & concerns", icon: MessageSquareWarning },
  { href: "/account/notifications", label: "Notifications", icon: Bell },
  { href: "/account?tab=addresses", label: "Addresses", icon: MapPin },
];

/**
 * Header account icon: opens a small menu instead of jumping to the page. Signed in: name, the
 * account pages and Sign out. Signed out: Sign in. Closes on an outside click, Escape or a pick.
 */
export function AccountMenu({ className, iconProps }: { className: string; iconProps: Record<string, unknown> }) {
  const status = useAccountStore((s) => s.status);
  const customer = useAccountStore((s) => s.customer);
  const signOut = useAccountStore((s) => s.signOut);
  const unread = useNotificationStore((s) => s.unread);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const signedIn = status === "signed-in";
  const firstName = customer?.name?.split(" ")[0];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={className}
      >
        <User {...iconProps} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-xl border border-charcoal/10 bg-white text-charcoal shadow-[0_12px_32px_rgba(28,24,20,0.14)]"
        >
          {signedIn ? (
            <>
              <div className="bg-[#ab3335] px-4 py-3 text-white">
                <p className="text-[14px] font-semibold">Hello{firstName ? `, ${firstName}` : ""}</p>
                {customer?.email && <p className="truncate text-[12px] text-white/80">{customer.email}</p>}
              </div>
              <ul className="py-1.5">
                {LINKS.map(({ href, label, icon: Icon }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      role="menuitem"
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-[13.5px] transition-colors hover:bg-[#faf6f2] hover:text-terracotta"
                    >
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden />
                      {label}
                      {href === "/account/notifications" && unread > 0 && (
                        <span className="ml-auto rounded-full bg-[#ab3335] px-1.5 py-px text-[10.5px] font-bold text-white">
                          {unread > 9 ? "9+" : unread}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="border-t border-charcoal/10 p-1.5">
                <button
                  type="button"
                  role="menuitem"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    await signOut();
                    setBusy(false);
                    setOpen(false);
                    router.push("/");
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-left text-[13.5px] font-medium text-terracotta transition-colors hover:bg-terracotta/[0.06] disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden />
                  {busy ? "Signing out…" : "Sign out"}
                </button>
              </div>
            </>
          ) : (
            <div className="p-4">
              <p className="mb-1 text-[14px] font-semibold">Welcome to DOGRI</p>
              <p className="mb-3 text-[12.5px] text-muted">Sign in to track orders, returns and saved addresses.</p>
              <Link
                href="/account"
                role="menuitem"
                onClick={() => setOpen(false)}
                className={cn(
                  "flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#ab3335] text-[13.5px] font-semibold text-white hover:bg-[#962a2c]"
                )}
              >
                <LogIn className="h-4 w-4" aria-hidden /> Sign in
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
