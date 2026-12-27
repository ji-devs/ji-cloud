// What scrolls when it is higher than its place, with buttons under it: a touch screen shows no scrollbar.
//
// Owns: the scrolling of the word list and of the clues. Consumers: ./wp-word-list.tsx, ./wp-clue-panel.tsx.
// Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { createMutable } from "../../../../../../lib/mutable";
import { routedOnSettled } from "../../../../../../lib/routed";
import { Icon } from "../../../components/icon";
import styles from "./wp-scroller.module.css";

export interface WpScrollerProps {
  readonly upLabel: string;
  readonly downLabel: string;
  readonly children: JSX.Element;
}

/** How much of what is visible a press scrolls by: the last rows stay in sight. */
const SCROLL_SHARE = 0.8;
/** Positions are fractions of a pixel on a scaled stage. */
const SCROLL_TOLERANCE_PX = 2;

export function WpScroller(props: WpScrollerProps): JSX.Element {
  const canScrollUp = createMutable(false);
  const canScrollDown = createMutable(false);
  let scroller: HTMLElement | undefined;
  let content: HTMLElement | undefined;

  const measure = (): void => {
    if (scroller === undefined) return;
    const { scrollTop, scrollHeight, clientHeight } = scroller;
    canScrollUp.setNeq(scrollTop > SCROLL_TOLERANCE_PX);
    canScrollDown.setNeq(scrollHeight - clientHeight - scrollTop > SCROLL_TOLERANCE_PX);
  };
  const scroll = (direction: 1 | -1): void => {
    if (scroller !== undefined) scroller.scrollBy({ top: direction * scroller.clientHeight * SCROLL_SHARE });
  };
  routedOnSettled(() => {
    const observer = new ResizeObserver(measure);
    if (scroller !== undefined) observer.observe(scroller);
    if (content !== undefined) observer.observe(content);
    measure();
    return () => observer.disconnect();
  });

  return (
    <>
      <div ref={(element) => { scroller = element; }} class={styles["scroller"]} onScroll={measure}>
        <div ref={(element) => { content = element; }}>{props.children}</div>
      </div>
      <Show when={canScrollUp.signal() || canScrollDown.signal()}>
        <div class={styles["buttons"]}>
          <button type="button" form="" class={styles["button"]} aria-label={props.upLabel} disabled={!canScrollUp.signal()} onClick={() => scroll(-1)}>
            <Icon name="up" size={20} class={styles["icon"]} />
          </button>
          <button type="button" form="" class={styles["button"]} aria-label={props.downLabel} disabled={!canScrollDown.signal()} onClick={() => scroll(1)}>
            <Icon name="down" size={20} class={styles["icon"]} />
          </button>
        </div>
      </Show>
    </>
  );
}
