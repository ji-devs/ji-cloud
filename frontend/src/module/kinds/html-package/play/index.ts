// The player of a Custom Activity as the play shell takes it.
//
// Consumers: entries/module/html-package/play. Cases: index.test.tsx.
import { HTML_PACKAGE_STEPS } from "../../../../lib/module-body/html-package";
import type { PlayKind } from "../../../shell/play/entry/state";
import { startPlayer } from "../../../shell/play/kind/start";
import { rawDecoder, readEditorState, readField, readModuleAssist, readOption, readString, readThemeId, readUuid } from "../../../shell/play/raw-data";
import { htmlPackageBody, type RawData, type Step } from "../body";
import { createBase, type Base } from "./base/state";
import { HtmlPackageView } from "./base/view";
import { debugSettings } from "./debug";

export const htmlPackagePlay: PlayKind<RawData, null, Step, Base> = {
  kind: "HtmlPackage",
  body: htmlPackageBody,
  createOpts: (assetId, moduleId) => {
    const { data, skipLoadJig } = debugSettings(assetId);
    return { assetId, moduleId, forceRaw: data, skipLoadJig };
  },
  decodeRaw: rawDecoder((value) => ({
    editor_state: readField(value, "editor_state", readEditorState(HTML_PACKAGE_STEPS.list)),
    theme: readField(value, "theme", readThemeId),
    instructions: readField(value, "instructions", readModuleAssist),
    package: readField(value, "package", readOption((item) => ({ id: readField(item, "id", readUuid), name: readField(item, "name", readString) }))),
    upload: readField(value, "upload", readOption(readUuid)),
  })),
  initFromRaw: createBase,
  View: HtmlPackageView,
};

/** The bundle's start. */
export function startHtmlPackagePlay(): Promise<void> {
  return startPlayer(htmlPackagePlay);
}
