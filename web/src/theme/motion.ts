export const MOTION_EASING_STANDARD = "cubic-bezier(0.2, 0, 0, 1)";
export const MOTION_DURATION_SHORT3 = 150;
export const MOTION_DURATION_SHORT4 = 200;

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
