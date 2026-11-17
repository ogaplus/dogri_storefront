/**
 * Shared SVG defs: the ink texture and the hand-block "booti" print used by section titles.
 * Colours come from the theme tokens (dusty maroon petals, antique gold centre).
 */
export function DesignDefs() {
  return (
    <svg width="0" height="0" aria-hidden className="absolute">
      <filter id="ink">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" />
        <feDisplacementMap in="SourceGraphic" scale="3" />
      </filter>
      <symbol id="booti" viewBox="0 0 100 100">
        <g style={{ fill: "var(--terracotta)" }}>
          <circle cx="50" cy="22" r="11" />
          <circle cx="76" cy="38" r="11" />
          <circle cx="68" cy="68" r="11" />
          <circle cx="32" cy="68" r="11" />
          <circle cx="24" cy="38" r="11" />
        </g>
        <circle cx="50" cy="48" r="9" style={{ fill: "var(--gold)" }} />
      </symbol>
    </svg>
  );
}
