/**
 * "Fly to bag": the product photo pops up a little, then a copy of it glides along a smooth curve
 * to the bag button in the header, turning into a round thumbnail as it shrinks into it. On
 * landing the bag bounces, a ring pulses out of it and a small "+1" floats up.
 *
 * Web Animations API on fixed-position clones, so nothing on the page moves. With "reduce motion"
 * only a gentle bag bounce plays. Identical file in both website templates.
 * Corners follow the theme: set --fly-radius on :root (default 14px).
 */
const DURATION = 700;
const STEPS = 14;

function bagTarget(): HTMLElement | null {
  const all = Array.from(document.querySelectorAll<HTMLElement>("[data-bag-target]"));
  return all.find((el) => el.getClientRects().length > 0 && el.offsetParent !== null) ?? null;
}

function cssVar(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

/** A fixed-position decoration that removes itself when its animation ends. */
function flash(
  style: Partial<CSSStyleDeclaration>,
  frames: Keyframe[],
  options: KeyframeAnimationOptions,
  text = ""
) {
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  el.textContent = text;
  Object.assign(el.style, { position: "fixed", pointerEvents: "none", zIndex: "201" }, style);
  document.body.appendChild(el);
  const animation = el.animate(frames, { fill: "forwards", ...options });
  animation.onfinish = () => el.remove();
  animation.oncancel = () => el.remove();
}

function land(bag: HTMLElement, celebrate: boolean) {
  bag.animate(
    [
      { transform: "scale(1)" },
      { transform: "scale(1.25) rotate(-8deg)" },
      { transform: "scale(0.92) rotate(4deg)" },
      { transform: "scale(1)" },
    ],
    { duration: 520, easing: "cubic-bezier(.3,1.6,.5,1)" }
  );
  if (!celebrate) return;

  const r = bag.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const accent = cssVar("--terracotta", "#ac2d2c");
  const size = Math.max(r.width, r.height) + 6;

  // A ring that pulses out of the bag.
  flash(
    {
      left: `${cx - size / 2}px`,
      top: `${cy - size / 2}px`,
      width: `${size}px`,
      height: `${size}px`,
      borderRadius: "999px",
      border: `2px solid ${accent}`,
    },
    [
      { transform: "scale(0.6)", opacity: 0.9 },
      { transform: "scale(1.9)", opacity: 0 },
    ],
    { duration: 620, easing: "cubic-bezier(.2,.7,.3,1)" }
  );

  // "+1" floating down-out of the bag (the bag sits at the top of the screen).
  flash(
    {
      left: `${cx - 13}px`,
      top: `${r.bottom - 6}px`,
      width: "26px",
      height: "18px",
      borderRadius: "999px",
      background: accent,
      color: "#fff",
      font: "700 11px/18px system-ui, sans-serif",
      textAlign: "center",
    },
    [
      { transform: "translateY(0) scale(0.5)", opacity: 0 },
      { transform: "translateY(6px) scale(1.05)", opacity: 1, offset: 0.25 },
      { transform: "translateY(10px) scale(1)", opacity: 1, offset: 0.7 },
      { transform: "translateY(18px) scale(0.9)", opacity: 0 },
    ],
    { duration: 900, easing: "ease-out" },
    "+1"
  );
}

/** Resolves when the photo has landed (or straight away when it can't fly). */
export function flyToBag(source: HTMLElement | null, imageUrl: string | null | undefined): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const bag = bagTarget();
  if (!bag) return Promise.resolve();
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !source || !imageUrl) {
    land(bag, false);
    return Promise.resolve();
  }

  // Prefer the photo the browser already shows (no reload, no blank flash).
  const shown = source.querySelector("img");
  const src = (shown && (shown.currentSrc || shown.src)) || imageUrl;
  const from = source.getBoundingClientRect();
  const to = bag.getBoundingClientRect();
  const radius = cssVar("--fly-radius", "14px");

  // Start as a card-shaped photo no wider than 170px, centred on the source.
  const w = Math.min(from.width, 170);
  const h = w * 1.3;
  const startX = from.left + from.width / 2 - w / 2;
  const startY = from.top + from.height / 2 - h / 2;
  const dx = to.left + to.width / 2 - (startX + w / 2);
  const dy = to.top + to.height / 2 - (startY + h / 2);

  // Quadratic curve from the photo to the bag, bowing up above the straight line.
  const lift = Math.min(180, Math.abs(dy) * 0.4 + 70);
  const ctrlX = dx * 0.25;
  const ctrlY = Math.min(dy, 0) - lift;
  const endScale = Math.max(14 / w, 0.06);
  const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

  const frames: Keyframe[] = [
    { transform: "translate(0,0) scale(1) rotate(0deg)", borderRadius: radius, opacity: 1, offset: 0 },
    // Pop: the photo lifts towards the shopper before it flies.
    { transform: "translate(0,-14px) scale(1.07) rotate(-2deg)", borderRadius: radius, opacity: 1, offset: 0.14 },
  ];
  for (let i = 1; i <= STEPS; i++) {
    const t = ease(i / STEPS);
    const x = 2 * (1 - t) * t * ctrlX + t * t * dx;
    const y = -14 * (1 - t) + 2 * (1 - t) * t * ctrlY + t * t * dy;
    const scale = 1.07 + (endScale - 1.07) * t;
    frames.push({
      transform: `translate(${x}px, ${y}px) scale(${scale}) rotate(${-2 + 14 * t}deg)`,
      // The card rounds into a circle on its way in.
      borderRadius: t > 0.45 ? "999px" : radius,
      opacity: i === STEPS ? 0.6 : 1,
      offset: 0.14 + 0.86 * (i / STEPS),
    });
  }

  const ghost = document.createElement("div");
  ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, {
    position: "fixed",
    left: `${startX}px`,
    top: `${startY}px`,
    width: `${w}px`,
    height: `${h}px`,
    zIndex: "200",
    pointerEvents: "none",
    backgroundImage: `url("${src.replace(/"/g, "%22")}")`,
    backgroundSize: "cover",
    backgroundPosition: "center top",
    boxShadow: "0 22px 44px -14px rgba(29,23,20,0.5), 0 0 0 3px rgba(255,255,255,0.9)",
    willChange: "transform, opacity",
  });
  document.body.appendChild(ghost);

  const animation = ghost.animate(frames, { duration: DURATION, easing: "linear", fill: "forwards" });

  return new Promise((resolve) => {
    const done = () => {
      ghost.remove();
      land(bag, true);
      // Let the bounce, ring and "+1" play before the caller opens the bag drawer over them.
      window.setTimeout(resolve, 380);
    };
    animation.onfinish = done;
    animation.oncancel = done;
  });
}
