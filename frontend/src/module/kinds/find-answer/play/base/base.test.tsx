import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { GroupsDesignSticker, QuestionField } from "../../../../../contract/index";
import { defaultDesignBaseContent, textFromStr } from "../../../../../lib/module-body/design";
import { mount, stubBrowser, unmountAll } from "../../../../../ui/overlay/testing";
import type { ModulePlayPhase } from "../../../../shell/play/entry/state";
import { sprite } from "../../../../systems/stickers/testing";
import { FindAnswerView } from "./base";
import type { Base } from "./state";
import { activity, question, shapes } from "./testing";

beforeEach(stubBrowser);
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

const design = defaultDesignBaseContent("Chalkboard");
const text = (value: string): GroupsDesignSticker => ({ Text: textFromStr(value) });
const count = (selector: string): number => document.querySelectorAll(selector).length;
const shown = (): string[] => [...document.querySelectorAll('[data-testid="board.stickerText"]')].map((element) => element.textContent);

function open(stickers: GroupsDesignSticker[], question_field: QuestionField, phase: ModulePlayPhase = "Init", texts = ["Where?", ""]): Base {
  const base = activity({ base: { ...design, stickers }, questions: texts.map((question_text) => question({ question_text })), question_field }, phase);
  mount(() => <FindAnswerView base={base} />);
  return base;
}

it("shows the backgrounds, every sticker and the areas of the first question", () => {
  open([text("Hello"), { Sprite: sprite() }], { Dynamic: null });
  expect([count('[data-testid="board.background"]'), count('[data-testid="board.sticker"]'), shapes().length, shown()]).toEqual([1, 2, 1, ["Hello"]]);
});

it("empties the question's sticker, and writes each question in it once the activity plays", () => {
  const base = open([text("Board"), text("Here")], { Text: 1 });
  expect(shown()).toEqual(["Board", " "]);
  base.playPhase.set("Playing");
  flush();
  expect(shown()).toEqual(["Board", "Where?"]);
  base.handleNavigation?.("Next");
  flush();
  expect(shown()).toEqual(["Board", " "]);
  base.handleNavigation?.("Previous");
  flush();
  expect(shown()).toEqual(["Board", "Where?"]);
});

it("has the first question in the sticker of an activity that plays at once", () => {
  const { stickerRefs } = open([text("Here")], { Text: 0 }, "Playing");
  expect([shown(), stickerRefs[0]?.measurer?.getTextValue()]).toEqual([["Where?"], "Where?"]);
});

it.each<[string, QuestionField]>([["a picture", { Text: 0 }], ["no sticker", { Text: 3 }]])("crashes when the field of the question is %s and the activity plays", (_what, field) => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const base = open([{ Sprite: sprite() }], field);
  expect(count("panic-message")).toBe(0);
  base.playPhase.set("Playing");
  flush();
  expect(count("panic-message")).toBe(1);
});

it("shows only the board without a question", () => {
  open([text("Hello")], { Dynamic: null }, "Playing", []);
  expect([shown(), count('[data-testid="findAnswer.playing"]')]).toEqual([["Hello"], 0]);
});
