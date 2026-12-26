import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { EmbedHost } from "../../../../../../../../contract/index";
import { createMutable } from "../../../../../../../../lib/mutable";
import { get, hasComponent, mount, stubBrowser, unmountAll } from "../../../../../../../../ui/overlay/testing";
import { addEmbed } from "../../../../../../../systems/stickers/actions";
import type { EmbedSticker } from "../../../../../../../systems/stickers/state";
import { createTestBase } from "../../../../testing";
import { createSidebarState } from "../state";
import { createStep1 } from "../step-1/state";
import { Step1EmbedVideo } from "../step-1/step-1-embed-video";
import { createStep3 } from "./state-embed-video";
import { Step3EmbedVideo } from "./step-3-embed-video";

vi.mock("../../../../../../../../lib/audio/mixer");

beforeEach(stubBrowser);
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

function setup(host?: EmbedHost) {
  const { base: design, saves, saved } = createTestBase();
  if (host !== undefined) addEmbed(design.stickers, host);
  const sticker = design.stickers.list.get().at(-1);
  const base = { ...design, canContinue: createMutable(false), embed: createMutable<EmbedSticker | null>(sticker?.kind === "Embed" ? sticker.embed : null) };
  return { base, sidebar: createSidebarState(base), saves, saved };
}
const next = (run: () => boolean): boolean => {
  const handled = run();
  flush();
  return handled;
};

it("goes from the settings of the embed to the instructions with Continue, and then lets the shell go on", () => {
  const { base, sidebar } = setup({ Vimeo: { url: "123456789", start_at: null, end_at: null, captions: false, muted: false, autoplay: false, done_action: null } });
  mount(() => <Step3EmbedVideo state={createStep3(sidebar, "content")} />);
  expect([base.canContinue.get(), sidebar.tabKind.get()]).toEqual([true, "play-settings"]);
  expect(document.body.textContent).toContain("No settings for Vimeo");
  expect(next(base.continueNextFn.run)).toBe(true);
  expect([sidebar.tabKind.get(), hasComponent("InstructionsEditor")]).toEqual(["instructions", true]);
  // Or the Hebrew controls above the text would be cut off.
  expect(get('[data-component="ModuleSidebarBody"]', HTMLElement).style.overflow).toBe("inherit");
  expect(next(base.continueNextFn.run)).toBe(false);
});

it("asks for an embed when there is none", () => {
  const { sidebar } = setup();
  mount(() => <Step3EmbedVideo state={createStep3(sidebar, "content")} />);
  expect(document.body.textContent).toContain("Please select an embed in step 2 before editing settings");
});

it("saves typed instructions at once, and makes one undo step of them at the end", () => {
  const { base, sidebar, saved } = setup();
  mount(() => <Step3EmbedVideo state={createStep3(sidebar, "content")} />);
  next(base.continueNextFn.run);
  const area = get("textarea", HTMLTextAreaElement);
  area.value = "Watch";
  area.dispatchEvent(new Event("input", { bubbles: true }));
  flush();
  expect([saved()?.instructions.text, base.history.undoable()]).toEqual(["Watch", false]);
  area.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
  expect([base.history.getCurrent().content?.base.instructions.text, base.history.undoable()]).toEqual(["Watch", true]);
});

it("turns Continue on again in the first step, which has nothing to do with it itself", () => {
  const { base, sidebar } = setup();
  base.continueNextFn.set(() => true);
  mount(() => <Step1EmbedVideo state={createStep1(sidebar)} />);
  expect([base.canContinue.get(), base.continueNextFn.run()]).toEqual([true, false]);
  expect(document.querySelectorAll('[data-testid="theme.option"]').length).toBeGreaterThan(0);
});
