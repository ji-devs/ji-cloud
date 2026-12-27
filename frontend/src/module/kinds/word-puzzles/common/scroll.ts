// Scrolls a list to one of its items, and nothing around the list. Element.scrollIntoView also scrolls the page and the
// stage, which have no scrollbar to bring them back with.
//
// Consumers: edit/base/sidebar/wp-panel-section.tsx, play/base/game/wp-clue-panel.tsx. Cases: scroll.test.ts.

/** The closest element around `item` that scrolls up and down. */
function scrollerOf(item: Element): Element | undefined {
  for (let at = item.parentElement; at !== null; at = at.parentElement) {
    if (["auto", "scroll"].includes(getComputedStyle(at).overflowY)) return at;
  }
  return undefined;
}

/** "start": the item goes to the top, as far as it can. "nearest": only as far as it takes to have it in sight. */
export function scrollInList(item: Element, to: "start" | "nearest"): void {
  const list = scrollerOf(item);
  if (list === undefined) return;
  const [place, view] = [item.getBoundingClientRect(), list.getBoundingClientRect()];
  if (to === "start" || place.top < view.top) list.scrollBy({ top: place.top - view.top });
  else if (place.bottom > view.bottom) list.scrollBy({ top: place.bottom - view.bottom });
}
