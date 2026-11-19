/**
 * Points the shopper at a field that needs fixing: scrolls it to the middle of the screen,
 * focuses it, and replays a short shake. Pair it with aria-invalid="true" on the field, which
 * globals.css paints red (see "FORM ERRORS"). Works for inputs, selects, textareas and any
 * focusable group (e.g. a size picker with tabIndex={-1}).
 */
export function revealFieldError(target: HTMLElement | null | undefined): void {
  if (!target) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  // Focus after the scroll starts so mobile keyboards don't fight the smooth scroll.
  window.setTimeout(() => target.focus({ preventScroll: true }), reduce ? 0 : 280);
  const shake = (target.closest("[data-field]") as HTMLElement | null) ?? target;
  shake.classList.remove("field-shake");
  // Force a reflow so the animation restarts on every failed attempt.
  void shake.offsetWidth;
  shake.classList.add("field-shake");
  window.setTimeout(() => shake.classList.remove("field-shake"), 650);
}

/** The first invalid field inside a form (aria-invalid="true" or the browser's :invalid). */
export function firstInvalidField(root: ParentNode | null | undefined): HTMLElement | null {
  if (!root) return null;
  return (
    root.querySelector<HTMLElement>('[aria-invalid="true"]') ??
    root.querySelector<HTMLElement>("input:invalid, select:invalid, textarea:invalid")
  );
}
