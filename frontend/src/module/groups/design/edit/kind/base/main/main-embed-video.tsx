// The stage of the Embed and Video editors: the stickers under a grid that lets every click through, and the background.
//
// Owns: entry/module/{embed,video}/edit/src/base/main/dom.rs.
// Consumers: kinds/{embed,video}/edit/state.ts. Cases: main-embed-video.test.tsx.
import type { JSX } from "@solidjs/web";
import { ImgUi } from "../../../../../../../ui/img-ui/img-ui";
import { Backgrounds } from "../../../../../../systems/backgrounds/backgrounds";
import type { Backgrounds as BackgroundsState } from "../../../../../../systems/backgrounds/state";
import { VIDEO_EDITOR_EMBED_TAGS } from "../../../../../../systems/stickers/embed/tags";
import type { Stickers as StickersState } from "../../../../../../systems/stickers/state";
import { Stickers } from "../../../../../../systems/stickers/stickers";
import styles from "./main.module.css";

export interface MainEmbedVideoProps {
  readonly base: { readonly stickers: StickersState; readonly backgrounds: BackgroundsState };
}

/** The menus of the stickers have no animations. */
export function MainEmbedVideo(props: MainEmbedVideoProps): JSX.Element {
  return (
    <span class={styles["main"]}>
      <ImgUi path="jig/play/design-grid-jig.svg" host={{ class: styles["grid"] }} />
      <Stickers stickers={props.base.stickers} embedTags={VIDEO_EDITOR_EMBED_TAGS} />
    </span>
  );
}

/** render_bg. */
export function MainEmbedVideoBackground(props: MainEmbedVideoProps): JSX.Element {
  return <Backgrounds state={props.base.backgrounds} />;
}
