// The edge of the search bar after a search from the start page.
//
// Legacy behavior: the search moves the bar to another slot (elements/src/entry/home/home/search-section/search-section.ts:122-161).
// Chromium then no longer counts the bar as :focus-within, so its edge turns white (elements/src/core/asset-search-bar/search-bar.ts:25)
// while the field keeps the focus (PB-Q-home-search-edge). It stays white while the focus moves inside the bar, and is right again once the focus
// comes in from outside. Firefox and WebKit keep the edge. Here the bar does not move, so that state is kept by hand.
//
// Consumers: home. Cases: home.test.tsx.
import { createMutable } from "../../../lib/mutable";

const searchBarOf = (target: EventTarget | null): Element | null => (target instanceof Element ? target.closest('[data-slot="search-bar"]') : null);

export interface SearchFocus {
  readonly isLost: () => boolean;
  /** Call it when the bar goes from the tall band to the one with results. */
  readonly onBarMoved: () => void;
  readonly onFocusIn: (event: FocusEvent) => void;
}

export function createSearchFocus(userAgent: string = navigator.userAgent): SearchFocus {
  const lost = createMutable(false);
  return {
    isLost: () => lost.signal(),
    onBarMoved: () => {
      if (userAgent.includes("Chrome/") && searchBarOf(document.activeElement) !== null) lost.set(true);
    },
    onFocusIn: (event) => {
      const bar = searchBarOf(event.target);
      if (lost.get() && bar !== null && searchBarOf(event.relatedTarget) !== bar) lost.set(false);
    },
  };
}
