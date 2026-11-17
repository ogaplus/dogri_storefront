/** Colour dot beside a colour link of the "Shop by" menu (desktop panel and mobile drawer). */
export function Swatch({ colour }: { colour: string }) {
  return (
    <span
      aria-hidden
      className="mr-2 inline-block h-2.5 w-2.5 align-[-1px] ring-1 ring-black/15"
      style={{ backgroundColor: colour }}
    />
  );
}
