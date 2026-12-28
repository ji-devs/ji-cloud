// The design step of the card editors: the theme, and the dialog for a background of one's own.
//
// Owns: components/src/module/_groups/cards/edit/sidebar/step_2/{state,actions}.rs.
// Consumers: ./step-2.tsx, ../sidebar.tsx.
// Cases: ../sidebar.test.tsx.
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import type { MenuTabKind } from "../../../../../../ui/tabs/state";
import { saveJigTheme } from "../../../../../shell/edit/save-jig-theme";
import { dropImageSearch } from "../../../../../systems/image-search/state";
import { createThemeSelector, type ThemeSelector } from "../../../../../systems/theme/state";
import { setTheme } from "../../actions";
import type { CardsBase, CardsRawData } from "../../state";
import type { SidebarState } from "../state";
import { createCustomBackground, type CustomBackgroundState } from "./custom-background/state";

export interface Step2State<RawData extends CardsRawData, Extra> {
  readonly base: CardsBase<RawData, Extra>;
  readonly themeSelector: ThemeSelector;
  /** The open background dialog. */
  readonly customBackground: Mutable<CustomBackgroundState<RawData, Extra> | null>;
  readonly tabKind: Mutable<MenuTabKind | undefined>;
}

export function createStep2<RawData extends CardsRawData, Extra>({ base, tabKind }: SidebarState<RawData, Extra>): Step2State<RawData, Extra> {
  // Nothing has to be chosen here.
  base.canContinue.setNeq(true);
  const themeSelector = createThemeSelector(base.themeId.signal, {
    onChange: (themeId) => {
      setTheme(base, themeId);
      // The module's save was started first and starts in a microtask, so this one waits behind it.
      queueMicrotask(() => void saveJigTheme(base.assetId, themeId));
    },
  });
  return {
    base,
    themeSelector,
    customBackground: createMutable<CustomBackgroundState<RawData, Extra> | null>(null),
    tabKind,
  };
}

export function openCustomBackground<RawData extends CardsRawData, Extra>(state: Step2State<RawData, Extra>): void {
  const onClose = (): void => {
    state.customBackground.set(null);
    dropImageSearch(dialog.images);
    state.tabKind.setNeq(undefined);
  };
  // The dialog and the step held each other (step_2/actions.rs:18-28), so a step left with the dialog open drops neither
  // and the dialog's requests finish; only closing it ends them.
  const dialog = createCustomBackground(state.base, onClose);
  state.customBackground.set(dialog);
  state.tabKind.setNeq("background-image");
}
