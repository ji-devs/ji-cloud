// The results of a search: how many of each type, and one section per type
// (elements/src/entry/home/home/search-results/search-results.ts). Consumers: the playlist editor's picker, home.
// Cases: home-search-results.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import styles from "./home-search-results.module.css";

const STR_WE_FOUND = "We found";
const STR_NONE_FOUND = "Oh snap! We couldn't find any matches";
const STR_FOR = "for";
const STR_AND = "and";
const STR_COMMA = ", ";
const STR_FAILED = "Sorry, the results could not be loaded. Please check your connection and search again.";
const STR_LOADING = "Sifting through our overstocked library...";

type Kind = "jig" | "playlist" | "resource";

const NOUNS: Readonly<Record<Kind, readonly [one: string, many: string]>> = {
  jig: ["JIG", "JIGs"],
  playlist: ["Playlist", "Playlists"],
  resource: ["Resource", "Resources"],
};

export interface HomeSearchResultsProps {
  loading?: boolean | undefined;
  /** The search did not work. */
  failed?: boolean | undefined;
  query?: string | undefined;
  /** Whether only top rated assets were searched. Default true. */
  isRated?: boolean | undefined;
  jigCount?: number | undefined;
  playlistCount?: number | undefined;
  resourceCount?: number | undefined;
  /** The switch over the sections. */
  rated?: JSX.Element;
  /** HomeSearchResultsSection elements. */
  children?: JSX.Element;
  host?: HostProps | undefined;
}

interface Found {
  readonly kind: Kind;
  readonly count: number;
  /** What stands between this type and the one before it. */
  readonly separator: string;
}

function foundTypes(props: HomeSearchResultsProps): readonly Found[] {
  const counts: readonly { kind: Kind; count: number }[] = [
    { kind: "playlist", count: props.playlistCount ?? 0 },
    { kind: "jig", count: props.jigCount ?? 0 },
    { kind: "resource", count: props.resourceCount ?? 0 },
  ];
  const found = counts.filter(({ count }) => count > 0);
  return found.map(({ kind, count }, at) => ({ kind, count, separator: at === 0 ? "" : at === found.length - 1 ? ` ${STR_AND} ` : STR_COMMA }));
}

export function HomeSearchResults(props: HomeSearchResultsProps): JSX.Element {
  const root = hostAttrs("HomeSearchResults", styles["host"], () => props.host);
  let sections: HTMLElement | undefined;
  const scrollToKind = (event: MouseEvent, kind: Kind): void => {
    event.preventDefault();
    sections?.querySelector(`:scope > [data-kind="${kind}"]`)?.scrollIntoView({ behavior: "smooth" });
  };
  const found = (): readonly Found[] => foundTypes(props);
  return (
    <span {...root}>
      <Show when={props.loading !== true} fallback={<h1 class={styles["heading"]}>{STR_LOADING}</h1>}>
        <Show when={found().length > 0} fallback={props.failed === true ? <h1 class={styles["heading"]}>{STR_FAILED}</h1> : <NoneFound query={props.query ?? ""} isRated={props.isRated ?? true} />}>
          <h1 class={styles["heading"]}>
            {`${STR_WE_FOUND} `}
            <For each={found()}>
              {({ kind, count, separator }) => (
                <>
                  <span class={separator === STR_COMMA ? styles["comma"] : undefined}>{separator}</span>
                  <a class={styles["count"]} href={`#${kind}`} onClick={(event) => scrollToKind(event, kind)}>
                    {`${count} ${NOUNS[kind][count === 1 ? 0 : 1]}`}
                  </a>
                </>
              )}
            </For>
            <Show when={(props.query ?? "").trim() !== ""}>
              {` ${STR_FOR} `}
              <span>{`"${props.query}"`}</span>
            </Show>
          </h1>
        </Show>
      </Show>
      <div>
        <div class={styles["rated"]}>{props.rated}</div>
        <div class={styles["sections"]} ref={(element) => { sections = element; }}>
          {props.children}
        </div>
      </div>
      <div class={styles["algolia"]}>
        <a href="https://www.algolia.com/" target="_blank">
          <ImgUi path="search-by-algolia.png" />
        </a>
      </div>
    </span>
  );
}

function NoneFound(props: { query: string; isRated: boolean }): JSX.Element {
  return (
    <h1 class={styles["heading"]}>
      {STR_NONE_FOUND}
      <Show when={props.query.trim() !== ""}>
        {` ${STR_FOR} `}
        <span>{`"${props.query}"`}</span>.
        <Show when={props.isRated}>
          <br />
          Try selecting <strong>All</strong> instead of <strong>Top rated</strong>
        </Show>
      </Show>
    </h1>
  );
}
