import type { MdDialog } from "@material/web/dialog/dialog.js";
import {
  MOTION_DURATION_SHORT3,
  MOTION_DURATION_SHORT4,
  MOTION_EASING_STANDARD,
  prefersReducedMotion,
} from "./motion";

type DialogAnimation = ReturnType<MdDialog["getOpenAnimation"]>;

function motion(
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
): Parameters<Element["animate"]> {
  return [keyframes, options];
}

export function getDialogOpenAnimation(): DialogAnimation {
  if (prefersReducedMotion()) return {};

  return {
    dialog: [
      motion(
        [
          { opacity: 0, transform: "translateY(12px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        { duration: MOTION_DURATION_SHORT4, easing: MOTION_EASING_STANDARD },
      ),
    ],
    scrim: [
      motion([{ opacity: 0 }, { opacity: 0.32 }], {
        duration: 200,
        easing: "linear",
      }),
    ],
  };
}

export function getDialogCloseAnimation(): DialogAnimation {
  if (prefersReducedMotion()) return {};

  return {
    dialog: [
      motion(
        [
          { opacity: 1, transform: "translateY(0)" },
          { opacity: 0, transform: "translateY(12px)" },
        ],
        { duration: MOTION_DURATION_SHORT3, easing: MOTION_EASING_STANDARD },
      ),
    ],
    scrim: [
      motion([{ opacity: 0.32 }, { opacity: 0 }], {
        duration: 150,
        easing: "linear",
      }),
    ],
  };
}
