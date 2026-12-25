// The button that loads more of a list, as long as there is more. Consumers: member-details, circle-details,
// community-search.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../lib/listen";
import { ButtonRect } from "../../ui/button-rect/button-rect";
import type { Listing } from "./listing";

const STR_SEE_MORE = "See more";

export function SeeMore(props: { listing: Listing<unknown>; class?: string | undefined }): JSX.Element {
  return (
    <Show when={props.listing.shown.signal()?.hasMore === true}>
      <div class={props.class}>
        <ButtonRect color="blue" disabled={props.listing.isLoading()} host={{ ref: onCapture("click", () => props.listing.loadMore()) }}>
          {STR_SEE_MORE}
        </ButtonRect>
      </div>
    </Show>
  );
}
