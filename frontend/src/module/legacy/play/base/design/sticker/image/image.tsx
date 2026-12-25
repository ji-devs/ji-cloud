// A picture or text sticker (entry/module/legacy/play/src/base/design/sticker/image/dom.rs).
// Consumers: ../sticker.tsx. Cases: image.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { onCapture } from "../../../../../../../lib/listen";
import { routedOnSettled } from "../../../../../../../lib/routed";
import { resizeInfo } from "../../../../../../../lib/stage";
import { logInfo } from "../../../../../../shell/play/log";
import { designMediaUrl, insertStageClickListener } from "../../../state";
import { stickerStyle } from "../helpers";
import { handleClick, parseHtml } from "./actions";
import { drawnHtml, stickerText, type ImagePlayer } from "./state";

export interface ImageStickerProps {
  /** Read once. */
  readonly player: ImagePlayer;
}

export function ImageSticker(props: ImageStickerProps): JSX.Element {
  const player = untrack(() => props.player);
  logInfo("image");
  logInfo(`Loading ${player.raw.filename}!`);
  const html = drawnHtml(player.raw);
  return (
    <Show when={html === undefined} fallback={<TextView player={player} html={html ?? ""} />}>
      <PictureView player={player} />
    </Show>
  );
}

function style({ raw, size, controller }: ImagePlayer): JSX.CSSProperties {
  return { opacity: controller.hidden.signal() ? "0" : "1", ...stickerStyle(size.signal(), raw.transform_matrix, controller.isInteractive, resizeInfo()) };
}

function PictureView(props: ImageStickerProps): JSX.Element {
  const player = untrack(() => props.player);
  const { base, raw, size, controller } = player;
  let element: HTMLImageElement | undefined;
  // Here and not at the load: of two stickers on one point the one on top takes the click.
  insertStageClickListener(base, (click) => handleClick(player, click));
  const onLoad = (): void => {
    if (element === undefined) return;
    if (size.get() === null) {
      // The picture of a text is made at twice its size, to be sharp.
      const unscale = stickerText(raw) === undefined ? 1 : 2;
      size.set([element.naturalWidth / unscale, element.naturalHeight / unscale]);
    }
    controller.element = element;
  };
  return (
    <img
      ref={[(image: HTMLImageElement) => (element = image), onCapture("load", onLoad)]}
      src={designMediaUrl(base, raw.filename)}
      data-testid="legacy.sticker"
      style={style(player)}
    />
  );
}

function TextView(props: ImageStickerProps & { readonly html: string }): JSX.Element {
  const { player, html } = untrack(() => ({ player: props.player, html: props.html }));
  let element: HTMLDivElement | undefined;
  insertStageClickListener(player.base, (click) => handleClick(player, click));
  routedOnSettled(() => {
    player.controller.element = element;
  });
  const setup = (root: HTMLDivElement): void => {
    element = root;
    root.append(parseHtml(html));
  };
  // Without a saved size the box is as large as the text, so that it can be clicked.
  const box = () => (player.size.signal() === null ? { width: "max-content", height: "max-content" } : {});
  return <div ref={setup} data-testid="legacy.sticker" style={{ ...style(player), ...box() }} />;
}
