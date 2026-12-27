// The slider that blends the sounds of a word: dragged to its end by the student, or by itself after a tap or a key.
//
// Consumers: ./word-builder.tsx. Cases: word-builder.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import styles from "./blend-slider.module.css";
import { blend, letGo, slideTo, type WordBuilder } from "./state";

const STR_BLEND = "Blend the sounds";
/** Less than this is a tap, in screen pixels. */
const TAP_PIXELS = 5;

export function BlendSlider(props: { readonly game: WordBuilder }): JSX.Element {
  const game = untrack(() => props.game);
  let track!: HTMLDivElement;
  let drag: { readonly from: number; isMoved: boolean } | undefined;

  const onDown = (event: PointerEvent & { readonly currentTarget: HTMLElement }): void => {
    // A slider that moves by itself goes on.
    if (!game.env.isLive() || game.frame !== undefined) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag = { from: event.clientX, isMoved: false };
  };
  const onMove = (event: PointerEvent & { readonly currentTarget: HTMLElement }): void => {
    if (drag === undefined) return;
    drag.isMoved ||= Math.abs(event.clientX - drag.from) > TAP_PIXELS;
    if (!drag.isMoved) return;
    const [{ left, width }, knob] = [track.getBoundingClientRect(), event.currentTarget.getBoundingClientRect().width];
    slideTo(game, (event.clientX - left - knob / 2) / (width - knob));
  };
  const onUp = (): void => {
    if (drag?.isMoved === true) letGo(game);
    else if (drag !== undefined) blend(game);
    drag = undefined;
  };
  return (
    <div ref={track} class={styles["track"]} style={{ "--part": String(game.blended.signal()) }}>
      <div class={styles["fill"]} />
      <button
        type="button"
        class={styles["knob"]}
        aria-label={STR_BLEND}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onClick={(event) => {
          // A key; the pointer has its own way.
          if (event.detail === 0) blend(game);
        }}
      >
        <svg class={styles["arrow"]} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
    </div>
  );
}
