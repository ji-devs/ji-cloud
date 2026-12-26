// The first step of the design editors: the theme, and the dialog for a background of one's own.
//
// Owns: components/src/module/_groups/design/edit/theme_background/state.rs.
// Consumers: ./theme-background.tsx, ./actions.ts, step 1 of every design kind and of Word Puzzles.
// Cases: theme-background.test.tsx.
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { MenuTabKind } from "../../../../../ui/tabs/state";
import type { BaseExt } from "../../../../shell/edit/entry/strategy";
import { saveJigTheme } from "../../../../shell/edit/save-jig-theme";
import { createThemeSelector, type ThemeSelector } from "../../../../systems/theme/state";
import type { DesignExt } from "../design-ext";
import type { CustomBackgroundState } from "./custom-background/state";

/** What the step needs of a module's base. */
export type ThemeBackgroundBase = DesignExt & Pick<BaseExt<never>, "getAssetId">;

export interface ThemeBackgroundState {
  readonly base: ThemeBackgroundBase;
  readonly themeSelector: ThemeSelector;
  /** The open background dialog. */
  readonly customBackground: Mutable<CustomBackgroundState | null>;
  /** The sidebar's open tab, which the shell reads for its header tips. */
  readonly tabKind: Mutable<MenuTabKind | undefined>;
}

/** ThemeBackground::new. */
export function createThemeBackground(base: ThemeBackgroundBase, tabKind: Mutable<MenuTabKind | undefined>): ThemeBackgroundState {
  const themeSelector = createThemeSelector(base.getTheme().signal, {
    onChange: (themeId) => {
      base.setTheme(themeId);
      // The module's save was started first and starts in a microtask, so this one waits behind it.
      queueMicrotask(() => void saveJigTheme(base.getAssetId(), themeId));
    },
  });
  return { base, themeSelector, customBackground: createMutable<CustomBackgroundState | null>(null), tabKind };
}
