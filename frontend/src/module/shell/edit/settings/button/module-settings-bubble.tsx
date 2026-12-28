// The bubble under a settings button, with an arrow drawn over its border. Enter closes it.
//
// Owns: elements/src/module/_common/edit/widgets/settings/bubble.ts. Consumers: button.tsx, which finds it in a click's
// path by data-component="ModuleSettingsBubble". Cases: button.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { onWindow } from "../../../../../lib/listen";
import { routedOnSettled } from "../../../../../lib/routed";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import styles from "./module-settings-bubble.module.css";

// bubble.ts:3-5; the CSS module repeats TRIANGLE_HEIGHT and OUTLINE_SIZE.
const TRIANGLE_WIDTH = 18;
const TRIANGLE_HEIGHT = 10;
const OUTLINE_SIZE = 3;

const BOX_WIDTH = TRIANGLE_WIDTH + OUTLINE_SIZE * 2;
const BOX_HEIGHT = TRIANGLE_HEIGHT + OUTLINE_SIZE * 2;
const LEFT = OUTLINE_SIZE;
const RIGHT = OUTLINE_SIZE + TRIANGLE_WIDTH;
const MIDDLE = OUTLINE_SIZE + TRIANGLE_WIDTH / 2;
const TOP = OUTLINE_SIZE;
const BOTTOM = OUTLINE_SIZE + TRIANGLE_HEIGHT;
const SIDE = BOTTOM - OUTLINE_SIZE / 2;

/** The outlines of both sides, then the small gaps the round line ends leave. */
const OUTLINES = [
  `M ${LEFT},${SIDE} ${MIDDLE},${TOP} z`,
  `M 0,${SIDE} ${LEFT},${SIDE} z`,
  `M ${RIGHT},${SIDE} ${MIDDLE},${TOP} z`,
  `M ${BOX_WIDTH},${SIDE} ${RIGHT},${SIDE} z`,
];

/** px the box keeps from the edges of what cuts it off. */
const EDGE = 4;

/** Moves the box, not its arrow, so far that the sidebar does not cut it off. */
function keepInside(box: HTMLElement): void {
  let clip = box.parentElement;
  while (clip !== null && getComputedStyle(clip).overflowX === "visible") clip = clip.parentElement;
  if (clip === null) return;
  const [inner, outer] = [box.getBoundingClientRect(), clip.getBoundingClientRect()];
  const shift = Math.max(outer.left + EDGE - inner.left, Math.min(0, outer.right - EDGE - inner.right));
  if (shift !== 0) box.style.transform = `translateX(${shift}px)`;
}

export interface ModuleSettingsBubbleProps {
  readonly children?: JSX.Element;
  readonly onClose?: (() => void) | undefined;
  readonly host?: HostProps | undefined;
}

export function ModuleSettingsBubble(props: ModuleSettingsBubbleProps): JSX.Element {
  onWindow("keyup", (event) => {
    if (event.key.toLowerCase() === "enter") props.onClose?.();
  });
  let box!: HTMLDivElement;
  routedOnSettled(() => keepInside(box));
  const root = hostAttrs("ModuleSettingsBubble", styles["host"], () => props.host);
  return (
    <span {...root} data-testid="moduleEditor.settingsBubble">
      <svg class={styles["tri"]} width={BOX_WIDTH} height={BOX_HEIGHT}>
        <path class={styles["triPath"]} d={`M ${LEFT},${BOTTOM} ${MIDDLE},${TOP} ${RIGHT},${BOTTOM} z`} />
      </svg>
      <For each={OUTLINES}>
        {(d) => (
          <svg class={styles["triRepaint"]} width={BOX_WIDTH} height={BOX_HEIGHT}>
            <path class={styles["triRepaintPath"]} d={d} />
          </svg>
        )}
      </For>
      <div ref={box} class={styles["rect"]}>{props.children}</div>
    </span>
  );
}
