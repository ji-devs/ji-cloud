// A card that turns under the pointer, and stays turned while `flipped`: an asset in front, what is known of it on the
// back (elements/src/entry/home/home/search-results/search-result.ts).
//
// Consumers: flippable-asset-card. Cases: flippable-asset-card.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { CarouselSingle, type CarouselSingleHandle } from "../../../ui/carousel-single/carousel-single";
import { FaButton } from "../../../ui/fa-button/fa-button";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import { HomeSearchResultDetails } from "./home-search-result-details";
import styles from "./home-search-result.module.css";
import type { SearchKind } from "./state";

const STR_DESCRIPTION = "Description";
const STR_ADDITIONAL_RESOURCES = "Teacher resources";

const JIGGLING: Readonly<Record<SearchKind, string>> = { jig: "jig-jiggling.svg", resource: "resource-jiggling.png", playlist: "playlist-jiggling.png" };

export interface HomeSearchResultProps {
  kind: SearchKind;
  name: string;
  authorName: string;
  /** undefined for an asset without an author. */
  authorLink: string | undefined;
  publishedAt: string;
  description: string;
  showAdditionalResources: boolean;
  premium: boolean;
  flipped: boolean;
  /** The front; its root carries `data-slot="front"`. */
  front?: JSX.Element;
  /** Shown for a JIG; each root carries `data-slot="thumbnails"`. */
  thumbnails?: JSX.Element;
  /** Its root carries `data-slot="categories"`. */
  categories?: JSX.Element;
  /** Below the description; its root carries `data-slot="snippet"`. */
  snippet?: JSX.Element;
  /** Each root carries `data-slot="additional-resources"`. */
  additionalResources?: JSX.Element;
  /** Each root carries `data-slot="actions"`. */
  actions?: JSX.Element;
  /** Its root carries `data-slot="play-button"`. */
  playButton?: JSX.Element;
  host?: HostProps | undefined;
}

export function HomeSearchResult(props: HomeSearchResultProps): JSX.Element {
  const root = hostAttrs("HomeSearchResult", styles["host"], () => props.host);
  return (
    <span {...root} data-kind={props.kind} data-flipped={props.flipped ? "" : undefined}>
      <div class={styles["wrapper"]} data-slot="wrapper">
        <div class={styles["premium"]}>
          <Show when={props.premium}>
            <ImgUi path="icons/pro-icon.svg" />
          </Show>
        </div>
        <ImgUi path={`search/cards/${JIGGLING[props.kind]}`} host={{ class: styles["jiggling"] }} />
        {props.front}
        <div class={styles["back"]} data-slot="back">
          <div class={styles["scrollableContent"]}>
            <Show when={props.kind === "jig"}>
              <Thumbnails>{props.thumbnails}</Thumbnails>
            </Show>
            <h3 class={styles["name"]} dir="auto">
              {props.name}
            </h3>
            <div class={styles["publishedAt"]}>
              <ImgUi path="entry/home/search-results/clock.svg" />
              {props.publishedAt}
            </div>
            <div class={styles["collapsibles"]}>
              {props.categories}
              <HomeSearchResultDetails open host={{ class: styles["details"] }}>
                <h4 class={styles["detailsTitle"]} data-slot="title">
                  {STR_DESCRIPTION}
                </h4>
                <p class={styles["description"]} data-slot="text" dir="auto">
                  {props.description}
                </p>
                {props.snippet}
              </HomeSearchResultDetails>
              <Show when={props.showAdditionalResources}>
                <HomeSearchResultDetails host={{ class: styles["details"] }}>
                  <h4 class={styles["detailsTitle"]} data-slot="title">
                    {STR_ADDITIONAL_RESOURCES}
                  </h4>
                  <div class={styles["additionalResourcesItems"]} data-slot="items">
                    {props.additionalResources}
                  </div>
                </HomeSearchResultDetails>
              </Show>
              <div class={styles["authorSection"]}>
                <Show when={props.authorLink}>
                  {(link) => (
                    <a class={styles["author"]} data-slot="left-side" href={link()}>
                      {props.authorName}
                    </a>
                  )}
                </Show>
              </div>
            </div>
          </div>
          <div class={styles["resultActions"]}>
            <div class={styles["extraActions"]}>{props.actions}</div>
            <div class={styles["primaryAction"]}>{props.playButton}</div>
          </div>
        </div>
      </div>
    </span>
  );
}

function Thumbnails(props: { children?: JSX.Element }): JSX.Element {
  let carousel: CarouselSingleHandle | undefined;
  return (
    <div class={styles["thumbnails"]}>
      <FaButton icon="fa-regular fa-angle-left" host={{ class: styles["arrow"], onClick: () => carousel?.back() }} />
      <CarouselSingle handle={(api) => (carousel = api)} host={{ class: styles["carousel"] }}>
        {props.children}
      </CarouselSingle>
      <FaButton icon="fa-regular fa-angle-right" host={{ class: styles["arrow"], onClick: () => carousel?.forward() }} />
    </div>
  );
}
