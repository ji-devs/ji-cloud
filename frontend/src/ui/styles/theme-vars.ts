// Writes the per-theme CSS custom properties on <html> when a module page's bundle starts.
//
// Owns: applying lib/themes themeRootVars to the document root's inline style. setRootVars
// (frontend/elements/src/_themes/themes.ts:70-173) runs on import (:213); the import closure of the elements bundles
// puts it in every module/<kind>/edit and module/<kind>/play bundle (via _bundles/_sub-bundles/module/edit.ts:1 and
// play.ts:1), module/legacy/play and the template-only legacy/play, and in no other page. module/legacy/edit is the
// exception among module pages: its bundle is a stub (_bundles/module/legacy/edit/imports.ts:1) and never sets them,
// so its entry must not call this. The global tokens stay in tokens.css; these names are --theme-<id>-<part> and are
// not defined anywhere else.
// External contract: module CSS (cards, text, design) reads these names; the values are byte-equal to
// contract/wire/fixtures/theme-root-vars.json, captured from the legacy stack.
// Consumers: the module editor and player shells (not module/legacy/edit), once at bundle start.
// Cases: theme-vars.test.ts; the module cases.
import { themeRootVars } from "../../lib/themes";

/** The part of CSSStyleDeclaration this needs. */
export type StyleTarget = { setProperty(name: string, value: string): void };

/** Sets every theme's properties on `style` (default: document.documentElement.style), in setRootVars order. */
export function applyThemeRootVars(style: StyleTarget = document.documentElement.style): void {
  for (const [name, value] of themeRootVars()) style.setProperty(name, value);
}
