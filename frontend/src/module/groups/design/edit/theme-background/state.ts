// The first step of the design editors: the theme, and the dialog for a background of one's own.
//
// Owns: components/src/module/_groups/design/edit/theme_background/state.rs.
// Consumers: ./theme-background.tsx, ./actions.ts, step 1 of every design kind and of Word Puzzles.
// Cases: theme-background.test.tsx.
import type { ThemeId } from "../../../../../contract/index";
import { api } from "../../../../../lib/api";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { MenuTabKind } from "../../../../../ui/tabs/state";
import type { BaseExt } from "../../../../shell/edit/entry/strategy";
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
      queueMicrotask(() => void saveJigTheme(base, themeId));
    },
  });
  return { base, themeSelector, customBackground: createMutable<CustomBackgroundState | null>(null), tabKind };
}

/**
 * Legacy behavior: components/src/module/_groups/design/edit/theme_background/state.rs:43-54 (PB-Q-shared-board-119,
 * PB-Q-base-13, PB-C10-cover-debug-theme): the module's theme also becomes the JIG's, on every choice and also in the debug
 * editor; undo does not change it back, and a failure is not shown. The two saves run side by side, so the server can answer
 * one of them with a 500 (PB-C10-theme-save-deadlock). Only a JIG has a theme.
 */
async function saveJigTheme(base: ThemeBackgroundBase, theme: ThemeId): Promise<void> {
  const assetId = base.getAssetId();
  if ("jigId" in assetId) await api.withAuth("jig.UpdateDraftData", { jig_id: assetId.jigId }, { theme });
}
