// The popup with everything about the JIG: author, age, counts, description, categories, teacher resources, playlists
// and the report form (elements/src/entry/asset/play/jig/sidebar/jig-info.ts). Consumers: sidebar-info-popup.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { DIR_AUTO } from "../../../../../ui/direction";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import { ImgUi } from "../../../../../ui/img-ui/img-ui";
import { PopupBody } from "../../../../../ui/popup-body/popup-body";
import styles from "./jig-play-sidebar-jig-info.module.css";

export const STR_JI_TEAM = "Ji Team";
export const STR_LIKED = "Likes";
export const STR_PLAYED = "Plays";
export const STR_ADDITIONAL_RESOURCES = "Teacher resources";
export const STR_PLAYLISTS = "Playlists";
export const STR_PLAYLISTS_SUBHEADING = "This JIG is a part of the following playlists:";

export interface JigPlaySidebarJigInfoProps {
  name?: string | undefined;
  playedCount?: number | undefined;
  likedCount?: number | undefined;
  language?: string | undefined;
  /** Default false. */
  byJiTeam?: boolean | undefined;
  showResources?: boolean | undefined;
  showPlaylists?: boolean | undefined;
  author?: string | undefined;
  publishedAt?: string | undefined;
  description?: string | undefined;
  /** The author's page; without it the name is no link. */
  href?: string | undefined;
  target?: string | undefined;
  /** In its own data-slot "close". */
  close?: JSX.Element;
  ages?: JSX.Element;
  /** data-slot "category-labels". */
  categoryLabels?: JSX.Element;
  /** Links with data-slot "additional-resources"; shown with showResources. */
  additionalResources?: JSX.Element;
  /** Links with data-slot "playlists"; shown with showPlaylists. */
  playlists?: JSX.Element;
  /** The report button or form, and data-slot "report-sent". */
  report?: JSX.Element;
  host?: HostProps | undefined;
}

export function JigPlaySidebarJigInfo(props: JigPlaySidebarJigInfoProps): JSX.Element {
  const root = hostAttrs("JigPlaySidebarJigInfo", styles["host"], () => props.host);
  return (
    <span {...root}>
      <PopupBody
        host={{ class: styles["popupBody"] }}
        close={<span data-slot="close">{props.close}</span>}
        heading={<h3 data-slot="heading">{props.name ?? ""}</h3>}
        authorLine={
          <h4 class={styles["subheading"]} data-slot="author-line">
            <div class={styles["authorPublished"]}>
              <a class={styles["authorLink"]} href={props.href} target={props.href === undefined ? undefined : props.target}>
                <div class={styles["author"]}>
                  <Show when={props.byJiTeam === true}>
                    <ImgUi path="entry/home/search-results/ji-logo-blue.svg" />
                    <span class={styles["byJiTeam"]}>{STR_JI_TEAM} - </span>
                  </Show>
                  {props.author ?? ""}
                </div>
              </a>
              <span class={styles["publishedAt"]}>
                <ImgUi path="entry/home/search-results/time.svg" />
                {props.publishedAt ?? ""}
              </span>
            </div>
          </h4>
        }
        body={
          <div data-shadow class={styles["body"]} data-slot="body">
            <section class={[styles["section"], styles["firstSection"]]}>
              <div class={styles["firstLine"]}>
                <span class={styles["firstLineItem"]}>{props.ages}</span>
                <span class={styles["firstLineItem"]}>
                  <ImgUi path="entry/jig/play/sidebar/language.svg" />
                  {props.language ?? ""}
                </span>
                <span class={styles["firstLineItem"]}>
                  {STR_LIKED}
                  <strong>{props.likedCount}</strong>
                </span>
                <span class={styles["firstLineItem"]}>
                  {STR_PLAYED}
                  <strong>{props.playedCount}</strong>
                </span>
              </div>
              <p class={styles["description"]} dir={DIR_AUTO}>
                {props.description ?? ""}
              </p>
              <div class={styles["categories"]}>{props.categoryLabels}</div>
            </section>
            <Show when={props.showResources === true}>
              <section class={styles["section"]}>
                <h4 class={styles["subheading"]}>{STR_ADDITIONAL_RESOURCES}</h4>
                <div class={styles["additionalResourcesItems"]}>{props.additionalResources}</div>
              </section>
            </Show>
            <Show when={props.showPlaylists === true}>
              <section class={styles["section"]}>
                <div>
                  <h4 class={styles["subheading"]}>{STR_PLAYLISTS}</h4>
                  <h5 class={styles["playlistsSubheading"]}>{STR_PLAYLISTS_SUBHEADING}</h5>
                </div>
                <div class={styles["playlists"]}>{props.playlists}</div>
              </section>
            </Show>
            <section class={[styles["section"], styles["reportSection"]]}>{props.report}</section>
          </div>
        }
      />
    </span>
  );
}
