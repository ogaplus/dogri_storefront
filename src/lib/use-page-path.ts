import { usePathname } from "next/navigation";
import { pagePath } from "@/lib/page-path";

export function usePagePath(): string {
  return pagePath(usePathname());
}
