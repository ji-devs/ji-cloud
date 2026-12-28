import { expect, it } from "vitest";
import type { WordPuzzlesContent } from "../../../../contract/index";
import { sampleContent } from "../common/debug";
import { otherGames } from "./other-game";

const made = (content: WordPuzzlesContent): WordPuzzlesContent | null | undefined => otherGames({ content })[0]?.make().content;

it("the other game has the same words, the instructions of the teacher, and opens at the content", () => {
  const content = sampleContent("WordSearch", "English");
  content.base.instructions = { ...content.base.instructions, text: "Work in pairs" };
  content.editor_state = { step: "Four", steps_completed: ["One", "Two", "Three", "Four"] };
  const before = structuredClone(content);
  const other = made(content);
  expect(other).toMatchObject({
    mode: "Crossword",
    words: content.words,
    topic: content.topic,
    base: { instructions: { text: "Work in pairs" } },
    editor_state: { step: "One", steps_completed: ["One", "Two", "Three"] },
  });
  expect(content).toEqual(before);
  if (other === null || other === undefined) throw new Error("no content");
  expect(made(other)?.mode).toBe("WordSearch");
});

it("instructions that only repeat the heading of this game do not go to the other", () => {
  const content = sampleContent("WordSearch", "English");
  content.base.instructions = { ...content.base.instructions, text: "Find the Hanukkah words" };
  expect(made(content)?.base.instructions.text).toBeNull();
});

it("Assess & Review has no other game to save", () => {
  expect(otherGames({ content: { ...sampleContent("Crossword", "English"), assess_review: { questions_per_play: 8, ai_mode: null } } })).toEqual([]);
});
