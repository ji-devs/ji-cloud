// The points at the right edge, which grow for a moment when they change
// (elements/src/entry/asset/play/jig/points-indicator.ts). Consumers: jig-player. Cases: indicators.test.tsx.
import type { JSX } from "@solidjs/web";
import { createMutable } from "../../../../lib/mutable";
import { routedEffect, routedMemo } from "../../../../lib/routed";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import base from "./indicator-base.module.css";
import styles from "./jig-play-points-indicator.module.css";

/** ms of one step; also the animation's duration in the CSS. */
export const ANIMATION_DURATION = 100;
/** Steps, back and forth; also the animation's count in the CSS. */
export const ANIMATION_COUNT = 4;

export interface JigPlayPointsIndicatorProps {
  value?: number | undefined;
  /** Default false: mostly outside the page until the pointer is on it. */
  hidden?: boolean | undefined;
  host?: HostProps | undefined;
}

export function JigPlayPointsIndicator(props: JigPlayPointsIndicatorProps): JSX.Element {
  const root = hostAttrs("JigPlayPointsIndicator", `${base["host"]} ${styles["host"]}`, () => props.host);
  const popping = createMutable(false);
  const value = routedMemo(() => props.value);
  // The first value counts as a change too, so an indicator made with points on it pops.
  routedEffect(
    () => value(),
    (points) => {
      if (points === undefined || points === 0) return;
      popping.set(true);
      setTimeout(() => popping.set(false), ANIMATION_DURATION * ANIMATION_COUNT);
    },
  );
  return (
    <span {...root} data-hidden={props.hidden === true ? "" : undefined} data-pop={popping.signal() ? "" : undefined}>
      <ImgUi path="entry/jig/play/trophy-gold.svg" host={{ class: [base["image"], styles["gold"]] }} />
      <ImgUi path="entry/jig/play/trophy-blue.svg" host={{ class: [base["image"], styles["blue"]] }} />
      <span>{props.value}</span>
    </span>
  );
}
