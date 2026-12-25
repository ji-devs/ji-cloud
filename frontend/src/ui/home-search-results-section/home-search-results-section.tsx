// The assets of one type (elements/src/entry/home/home/search-results/search-results-section.ts): a grid with a title, or
// a strip that scrolls sideways under a heading of its own.
//
// Owns: the row of a phone (mobileRow): its way back to the start, and showing the first new asset after the tile for
// more was pressed. Consumers: home, the playlist editor's picker. Cases: home-search-results-section.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { unwrapSome } from "../../lib/crash";
import { createMutable } from "../../lib/mutable";
import { routedOnCleanup } from "../../lib/routed";
import { FaIcon } from "../fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import styles from "./home-search-results-section.module.css";

type Kind = "jig" | "resource" | "playlist";

const TITLES: Readonly<Record<Kind, string>> = { jig: "JIGs", resource: "Resource Library", playlist: "Playlists" };
const IMAGES: Readonly<Record<Kind, string>> = { jig: "jig-section.png", resource: "resources.webp", playlist: "playlist-section.svg" };
const STR_RETURN_TO_START = "Return to start of results";

export interface HomeSearchResultsSectionProps {
  /** Default "jig". */
  kind?: Kind | undefined;
  resultsCount?: number | undefined;
  dense?: boolean | undefined;
  /** One row that scrolls sideways on a narrow screen. Read once. */
  mobileRow?: boolean | undefined;
  /** One row at every width, with `heading` for the title. Read once. */
  strip?: boolean | undefined;
  /** For a strip; its root carries `data-slot="heading"`. */
  heading?: JSX.Element;
  /** Beside the title; its root carries `data-slot="sort"`. */
  sort?: JSX.Element;
  /** The results; each root carries `data-slot="results"`. */
  children?: JSX.Element;
  /** The tile after the results of a phone's row; its root is a button and carries `data-slot="pagination"`. */
  pagination?: JSX.Element;
  /** Its root carries `data-slot="load-more"`. */
  loadMore?: JSX.Element;
  host?: HostProps | undefined;
}

export function HomeSearchResultsSection(props: HomeSearchResultsSectionProps): JSX.Element {
  const root = hostAttrs("HomeSearchResultsSection", styles["host"], () => props.host);
  const scrolled = createMutable(false);
  let results: HTMLElement | undefined;
  /** How many results there were when the tile was pressed, until a new one is there. */
  let beforeLoad: number | undefined;
  const cards = (): Element[] => [...unwrapSome(results).children].filter((child) => child.getAttribute("data-slot") === "results");
  const rememberPage = (event: MouseEvent): void => {
    if (!(event.target instanceof Element) || event.target.closest('[data-slot="pagination"]') === null) return;
    if (props.mobileRow === true && window.matchMedia("(max-width: 768px)").matches) beforeLoad = cards().length;
  };
  const cardsChanged = (): void => {
    if (beforeLoad === undefined) return;
    const firstNew = cards()[beforeLoad];
    if (firstNew === undefined) return;
    beforeLoad = undefined;
    const row = unwrapSome(results);
    const distance = firstNew.getBoundingClientRect().left - row.getBoundingClientRect().left;
    row.scrollBy({ left: distance - parseFloat(getComputedStyle(row).paddingLeft) });
  };
  const onScroll = (): void => {
    if (props.mobileRow === true && props.strip !== true) scrolled.setNeq(unwrapSome(results).scrollLeft > 0);
  };
  const observer = new MutationObserver(cardsChanged);
  routedOnCleanup(() => observer.disconnect());
  return (
    <span
      {...root}
      data-kind={props.kind ?? "jig"}
      data-dense={props.dense === true ? "" : undefined}
      data-mobile-row={props.mobileRow === true ? "" : undefined}
      data-strip={props.strip === true ? "" : undefined}
    >
      <Show when={props.strip !== true} fallback={props.heading}>
        <div class={styles["topLine"]}>
          <div class={styles["leftSide"]}>
            <ImgUi path={`entry/home/search-results/${IMAGES[props.kind ?? "jig"]}`} host={{ class: styles["image"] }} />
            <h2 class={styles["title"]}>
              {TITLES[props.kind ?? "jig"]} <span class={styles["resultsCount"]}>({props.resultsCount ?? 0})</span>
            </h2>
          </div>
          {props.sort}
          <Show when={props.mobileRow === true}>
            <button
              class={styles["returnToStart"]}
              type="button"
              aria-label={STR_RETURN_TO_START}
              disabled={!scrolled.signal()}
              onClick={() => unwrapSome(results).scrollTo({ left: 0, behavior: "smooth" })}
            >
              <FaIcon icon="fa-solid fa-arrow-left-to-line" host={{ "aria-hidden": "true" }} />
            </button>
          </Show>
        </div>
      </Show>
      <div
        class={styles["results"]}
        data-shadow
        ref={(element) => {
          results = element;
          observer.observe(element, { childList: true });
        }}
        onScroll={onScroll}
        onClick={rememberPage}
      >
        {props.children}
        {props.pagination}
      </div>
      <Show when={props.strip !== true}>
        <div class={styles["loadMore"]}>{props.loadMore}</div>
      </Show>
    </span>
  );
}
