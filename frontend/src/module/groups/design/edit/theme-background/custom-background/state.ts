// The background dialog of the design editors: an image search for the background or the overlay, and a fill colour.
//
// Owns: components/src/module/_groups/design/edit/theme_background/custom_background/state.rs.
// Consumers: ./custom-background.tsx, ./actions.ts, ../actions.ts.
// Cases: ../theme-background.test.tsx.
import type { Background, Image } from "../../../../../../contract/index";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import { createColorSelector, type ColorSelector } from "../../../../../../ui/color-select/state";
import type { MenuTabKind } from "../../../../../../ui/tabs/state";
import { setLayer } from "../../../../../systems/backgrounds/actions";
import { createImageSearch, type ImageSearchState } from "../../../../../systems/image-search/state";
import type { DesignExt } from "../../design-ext";
import type { ThemeBackgroundState } from "../state";

export const STR_DESIGN_FROM_SCRATCH = "Design from scratch";
export const STR_FILL_COLOR = "Fill color";

export type CustomBackgroundTabKind = Extract<MenuTabKind, "background-image" | "overlay">;

/** A new object is a new tab body with a new search, also when the open tab is clicked. */
export interface CustomBackgroundTab {
  readonly kind: CustomBackgroundTabKind;
  /** Ended by whoever replaces the tab (dropImageSearch). */
  readonly images: ImageSearchState;
}

export interface CustomBackgroundState {
  readonly base: DesignExt;
  readonly onClose: () => void;
  readonly colorsOpen: Mutable<boolean>;
  readonly colors: ColorSelector;
  readonly tab: Mutable<CustomBackgroundTab>;
  readonly tabKind: Mutable<MenuTabKind | undefined>;
}

/** CustomBackground::new. */
export function createCustomBackground({ base, tabKind }: Pick<ThemeBackgroundState, "base" | "tabKind">, onClose: () => void): CustomBackgroundState {
  return {
    base,
    onClose,
    colorsOpen: createMutable(false),
    colors: createColorSelector(base.getTheme().signal, null, STR_FILL_COLOR, (color) => setLayer(base.getBackgrounds(), "One", { Color: color })),
    tab: createMutable(createTab(base, "background-image")),
    tabKind,
  };
}

/** Tab::new. */
export function createTab(base: DesignExt, kind: CustomBackgroundTabKind): CustomBackgroundTab {
  const imageBackground = (image: Image | null): Background | null => (image === null ? null : { Image: image });
  if (kind === "background-image") {
    return {
      kind,
      images: createImageSearch(
        { kind: "Background", tagsPriority: base.getImageTagPriorities(), keepAlive: true },
        { onSelect: (image) => setLayer(base.getBackgrounds(), "One", imageBackground(image)) },
      ),
    };
  }
  return {
    kind,
    // Legacy behavior: custom_background/state.rs:97-100 (PB-Q-shared-board-531, PB-C11-poster-overlay-tags): the mode's
    // image tags are not put first here.
    // Known difference: one search per tab, always. The Rust editor sends the first one twice in about a third of the runs
    // (custom_background/state.rs:96, PB-C10-overlay-double-search).
    images: createImageSearch({ kind: "Overlay", keepAlive: true }, { onSelect: (image) => setLayer(base.getBackgrounds(), "Two", imageBackground(image)) }),
  };
}
