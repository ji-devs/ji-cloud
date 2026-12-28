// The editor of a Custom Activity as the edit shell takes it.
//
// Consumers: entries/module/html-package/edit. Cases: editor.test.tsx.
import type { AssetId, ModuleId } from "../../../../contract/index";
import { initFromRaw, type DesignEditKind } from "../../../groups/design/edit/kind/base/actions";
import { createState as createDesignState } from "../../../groups/design/edit/kind/state";
import type { GenericState } from "../../../shell/edit/entry/state";
import type { ModuleEditStrategy } from "../../../shell/edit/entry/strategy";
import { startEditor } from "../../../shell/edit/kind/start";
import { htmlPackageBody, type RawData, type Step } from "../body";
import { Main, MainBackground } from "./base/main/main";
import { HtmlPackageSidebar } from "./base/sidebar/sidebar";
import { createBase, type Base } from "./base/state";
import * as debug from "./debug";

const KIND: DesignEditKind<RawData, Step, Base> = {
  debugStep: () => debug.settings().step,
  createBase,
  Main,
  MainBackground,
  Sidebar: HtmlPackageSidebar,
};

export const htmlPackageEditStrategy: ModuleEditStrategy<RawData, null, Step, Base> = {
  body: htmlPackageBody,
  initFromRaw: (args) => initFromRaw(KIND, args),
};

export function createState(assetId: AssetId, moduleId: ModuleId): GenericState<RawData, null, Step, Base> {
  return createDesignState(htmlPackageEditStrategy, debug, assetId, moduleId);
}

/** The bundle's start. */
export function startHtmlPackageEdit(): Promise<void> {
  return startEditor({ kind: "HtmlPackage", createState });
}
