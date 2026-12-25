// The page of a playlist or a course: what it is on one side, its items on the other
// (elements/src/entry/asset/play/playlist/playlist-main.ts).
//
// Consumers: playlist-player, ../course/course-landing. Cases: playlist-player.test.tsx, ../course/course-player.test.tsx.
import type { JSX } from "@solidjs/web";
import { FaIcon } from "../../../../ui/fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import styles from "./playlist-main.module.css";

const STR_CREATED_BY = "Created by:";
const STR_TEACHER_RESOURCES = "Teacher resources";

export interface PlaylistMainProps {
  name?: string | undefined;
  description?: string | undefined;
  language?: string | undefined;
  author?: string | undefined;
  itemsCount?: number | undefined;
  /** What an item is called, "JIGs". */
  itemType?: string | undefined;
  /** Default false: the resources and their title do not show. */
  hasAdditionalResources?: boolean | undefined;
  /** data-slot "thumbnail". */
  thumbnail?: JSX.Element;
  /** Links with data-slot "additional-resources". */
  additionalResources?: JSX.Element;
  /** data-slot "play". */
  play?: JSX.Element;
  /** data-slot "share". */
  share?: JSX.Element;
  items?: JSX.Element;
  host?: HostProps | undefined;
}

export function PlaylistMain(props: PlaylistMainProps): JSX.Element {
  const root = hostAttrs("PlaylistMain", styles["host"], () => props.host);
  return (
    <span {...root} data-hasadditionalresources={props.hasAdditionalResources === true ? "" : undefined}>
      <div class={styles["infoSide"]}>
        <a href="/" target="top">
          <ImgUi path="jig/play/logo.svg" />
        </a>
        {props.thumbnail}
        <h2 class={styles["name"]} dir="auto">
          {props.name ?? ""}
        </h2>
        <div class={styles["countLangAuthor"]}>
          <ImgUi path="entry/home/search-results/jig-section.png" host={{ class: styles["countIcon"] }} />
          <span class={styles["itemsCount"]}>
            {props.itemsCount ?? 0} {props.itemType ?? ""}
          </span>
          <span>
            <FaIcon icon="fa-light fa-globe" /> {props.language ?? ""}
          </span>
          <span>
            {STR_CREATED_BY} {props.author ?? ""}
          </span>
        </div>
        <p class={styles["description"]} dir="auto">
          {props.description ?? ""}
        </p>
        <div class={styles["additionalResources"]}>
          <h3 class={styles["resourcesTitle"]}>{STR_TEACHER_RESOURCES}</h3>
          {props.additionalResources}
        </div>
      </div>
      <div class={styles["items"]}>
        <div class={styles["itemsHeader"]}>
          {props.play}
          {props.share}
        </div>
        {props.items}
      </div>
    </span>
  );
}
