// The band with the search bar at the top of the home page (elements/src/entry/home/home/search-section/search-section.ts).
// Before a search it is tall, with a title and the number of lessons. The search bar is the same one in both modes, so it
// keeps what is typed in it and its focus.
//
// Consumers: home. Cases: home.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import styles from "./home-search-section.module.css";

const STR_LEARNING = "Joyful Jewish";
const STR_CREATION = "Learning";
const STR_MAKE_LEARNING = "Make learning awesome with";
const STR_JIGS = "lessons";

// Legacy behavior: the separator of thousands is that of the browser's language
// (elements/src/entry/home/home/search-section/search-section.ts:13, PB-Q-home-20).
const numberFormat = new Intl.NumberFormat();

export interface HomeSearchSectionProps {
  mode: "home" | "results";
  resultsCount: number;
  /** Whose assets are searched; "" for everybody's. */
  user: string;
  /** The bar has no coloured edge although the focus is in it (search-focus.ts). */
  isFocusLost?: boolean | undefined;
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
    <span {...root} data-mode={props.mode} data-user={props.user} data-focus-lost={props.isFocusLost === true ? "" : undefined}>
      <div class={styles["widthHolder"]}>
        {/* Legacy behavior: the line is an unstyled item of the grid beside the search bar (search-section.ts:149, PB-Q-home-23). */}
        <Show when={!isHome() && props.user !== ""}>
          <h3>Searching within {props.user}'s creations</h3>
        </Show>
        <div class={styles["center1"]}>
          <div class={styles["center2"]}>
            <div class={styles["center3"]}>
              <Show when={isHome()}>
                <ImgUi path="entry/home/search-section/jigzi.svg" host={{ class: styles["jigzi"] }} />
                <h1 class={styles["title"]}>
                  {[STR_LEARNING, " "]}
                  <span class={styles["creation"]}>{STR_CREATION}</span>
                </h1>
                {/* Legacy behavior: the space after the number is in it, so it is bold, and a screen reader of Chrome reads "with7lessons",
                    because the words and the spaces are text nodes of their own
                    (elements/src/entry/home/home/search-section/search-section.ts:133-139, PB-Q-home-lessons-read-out). */}
                <h4 class={styles["subtitle"]}>
                  {[STR_MAKE_LEARNING, " "]}
                  <span class={styles["resultsCount"]}> {numberFormat.format(props.resultsCount)} </span>
                  {[" ", STR_JIGS]}
                </h4>
              </Show>
              {props.searchBar}
              {/* Legacy behavior: with results the button is on the page, where no slot shows it
                  (elements/src/entry/home/home/search-section/search-section.ts:145-160, PB-Q-home-49). */}
              {props.aiCreator}
            </div>
          </div>
        </div>
        {/* Legacy behavior: nothing stands in the place of the help (search-section.ts:169, PB-Q-home-44). */}
        <Show when={!isHome()}>
          <div class={styles["help"]} />
        </Show>
      </div>
    </span>
  );
}
