// The stage of the Resource Cover editor: the stickers under a grid that lets every click through, and the background.
//
// Owns: entry/module/resource-cover/edit/src/base/main/dom.rs. Consumers: ../../state.ts.
// Differs from cover: entry/module/resource-cover/edit/src/base/main/dom.rs:17-21: no animations in the menu of a sticker.
// Cases: main.test.tsx.
import type { JSX } from "@solidjs/web";
import { ImgUi } from "../../../../../../ui/img-ui/img-ui";
import { Backgrounds } from "../../../../../systems/backgrounds/backgrounds";
import { EDITOR_EMBED_TAGS } from "../../../../../systems/stickers/embed/tags";
import { Stickers } from "../../../../../systems/stickers/stickers";
import type { Base } from "../state";
import styles from "./main.module.css";

export interface MainProps {
  readonly base: Base;
}

export function Main(props: MainProps): JSX.Element {
  return (
    <span class={styles["main"]}>
      <ImgUi path="jig/play/design-grid-jig.svg" host={{ class: styles["grid"] }} />
      <Stickers stickers={props.base.stickers} embedTags={EDITOR_EMBED_TAGS} />
    </span>
  );
}

/** render_bg. */
export function MainBackground(props: MainProps): JSX.Element {
  return <Backgrounds state={props.base.backgrounds} />;
}
