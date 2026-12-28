// A part of the back of a card that opens and closes; closed it shows its first line
// (elements/src/entry/home/home/search-results/search-result-details.ts).
//
// Consumers: home-search-result, flippable-asset-card. Cases: flippable-asset-card.test.tsx.
import type { JSX } from "@solidjs/web";
import { createMutable } from "../../../lib/mutable";
import { ButtonEmpty } from "../../../ui/button-empty/button-empty";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../../../ui/host";
import styles from "./home-search-result-details.module.css";

export interface HomeSearchResultDetailsProps {
  /** Whether it starts open. Read once. */
  open?: boolean | undefined;
  /** Roots carry `data-slot="title"` (h4), "text" (p) or "items" (div). */
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function HomeSearchResultDetails(props: HomeSearchResultDetailsProps): JSX.Element {
  const root = hostAttrs("HomeSearchResultDetails", styles["host"], () => props.host);
  const open = createMutable(props.open ?? false);
  const toggle = (): void => void open.update((isOpen) => !isOpen);
  // Its text can be selected and its links followed: open, only the title and the arrow close it.
  const onContentClick = (event: MouseEvent): void => {
    if (!open.get() || (event.target instanceof Element && event.target.closest('[data-slot="title"]') !== null)) toggle();
  };
  return (
    <span {...root} data-open={open.signal() ? "" : undefined}>
      <div class={styles["content"]} onClick={onContentClick}>
        {props.children}
      </div>
      <ButtonEmpty host={{ class: styles["button"], onClick: toggle }}>
        <FaIcon icon="fa-regular fa-chevron-right" host={{ class: styles["collapseIcon"] }} />
      </ButtonEmpty>
    </span>
  );
}
