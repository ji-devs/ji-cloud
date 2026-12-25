import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { documentFonts } from "../../../../lib/themes";
import { PageBody } from "../../../shell/edit/entry/entry";
import { createEditState } from "../../../shell/edit/entry/state";
import { createStateOpts } from "../../../shell/edit/entry/strategy";
import { fakeApi, JIG_ID, MODULE, settle } from "../../../shell/edit/testing";
import type { RawData } from "../body";
import { sampleContent } from "../common/debug";
import * as debug from "./debug";
import { wordPuzzlesEditStrategy } from "./state";

vi.mock("../../../../lib/audio/mixer");
vi.mock("../../../../lib/screenshot");
vi.mock(import("../../../../lib/themes"), async (original) => ({ ...(await original()), documentFonts: vi.fn() }));

let dispose: (() => void) | undefined;

// createState does it once per page.
beforeAll(() => debug.init(JIG_ID));
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 1920, 1080));
  vi.mocked(documentFonts).mockReturnValue({ loadFonts: () => Promise.resolve(), loadFontsFirst: () => Promise.resolve(), loadAllFonts: () => Promise.resolve() });
  vi.spyOn(window, "postMessage").mockImplementation(() => undefined);
  fakeApi();
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

/** Opens the editor on a module; gives the module as the editor holds it now. */
async function open(raw: RawData): Promise<() => RawData> {
  dispose?.();
  const state = createEditState(wordPuzzlesEditStrategy, { ...createStateOpts<RawData>(JIG_ID, MODULE), forceRaw: raw });
  dispose = render(() => <PageBody state={state} />, document.body);
  flush();
  await settle();
  flush();
  return () => {
    const phase = state.phase.get();
    if (phase.kind !== "Base") throw new Error("the editor is not open");
    return phase.appBase.history.getCurrent();
  };
}
const subtitle = (): string | null | undefined => document.querySelector("[data-subtitle]")?.textContent;

// PB-BH2-word-puzzles-heading.
it("a word search changed to a crossword keeps Word search under the title until the editor is opened again", async () => {
  const current = await open({ content: sampleContent("WordSearch", "English") });
  expect(subtitle()).toContain("Word search");
  [...document.querySelectorAll("button")].find((button) => button.textContent.trim() === "Crossword")?.click();
  flush();
  expect(current().content?.mode).toBe("Crossword");
  expect(subtitle()).toContain("Word search");
  await open(current());
  expect(subtitle()).toContain("Crossword");
});
