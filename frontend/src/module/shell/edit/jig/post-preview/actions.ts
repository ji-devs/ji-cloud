// What the buttons of the post-preview page do: go on in the JIG editor, or make another module of the same content.
//
// Owns: components/src/module/_common/edit/jig/post_preview/actions.rs.
// Legacy behavior: components/src/module/_common/edit/jig/post_preview/actions.rs:18-28 (PB-Q-base-11): the redirects are for a
// message that could not be posted, which does not happen: a page opened on its own posts to itself.
// Consumers: post-preview.tsx. Cases: post-preview.test.tsx.
import type { Body, JigId, ModuleId, ModuleKind } from "../../../../../contract/index";
import { unwrapJi, unwrapOkJi } from "../../../../../lib/crash";
import { postToAssetEditor, postToJigEditor } from "../../../../../lib/iframe";
import type { BodyExt } from "../../../../../lib/module-body/body";
import { goToUrl, routeToString } from "../../../../../lib/routes";
import { error } from "../../../../../ui/toasts/toasts";
import type { CardsPrint } from "../../entry/strategy";
import { logError, logInfo } from "../../log";
import { printCards as printCardsOf } from "./print/cards";
import { printScreenshot } from "./print/screenshot";
import type { PostPreviewState } from "./state";

const STR_NOT_CREATED = "The new activity could not be made. Please check your connection and try again.";

function goToJig(jigId: JigId, moduleId?: ModuleId): void {
  goToUrl(routeToString({ Asset: { Edit: { Jig: [jigId, moduleId === undefined ? "Landing" : { Module: moduleId }] } } }));
}

/** PostPreview::next: "Add new activity". */
export function next(state: PostPreviewState): void {
  if (postToJigEditor("Next").ok) return;
  logInfo("Couldn't post message to top... redirect!");
  goToJig(state.jigId);
}

/** PostPreview::publish. */
export function publish(state: PostPreviewState): void {
  if (postToAssetEditor("Publish").ok) return;
  logInfo("Couldn't post message to top... redirect!");
  goToJig(state.jigId);
}

/** PostPreview::duplicate_module: this module's content in another kind. */
export function duplicateModule<RawData, Mode, Step>(
  state: PostPreviewState,
  body: BodyExt<RawData, Mode, Step>,
  targetKind: ModuleKind,
  rawData: RawData,
): void {
  createActivity(state, unwrapOkJi(body.convertToBody(rawData, targetKind)));
}

/** Creates a module in the JIG and tells the JIG editor. */
export function createActivity(state: PostPreviewState, targetBody: Body): void {
  const { jigId, loader } = state;
  loader.load(async (run, client) => {
    const created = await run(client.withAuth("module.Create", {}, { jigId, body: targetBody }));
    if (!created.ok) {
      logError("request to create module failed!");
      error(STR_NOT_CREATED);
      return;
    }
    if (postToJigEditor({ AppendModule: created.value }).ok) return;
    logInfo("Couldn't post message to parent... redirect!");
    goToJig(jigId, created.value.id);
  });
}

/** PostPreview::print_cards. */
export function printCards<RawData, Mode, Step>(body: BodyExt<RawData, Mode, Step>, prints: CardsPrint<RawData>, rawData: RawData): void {
  printCardsOf(prints.pairs(rawData), prints.layout, unwrapJi(body.getTheme(rawData)));
}

/** PostPreview::print_design. */
export function printDesign(state: PostPreviewState): void {
  printScreenshot({ jigId: state.jigId }, state.moduleId);
}
