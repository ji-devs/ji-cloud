// A fade of an element's opacity that runs once (components/src/animation/fade.rs and the part of dominator 0.5.31's
// MutableAnimation it uses).
//
// Owns: createFade. The animation belongs to the Fade, not to the element: it starts when the first component shows it,
// runs on when that one goes, and a later one continues it. The time runs from the first animation frame.
// Consumers: systems/traces/bubble. Cases: fade.test.tsx.
import type { JSX } from "@solidjs/web";
import { rustNumberDisplay } from "../../contract/index";
import { createMutable } from "../../lib/mutable";
import { routedEffect, routedMemo, routedOnCleanup } from "../../lib/routed";

export interface FadeOptions {
  readonly kind: "in" | "out";
  /** ms */
  readonly duration: number;
  /** display: none once it has finished. */
  readonly hideOnFinished: boolean;
  /** ms before the start. */
  readonly delay?: number | undefined;
  /** At the end, and again for every component that shows a finished fade. */
  readonly onFinished?: (() => void) | undefined;
}

export interface Fade {
  /** Fade::render: starts the fade for the calling component. Called in a component body; gives the reactive style. */
  render(): () => JSX.CSSProperties;
}

const cubic = (p: number): number => p * p * p;

/** easing::in_out(p, easing::cubic). */
function easeInOutCubic(p: number): number {
  return p <= 0.5 ? cubic(p * 2) / 2 : 1 - cubic((1 - p) * 2) / 2;
}

export function createFade(options: FadeOptions): Fade {
  const progress = createMutable(0);
  let isStarted = false;

  const start = (): void => {
    if (isStarted) return;
    isStarted = true;
    let startTime: number | undefined;
    const step = (time: number): void => {
      startTime ??= time;
      const next = Math.min((time - startTime) / options.duration, 1);
      progress.setNeq(next);
      if (next < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  return {
    render: () => {
      if (options.delay === undefined) start();
      else {
        const timer = setTimeout(start, options.delay);
        routedOnCleanup(() => clearTimeout(timer));
      }
      const isFinished = routedMemo(() => progress.signal() === 1);
      routedEffect(
        () => isFinished(),
        (value) => {
          if (value) options.onFinished?.();
        },
      );
      return () => {
        const eased = easeInOutCubic(progress.signal());
        return {
          opacity: rustNumberDisplay(options.kind === "out" ? 1 - eased : eased),
          display: options.hideOnFinished && progress.signal() === 1 ? "none" : undefined,
        };
      };
    },
  };
}
