// The switch between all assets and the top rated ones (components/src/asset_search_bar/dom/rated_toggle.rs).
// Consumers: the playlist editor's picker, home. Cases: asset-search-bar.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../lib/listen";
import styles from "./rated-toggle.module.css";
import type { SearchSelected } from "./search-selected";

const STR_RATED = "Top rated";
const STR_ALL = "All";

export interface RatedToggleProps {
  /** Read once. */
  selected: SearchSelected;
  /** The other side was chosen. */
  onSearch: () => void;
  slot?: string | undefined;
}

export function RatedToggle(props: RatedToggleProps): JSX.Element {
  const { ratedOnly } = props.selected;
  const choose = (rated: boolean) =>
    onCapture("click", () => {
      if (ratedOnly.get() === rated) return;
      ratedOnly.set(rated);
      props.onSearch();
    });
  return (
    <div class={styles["host"]} data-slot={props.slot}>
      <div class={styles["indicatorWrapper"]}>
        <div class={[styles["indicator"], { [styles["indicatorAll"] ?? ""]: !ratedOnly.signal() }]} />
      </div>
      <button class={[styles["button"], styles["rated"]]} type="button" ref={choose(true)}>
        {STR_RATED}
      </button>
      <button class={[styles["button"], styles["all"]]} type="button" ref={choose(false)}>
        {STR_ALL}
      </button>
    </div>
  );
}
