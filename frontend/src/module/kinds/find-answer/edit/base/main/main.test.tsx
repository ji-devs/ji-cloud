import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { FindAnswerContent, FindAnswerStep } from "../../../../../../contract/index";
import { defaultDesignBaseContent, textFromStr } from "../../../../../../lib/module-body/design";
import { getResizeInfo, setResizeInfo } from "../../../../../../lib/stage";
import { get, mount, stubBrowser, unmountAll } from "../../../../../../ui/overlay/testing";
import { moveBackward, selectIndex } from "../../../../../systems/stickers/actions";
import { sprite } from "../../../../../systems/stickers/testing";
import { ellipse, question, shapes } from "../../../play/base/testing";
import { createTracePhase, LAYOUT } from "../state";
import { createTestBase } from "../testing";
import { Main } from "./main";

beforeEach(() => {
  stubBrowser();
  setResizeInfo({ ...getResizeInfo(), width: 1000, height: 1000, scale: 0.5 });
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

const STICKERS = { base: { ...defaultDesignBaseContent("Chalkboard"), stickers: [{ Text: textFromStr("One") }, { Text: textFromStr("Two") }, { Sprite: sprite() }] } };
const DYNAMIC = { question_field: { Dynamic: null } };

function open(content: Partial<FindAnswerContent>, step: FindAnswerStep = "Three") {
  const test = createTestBase({ ...STICKERS, ...content }, step);
  mount(() => <Main base={test.base} />);
  const choose = (index: number): void => {
    selectIndex(test.base.stickers, index);
    flush();
  };
  const marks = (): (readonly [boolean, boolean])[] =>
    test.base.stickers.list.get().flatMap((sticker) => (sticker.kind === "Text" ? [[sticker.text.highlight.get(), sticker.text.canDelete.get()] as const] : []));
  return { ...test, choose, marks };
}
const texts = ({ base }: ReturnType<typeof open>): (string | null)[] => base.questions.get().map(({ questionText }) => questionText.get());

it("has the design grid and the stickers, and the areas over them while they are traced", () => {
  const { base } = open({ ...DYNAMIC, questions: [question({ traces: [ellipse(), ellipse()] })] });
  expect(get('[data-testid="findAnswer.grid"]', HTMLElement).dataset["path"]).toBe("jig/play/design-grid-jig.svg");
  const seen = (): number[] => [document.querySelectorAll('[data-testid="board.sticker"]').length, shapes().length];
  expect(seen()).toEqual([3, 0]);
  base.currentQuestion.set(0);
  base.phase.set(createTracePhase(base, "Correct"));
  flush();
  expect(seen()).toEqual([3, 2]);
  base.phase.set(LAYOUT);
  flush();
  expect(seen()).toEqual([3, 0]);
});

it("marks the sticker of the question, which cannot be deleted, and gives the mark to the one that takes its place", () => {
  const { base, marks } = open({ question_field: { Text: 0 } });
  expect(marks()).toEqual([[true, false], [false, true]]);
  base.questionField.set({ Text: 1 });
  flush();
  expect(marks()).toEqual([[false, true], [true, false]]);
});

it("keeps the sticker of the question on top, once the stickers are changed", () => {
  const { base, saves, choose } = open({ question_field: { Text: 0 } });
  expect(saves).toEqual([]);
  choose(2);
  moveBackward(base.stickers, 2);
  flush();
  expect([base.questionField.get(), base.stickers.selectedIndex.get(), base.stickers.list.get().map(({ kind }) => kind)]).toEqual([{ Text: 2 }, 0, ["Sprite", "Text", "Text"]]);
});

it("makes the first question when its sticker is selected in the third step, and opens it", () => {
  const test = open({ question_field: { Text: 1 } });
  test.choose(0);
  expect(texts(test)).toEqual([]);
  test.choose(1);
  expect([texts(test), test.base.currentQuestion.get(), test.last()?.questions[0]?.question_text]).toEqual([[null], 0, ""]);
  test.choose(1);
  expect(texts(test)).toEqual([null]);
});

it("makes no question in another step", () => {
  const test = open({ question_field: { Text: 1 } }, "Two");
  test.choose(1);
  test.step.set("Three");
  flush();
  expect(texts(test)).toEqual([]);
  // Selecting it again does.
  test.choose(1);
  expect(texts(test)).toEqual([null]);
});
