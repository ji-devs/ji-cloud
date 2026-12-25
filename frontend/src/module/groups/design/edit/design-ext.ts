// What the theme and background step asks of a module's edit state.
//
// Owns: the trait DesignExt (components/src/module/_groups/design/edit/design_ext.rs).
// Consumers: ./theme-background, ./kind; implemented by the base of every design kind and of Word Puzzles.
import type { ThemeId } from "../../../../contract/index";
import type { Mutable } from "../../../../lib/mutable";
import type { Backgrounds } from "../../../systems/backgrounds/state";
import type { ImageTag } from "../../../systems/image-search/tag";

export interface DesignExt {
  getBackgrounds(): Backgrounds;
  getTheme(): Mutable<ThemeId>;
  /** Sets the module's theme and pushes it to the history. */
  setTheme(theme: ThemeId): void;
  /** The tags the image searches put first, for the module's mode; null without content. */
  getImageTagPriorities(): readonly ImageTag[] | null;
}
