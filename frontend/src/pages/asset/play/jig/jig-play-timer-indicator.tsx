// The countdown at the right edge, which shakes when the caller says so
// (elements/src/entry/asset/play/jig/timer-indicator.ts). Consumers: time-indicator. Cases: indicators.test.tsx.
import type { JSX } from "@solidjs/web";
import { createMutable } from "../../../../lib/mutable";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import base from "./indicator-base.module.css";
import styles from "./jig-play-timer-indicator.module.css";

/** ms; also the animation's duration in the CSS. */
export const ANIMATION_DURATION = 500;

export interface JigPlayTimerIndicatorHandle {
  buzz(): void;
}

export interface JigPlayTimerIndicatorProps {
  /** "1:05" */
  value?: string | undefined;
  handle?: ((api: JigPlayTimerIndicatorHandle) => void) | undefined;
  host?: HostProps | undefined;
}

export function JigPlayTimerIndicator(props: JigPlayTimerIndicatorProps): JSX.Element {
  const root = hostAttrs("JigPlayTimerIndicator", `${base["host"]} ${styles["host"]}`, () => props.host);
  const buzzing = createMutable(false);
  props.handle?.({
    buzz: () => {
      buzzing.set(true);
      setTimeout(() => buzzing.set(false), ANIMATION_DURATION);
    },
  });
  return (
    <span {...root} data-buzz={buzzing.signal() ? "" : undefined}>
      <ImgUi path="entry/jig/play/timer.svg" host={{ class: base["image"] }} />
      <span>{props.value ?? ""}</span>
    </span>
  );
}
