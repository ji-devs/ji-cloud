// The background dialog of the card editors: an image search and a colour picker that set the module's background.
//
// Owns: components/src/module/_groups/cards/edit/sidebar/step_2/custom_background/state.rs.
// Consumers: ./custom-background.tsx, ../state.ts.
// Cases: ../../sidebar.test.tsx.
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";
import { createColorSelector, type ColorSelector } from "../../../../../../../ui/color-select/state";
import { createImageSearch, type ImageSearchState } from "../../../../../../systems/image-search/state";
import { setBackground } from "../../../actions";
import type { CardsBase, CardsRawData } from "../../../state";

export const STR_FILL_COLOR = "Fill color";

export interface CustomBackgroundState<RawData extends CardsRawData, Extra> {
  readonly base: CardsBase<RawData, Extra>;
  readonly onClose: () => void;
  readonly colorsOpen: Mutable<boolean>;
  readonly colors: ColorSelector;
  readonly images: ImageSearchState;
}

export function createCustomBackground<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>, onClose: () => void): CustomBackgroundState<RawData, Extra> {
  return {
    base,
    onClose,
    colorsOpen: createMutable(false),
    colors: createColorSelector(base.themeId.signal, null, STR_FILL_COLOR, (color) => setBackground(base, { Color: color })),
    images: createImageSearch(
      { kind: "Background", keepAlive: true },
      { onSelect: (image) => setBackground(base, image === null ? null : { Image: image }) },
    ),
  };
}
