export function pagePath(pathname: string): string {
  return pathname === "/index" ? "/" : pathname;
}
