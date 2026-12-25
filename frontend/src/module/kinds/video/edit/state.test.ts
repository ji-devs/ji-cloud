import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fakeApi, settle } from "../../../shell/edit/testing";
import { ImageTag } from "../../../systems/image-search/tag";
import { setLayer } from "../../../systems/backgrounds/actions";
import { addEmbed, deleteIndex } from "../../../systems/stickers/actions";

vi.mock("../../../../lib/audio/mixer");
vi.mock("../../../../lib/screenshot");

const NIL = "00000000-0000-0000-0000-000000000000";
const OTHER = "00000000-0000-4000-8000-0000000000a0";

beforeEach(() => {
  // The debug settings are set once per page.
  vi.resetModules();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  history.replaceState(null, "", "/");
  vi.unstubAllGlobals();
});

async function openFixture() {
  history.replaceState(null, "", `/module/video/edit/jig/${NIL}/${NIL}`);
  const requests = fakeApi();
  const { createState } = await import("./state");
  const state = createState({ jigId: NIL }, NIL);
  await settle();
  const phase = state.phase.get();
  if (phase.kind !== "Base") throw new Error(`the phase is ${phase.kind}`);
  return { createState, requests, base: phase.appBase.base, step: phase.appBase.step };
}

it("makes the module of the nil id itself, without a sticker, and saves nothing", async () => {
  const { requests, base, step } = await openFixture();
  expect([step.get(), base.themeId.get(), base.stickers.list.get(), base.history.getCurrent().content?.mode]).toEqual(["One", "Chalkboard", [], "Introduction"]);
  addEmbed(base.stickers, { Quizlet: { url: "1" } });
  await settle();
  expect(base.history.getCurrent().content?.base.stickers).toHaveLength(1);
  expect(requests.filter((request) => request.method !== "GET")).toEqual([]);
});

it("opens the settings only with an embed, and the preview always", async () => {
  const { base } = await openFixture();
  const steps = () => (["One", "Two", "Three", "Four"] as const).filter((to) => base.allowedStepChange("Two", to));
  expect(steps()).toEqual(["One", "Two", "Four"]);
  addEmbed(base.stickers, { Quizlet: { url: "1" } });
  expect(steps()).toEqual(["One", "Two", "Three", "Four"]);
  deleteIndex(base.stickers, 0);
  expect(steps()).toEqual(["One", "Two", "Four"]);
});

it("runs what the open step does with Continue in the second and third step only", async () => {
  const { base, step } = await openFixture();
  const run = vi.fn(() => true);
  base.continueNextFn.set(run);
  const handled = (["One", "Two", "Three", "Four"] as const).map((open) => {
    step.set(open);
    return base.continueNext();
  });
  expect(handled).toEqual([false, true, true, false]);
  expect(run).toHaveBeenCalledTimes(2);
});

it("gives the image searches the tags of the mode, and saves the theme", async () => {
  const { base } = await openFixture();
  base.history.pushModify(({ content }) => {
    if (content !== null) content.mode = "Song";
  });
  expect(base.getImageTagPriorities()).toEqual([ImageTag.Music]);
  base.setTheme("HappyBrush");
  expect([base.themeId.get(), base.history.getCurrent().content?.base.theme]).toEqual(["HappyBrush", "HappyBrush"]);
});

it("crashes on a second module in the same page", async () => {
  const { createState } = await openFixture();
  expect(() => createState({ jigId: NIL }, NIL)).toThrow();
});

it("leaves every other module alone, and offers no print", async () => {
  const debug = await import("./debug");
  debug.init({ jigId: OTHER });
  expect(debug.settings()).toEqual({ data: undefined, step: undefined, skipSave: false, skipLoadJig: false, contentTab: undefined });
  const { videoEditStrategy } = await import("./state");
  expect(videoEditStrategy.prints).toBeUndefined();
});

it("saves a new background", async () => {
  const { base } = await openFixture();
  setLayer(base.backgrounds, "One", { Color: null });
  expect(base.history.getCurrent().content?.base.backgrounds).toEqual({ layer_1: { Color: null }, layer_2: null });
});

it("puts a new text of the text editor on the board, saves what is typed and ends the typing when the focus leaves", async () => {
  const { base } = await openFixture();
  const { onNewText, onChange, onBlur } = base.textEditor.callbacks;
  const saved = () => base.history.getCurrent().content?.base.stickers;
  onNewText?.("{}");
  expect(saved()).toMatchObject([{ Text: { value: "{}" } }]);
  onChange?.("[]");
  expect(saved()).toMatchObject([{ Text: { value: "[]" } }]);
  const [text] = base.stickers.list.get();
  if (text?.kind !== "Text") throw new Error("no text");
  text.text.isEditing.set(true);
  onBlur?.();
  expect(text.text.isEditing.get()).toBe(false);
});
