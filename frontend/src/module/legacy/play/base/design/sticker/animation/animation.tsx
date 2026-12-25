// An animation sticker: a canvas, once the size of the GIF is known (entry/module/legacy/play/src/base/design/sticker/
// animation/dom.rs). Consumers: ../sticker.tsx. Cases: animation.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { unwrapJi } from "../../../../../../../lib/crash";
import { routedEffect } from "../../../../../../../lib/routed";
import { resizeInfo, type Pair } from "../../../../../../../lib/stage";
import { insertStageClickListener } from "../../../state";
import { stickerStyle } from "../helpers";
import { handleClick, repaintForHidden, requestFrame } from "./actions";
import type { AnimationPlayer } from "./state";

export interface AnimationStickerProps {
  /** Read once. */
  readonly player: AnimationPlayer;
}

export function AnimationSticker(props: AnimationStickerProps): JSX.Element {
  const player = untrack(() => props.player);
  // Here and not with the canvas: of two stickers on one point the one on top takes the click.
  insertStageClickListener(player.base, (click) => handleClick(player, click));
  return (
    <span data-testid="legacy.animation">
      <Show when={player.size.signal()} keyed>
        {(size) => <Canvas player={player} size={size} />}
      </Show>
    </span>
  );
}

function sizedContext(canvas: HTMLCanvasElement, [width, height]: Pair): CanvasRenderingContext2D {
  canvas.width = width;
  canvas.height = height;
  return unwrapJi(canvas.getContext("2d"));
}

function Canvas(props: AnimationStickerProps & { readonly size: Pair }): JSX.Element {
  const { player, size } = untrack(() => ({ player: props.player, size: props.size }));
  const { raw, controller } = player;
  let canvas: HTMLCanvasElement | undefined;
  // Two effects and not one onSettled: they apply in this order, and the second needs the first's canvas.
  routedEffect(
    () => undefined,
    () => {
      const element = unwrapJi(canvas);
      player.paintCtx = sizedContext(element, size);
      player.workCtx = sizedContext(document.createElement("canvas"), size);
      controller.element = element;
      requestFrame(player);
    },
  );
  routedEffect(
    () => controller.hidden.signal(),
    (isHidden) => repaintForHidden(player, isHidden),
  );
  return <canvas ref={(element) => (canvas = element)} data-testid="legacy.sticker" style={stickerStyle(raw.override_size ?? size, raw.transform_matrix, controller.isInteractive, resizeInfo())} />;
}
