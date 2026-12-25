// One item of a playlist or a course in its page (elements/src/entry/asset/play/playlist/playlist-item.ts).
//
// Consumers: playlist-player, ../course/course-landing. Cases: playlist-player.test.tsx, ../course/course-player.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { FaIcon } from "../../../../ui/fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import styles from "./playlist-item.module.css";

const STR_PREMIUM_JIG = "Premium JIG";
const DESCRIPTION_LIMIT = 100;

export interface PlaylistItemProps {
  /** The number that shows, until the item is done. */
  index?: number | undefined;
  name?: string | undefined;
  description?: string | undefined;
  /** Default false. */
  done?: boolean | undefined;
  /** Default false. Cuts a description of 100 UTF-16 units or more, and shows `readMore` below it. */
  hideDescription?: boolean | undefined;
  /** Default false. */
  premium?: boolean | undefined;
  /** data-slot "thumbnail". */
  thumbnail?: JSX.Element;
  /** data-slot "read-more". */
  readMore?: JSX.Element;
  popupInfo?: JSX.Element;
  /** data-slot "play-button". */
  playButton?: JSX.Element;
  host?: HostProps | undefined;
}

export function PlaylistItem(props: PlaylistItemProps): JSX.Element {
  const root = hostAttrs("PlaylistItem", styles["host"], () => props.host);
  const isCut = (): boolean => props.hideDescription === true && (props.description ?? "").length >= DESCRIPTION_LIMIT;
  return (
    <span {...root} data-done={props.done === true ? "" : undefined}>
      <div class={styles["index"]}>
        <Show when={props.done === true} fallback={props.index ?? 0}>
          <FaIcon icon="fa-solid fa-check" />
        </Show>
      </div>
      <div class={styles["thumbnailWrapper"]}>
        <Show when={props.premium === true}>
          <ImgUi path="icons/pro-icon.svg" host={{ class: styles["premiumIcon"], title: STR_PREMIUM_JIG, "aria-label": STR_PREMIUM_JIG }} />
        </Show>
        {props.thumbnail}
      </div>
      <div class={styles["column3"]}>
        <div class={styles["name"]} dir="auto">
          {props.name ?? ""}
        </div>
        <div class={styles["description"]} dir="auto">
          {isCut() ? (props.description ?? "").slice(0, DESCRIPTION_LIMIT) : (props.description ?? "")}
        </div>
        <Show when={isCut()}>{props.readMore}</Show>
      </div>
      {props.popupInfo}
      {props.playButton}
    </span>
  );
}
