// A click on a picture or text sticker, and the HTML of a text (entry/module/legacy/play/src/base/design/sticker/image/
// {actions,dom}.rs). Consumers: image.tsx, ../../../base.tsx (parseHtml). Cases: image.test.tsx.
import { unwrapJi } from "../../../../../../../lib/crash";
import type { StageClick, StageClickContinuation } from "../../../actions";
import { playClipNextTick } from "../../../audio/actions";
import { designMediaUrl } from "../../../state";
import { isClickOn } from "../helpers";
import type { ImagePlayer } from "./state";

// Legacy behavior: entry/module/legacy/play/src/base/design/sticker/image/actions.rs:11-23 (PB-Q-legacy-24): a hidden sticker takes clicks too, so one that toggles always
// comes back.
export function handleClick({ base, controller }: ImagePlayer, click: StageClick): StageClickContinuation {
  if (!isClickOn(controller.element, click) || !controller.isInteractive) return "KeepGoing";
  const { hideToggle, hidden, audioFilename } = controller;
  const isToggled = hideToggle !== undefined && (!controller.hasToggledOnce || hideToggle === "always");
  if (isToggled) hidden.set(!hidden.get());
  controller.hasToggledOnce = true;
  // Legacy behavior: entry/module/legacy/play/src/base/design/sticker/image/actions.rs:40-53 (PB-Q-legacy-01): the sound belongs to the toggle, also to hiding; a sticker with a
  // sound and no toggle shows the pointer and stays silent.
  if (isToggled && audioFilename !== undefined) playClipNextTick(base.audio, designMediaUrl(base, audioFilename));
  return isToggled ? "Stop" : "KeepGoing";
}

/** The first element of the HTML; none is a crash. */
// Legacy behavior: entry/module/legacy/play/src/base/design/sticker/image/dom.rs:106 (PB-Q-legacy-21): every "px" becomes "rem", in the text that is read too.
export function parseHtml(html: string): Element {
  const { body } = new DOMParser().parseFromString(html.replaceAll("px", "rem"), "text/html");
  return unwrapJi(body.firstElementChild);
}
