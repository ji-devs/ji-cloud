// Starts the bundle of a module editor.
//
// Owns: main_js of every entry/module/<kind>/edit/src/lib.rs. Consumers: module/kinds/<kind>/edit. Cases: router.test.tsx.
import { render } from "@solidjs/web";
import { unwrapSome } from "../../../../lib/crash";
import { init } from "../../../../lib/init";
import { CrashBoundary } from "../../../../ui/crash-boundary";
import { loadFontAwesome } from "../../../../ui/fa-icon/fa-icon";
import { applyThemeRootVars } from "../../../../ui/styles/theme-vars";
import type { BaseExt } from "../entry/strategy";
import { EditRouter, type EditRouterProps } from "./router";

/** `beforeInit` is what a kind's main_js did before utils::init (the card kinds: groups::cards::edit::config::init). */
export async function startEditor<RawData, Mode, Step, Base extends BaseExt<Step>>(
  editor: EditRouterProps<RawData, Mode, Step, Base>,
  beforeInit?: () => void,
): Promise<void> {
  loadFontAwesome();
  // Not for module/legacy/edit: its bundle never set them (ui/styles/theme-vars.ts).
  applyThemeRootVars();
  beforeInit?.();
  await init();
  render(
    () => (
      <CrashBoundary>
        <EditRouter kind={editor.kind} createState={editor.createState} />
      </CrashBoundary>
    ),
    unwrapSome(document.getElementById("root")),
  );
}
