// A click on a picture or text sticker, and the HTML of a text (entry/module/legacy/play/src/base/design/sticker/image/
// {actions,dom}.rs). Consumers: image.tsx, ../../../base.tsx (parseHtml). Cases: image.test.tsx.
import { unwrapJi } from "../../../../../../../lib/crash";
import type { StageClick, StageClickContinuation } from "../../../actions";
import { playClipNextTick } from "../../../audio/actions";
import { designMediaUrl } from "../../../state";
import { isClickOn } from "../helpers";
import type { ImagePlayer } from "./state";

/** A hidden sticker takes clicks too, so one that toggles always comes back. The sound plays with each click that does something. */
export function handleClick({ base, controller }: ImagePlayer, click: StageClick): StageClickContinuation {
  if (!isClickOn(controller.element, click) || !controller.isInteractive) return "KeepGoing";
  const { hideToggle, hidden, audioFilename } = controller;
  const isToggled = hideToggle !== undefined && (!controller.hasToggledOnce || hideToggle === "always");
  if (isToggled) hidden.set(!hidden.get());
  controller.hasToggledOnce = true;
  const isSounding = audioFilename !== undefined && (isToggled || !hidden.get());
  if (isSounding) playClipNextTick(base.audio, designMediaUrl(base, audioFilename));
  return isToggled || isSounding ? "Stop" : "KeepGoing";
}

/** The first element of the HTML, whose sizes in px follow the stage; none is a crash. */
export function parseHtml(html: string): Element {
  const { body } = new DOMParser().parseFromString(html, "text/html");
  for (const element of body.querySelectorAll("[style]")) element.setAttribute("style", (element.getAttribute("style") ?? "").replaceAll("px", "rem"));
  return unwrapJi(body.firstElementChild);
}
