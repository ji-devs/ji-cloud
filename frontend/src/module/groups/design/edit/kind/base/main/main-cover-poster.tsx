// The stage of the Cover and Poster editors: the stickers under a grid that lets every click through, and the background.
//
// Owns: entry/module/{cover,poster}/edit/src/base/main/dom.rs.
// Consumers: kinds/{cover,poster}/edit/state.ts. Cases: main.test.tsx.
import type { JSX } from "@solidjs/web";
import { ImgUi } from "../../../../../../../ui/img-ui/img-ui";
import { Backgrounds } from "../../../../../../systems/backgrounds/backgrounds";
import type { Backgrounds as BackgroundsState } from "../../../../../../systems/backgrounds/state";
import { EDITOR_EMBED_TAGS } from "../../../../../../systems/stickers/embed/tags";
import { LinkPicker } from "../../../../../../systems/stickers/link/link-picker";
import { SoundPopup } from "../../../../../../systems/stickers/link/sound-popup";
import type { StickerLinks } from "../../../../../../systems/stickers/link/state";
import type { Stickers as StickersState } from "../../../../../../systems/stickers/state";
import { Stickers } from "../../../../../../systems/stickers/stickers";
import styles from "./main.module.css";

export interface MainCoverPosterProps<Sticker> {
  readonly base: { readonly stickers: StickersState<Sticker>; readonly backgrounds: BackgroundsState; readonly links: StickerLinks | null };
}

export function MainCoverPoster<Sticker>(props: MainCoverPosterProps<Sticker>): JSX.Element {
  return (
    <span class={styles["main"]}>
      <ImgUi path="jig/play/design-grid-jig.svg" host={{ class: styles["grid"] }} />
      <Stickers stickers={props.base.stickers} embedTags={EDITOR_EMBED_TAGS} options={{ animations: true, links: props.base.links }} />
      {props.base.links === null ? undefined : <><LinkPicker stickers={props.base.stickers} links={props.base.links} /><SoundPopup stickers={props.base.stickers} links={props.base.links} /></>}
    </span>
  );
}

/** render_bg. */
export function MainCoverPosterBackground<Sticker>(props: MainCoverPosterProps<Sticker>): JSX.Element {
  return <Backgrounds state={props.base.backgrounds} />;
}
