// The band with the search bar at the top of the home page (elements/src/entry/home/home/search-section/search-section.ts).
// Before a search it is tall, with a title and the number of JIGs. The search bar is the same one in both modes, so it
// keeps what is typed in it and its focus.
//
// Consumers: home. Cases: home.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import styles from "./home-search-section.module.css";

const STR_LEARNING = "Joyful Jewish";
const STR_CREATION = "Learning";
const STR_MAKE_LEARNING = "Make learning awesome";
const STR_WITH = "with";
const STR_JIGS = "JIGs";
const STR_SEARCH_EVERYBODY = "Search all JIGs";

// With the separator of thousands of the browser's language.
const numberFormat = new Intl.NumberFormat();

export interface HomeSearchSectionProps {
  mode: "home" | "results";
  /** null while it is not known. */
  resultsCount: number | null;
  /** Whose assets are searched; "" for everybody's. */
  user: string;
  /** Leaves the search of one person's assets. */
  onSearchEverybody?: (() => void) | undefined;
  /** Its root carries `data-slot="search-bar"`. */
  searchBar: JSX.Element;
  /** Shows before a search only; its root carries `data-slot="ai-creator"`. */
  aiCreator?: JSX.Element;
  host?: HostProps | undefined;
}

export function HomeSearchSection(props: HomeSearchSectionProps): JSX.Element {
  const root = hostAttrs("HomeSearchSection", styles["host"], () => props.host);
  const isHome = (): boolean => props.mode === "home";
  return (
    <span {...root} data-mode={props.mode} data-user={props.user}>
      <div class={styles["widthHolder"]}>
        <div class={styles["center1"]}>
          <div class={styles["center2"]}>
            <div class={styles["center3"]}>
              <Show when={isHome()}>
                <ImgUi path="entry/home/search-section/jigzi.svg" host={{ class: styles["jigzi"] }} />
                <h1 class={styles["title"]}>
                  {[STR_LEARNING, " "]}
                  <span class={styles["creation"]}>{STR_CREATION}</span>
                </h1>
                <h4 class={styles["subtitle"]}>
                  <Show when={props.resultsCount} fallback={STR_MAKE_LEARNING}>
                    {(count) => (
                      <>
                        {`${STR_MAKE_LEARNING} ${STR_WITH} `}
                        <span class={styles["resultsCount"]}>{numberFormat.format(count())}</span>
                        {` ${STR_JIGS}`}
                      </>
                    )}
                  </Show>
                </h4>
              </Show>
              <Show when={!isHome() && props.user !== ""}>
                <p class={styles["user"]}>
                  {`Searching within ${props.user}'s creations`}
                  <ButtonRect kind="text" color="blue" host={{ onClick: () => props.onSearchEverybody?.() }}>
                    {STR_SEARCH_EVERYBODY}
                  </ButtonRect>
                </p>
              </Show>
              {props.searchBar}
              <Show when={isHome()}>{props.aiCreator}</Show>
            </div>
          </div>
        </div>
      </div>
    </span>
  );
}
