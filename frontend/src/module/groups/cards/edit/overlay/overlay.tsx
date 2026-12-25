// The overlay of the card editors: the tooltip that asks for more words.
//
// Owns: components/src/module/_groups/cards/edit/overlay/{dom,state}.rs. The Rust code also has a "delete" tooltip there,
// which nothing sets.
// Consumers: groups/cards/edit/kind/state.ts.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { OverlayContainer } from "../../../../../ui/overlay-container/overlay-container";
import { ListErrorTooltip } from "../../../../../ui/lists/list-error-tooltip";
import type { CardsBase, CardsRawData } from "../state";

export interface OverlayProps<RawData extends CardsRawData, Extra> {
  base: CardsBase<RawData, Extra>;
}

export function Overlay<RawData extends CardsRawData, Extra>(props: OverlayProps<RawData, Extra>): JSX.Element {
  return (
    <OverlayContainer>
      <Show when={props.base.listError.signal()} keyed>
        {(error) => <ListErrorTooltip error={error} />}
      </Show>
    </OverlayContainer>
  );
}
