"use client";

import { usePathname } from "next/navigation";

/** Renders its children everywhere except under the given paths (e.g. the distraction-free checkout). */
export function HideOnPaths({ paths, children }: { paths: string[]; children: React.ReactNode }) {
  const pathname = usePathname();
  if (paths.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  return <>{children}</>;
}
