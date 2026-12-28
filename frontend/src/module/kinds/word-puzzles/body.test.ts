import { expect, it } from "vitest";
import { sampleContent } from "./common/debug";
import { readSavedContent } from "./body";

const { base, editor_state, mode, words } = sampleContent("Crossword", "English");
const [word] = words;
if (word === undefined) throw new Error("the sample has words");
const FOUND = { base, editor_state, mode };

it("fills every absent field of the content", () => {
  const read = readSavedContent({ ...FOUND, words: [{ id: word.id, text: "Oil" }] });
  expect(read).toEqual({
    ...FOUND,
    topic: { text: "", age: "Ages7To9", language: "English" },
    words: [{ id: word.id, text: "Oil", origin: "Teacher", image: null, audio: null, clue: { text: "", origin: "Teacher", image: null, audio: null } }],
    word_search: null,
    crossword: null,
    play_settings: {
      directions: { across: true, down: true, diagonal: true, backwards: false },
      word_list_shows: "Words",
      timer: "Off",
      hints: true,
      play_word_sound: true,
      show_score: true,
      crossword_input: "Keyboard",
      check_answers: "AtTheEnd",
    },
  });
});

it("fills the absent directions beside the saved ones", () => {
  const read = readSavedContent({ ...FOUND, play_settings: { hints: false, directions: { down: false, backwards: true } } });
  expect(read.play_settings).toMatchObject({ hints: false, show_score: true, directions: { across: true, down: false, diagonal: true, backwards: true } });
});
