// The canvas of the Puzzle (entry/module/legacy/play/src/base/activities/puzzle/dom.rs).
//
// Consumers: ../activities.tsx. Cases: puzzle.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { createAsyncLoader } from "../../../../../../lib/async-loader";
import { unwrapJi } from "../../../../../../lib/crash";
import type { DragPoint } from "../../../../../../lib/drag";
import { createImageEffectFromUrl } from "../../../../../../lib/image-effects";
import { onCapture, onWindowCapture } from "../../../../../../lib/listen";
import { routedEffect, routedOnSettled } from "../../../../../../lib/routed";
import { resizeInfo } from "../../../../../../lib/stage";
import { PUZZLE_PREVIEW_DELAY } from "../../../config";
import { designMediaUrl } from "../../state";
import styles from "../../styles.module.css";
import { draw, endDrag, moveDrag, placeAll, startDrag, startGame, startPreview } from "./actions";
import { createGame, type Puzzle, type PuzzleGame } from "./state";

export function PuzzleView(props: { /** Read once. */ readonly state: Puzzle }): JSX.Element {
  const state = untrack(() => props.state);
  const { base, raw, phase } = state;
  let canvas: HTMLCanvasElement | undefined;
  const loader = createAsyncLoader();

  routedOnSettled(() => {
    loader.load(async (run) => {
      const picture = await run(createImageEffectFromUrl(designMediaUrl(base, base.slide.image_full)));
      if (picture === null) return;
      const game = createGame(state, unwrapJi(canvas), picture);
      if (!raw.show_preview) {
        startGame(game);
        return;
      }
      // The whole picture shows until the play starts, and a moment longer.
      placeAll(game);
      phase.set({ kind: "Preview", game });
    });
    return () => loader.cancel();
  });
  routedEffect(
    () => ({ now: phase.signal(), hasStarted: state.hasStarted.signal() }),
    ({ now, hasStarted }) => {
      if (now.kind !== "Preview" || !hasStarted) return;
      const timer = setTimeout(() => startPreview(now.game, () => startGame(now.game)), PUZZLE_PREVIEW_DELAY);
      return () => clearTimeout(timer);
    },
  );
  routedEffect(
    () => ({ now: phase.signal(), info: resizeInfo() }),
    ({ now, info }) => {
      if (now.kind !== "Loading") draw(now.game, info);
    },
  );

  /** Only the first finger, and only once the game is there. */
  const handle = (action: (game: PuzzleGame, point: DragPoint) => void) => (event: PointerEvent): void => {
    const now = phase.get();
    if (event.isPrimary && now.kind === "Playing") action(now.game, { x: Math.trunc(event.clientX), y: Math.trunc(event.clientY) });
  };
  onWindowCapture("pointermove", handle(moveDrag));
  onWindowCapture("pointerup", handle(endDrag));
  onWindowCapture("pointercancel", handle(endDrag));
  return (
    <canvas
      ref={[(element: HTMLCanvasElement) => (canvas = element), onCapture("pointerdown", handle(startDrag))]}
      class={styles["fullStage"]}
      style={{ "touch-action": "none" }}
      data-testid="legacy.puzzle"
    />
  );
}
