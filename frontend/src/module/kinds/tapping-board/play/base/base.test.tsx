import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { GroupsDesignSticker } from "../../../../../contract/index";
import { defaultModuleAssist } from "../../../../../lib/module-body/body";
import { defaultDesignBaseContent, textFromStr } from "../../../../../lib/module-body/design";
import { mount, stubBrowser, unmountAll } from "../../../../../ui/overlay/testing";
import { TappingBoardView } from "./base";
import { activity, ellipse, shapes } from "./testing";

beforeEach(stubBrowser);
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

const TEXT: GroupsDesignSticker = { Text: textFromStr("Hello") };
const design = defaultDesignBaseContent("Chalkboard");

it("shows the backgrounds, the stickers and the areas", () => {
  mount(() => <TappingBoardView base={activity({ base: { ...design, stickers: [TEXT] }, traces: [ellipse()] })} />);
  const count = (selector: string): number => document.querySelectorAll(selector).length;
  expect([count('[data-testid="board.background"]'), count('[data-testid="board.sticker"]'), shapes().length]).toEqual([1, 1, 1]);
});

it("has the instructions for the student and never the feedback", () => {
  const base = activity({ base: { ...design, instructions: { ...defaultModuleAssist(), text: "Tap" }, feedback: { ...defaultModuleAssist(), text: "Done" } } });
  expect(base.getModuleAssist?.()).toMatchObject({ text: "Tap" });
  expect(JSON.stringify(base)).not.toContain("Done");
});
