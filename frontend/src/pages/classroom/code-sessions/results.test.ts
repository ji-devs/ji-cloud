import { expect, it } from "vitest";
import {
  cardQuizBody,
  dragDropBody,
  findAnswerBody,
  matchingBody,
  wordPuzzlesBody,
  type Body,
  type CardContent,
  type CardPair,
  type FindAnswerQuestion,
  type Image,
  type JigPlaySessionModule,
  type TracingContent,
} from "../../../contract/index";
import { defaultCardQuizPlayerSettings } from "../../../lib/module-body/card-quiz";
import { newCardsBaseContent } from "../../../lib/module-body/cards";
import { defaultBackgrounds, defaultDesignBaseContent, defaultText } from "../../../lib/module-body/design";
import { defaultDragDropContent } from "../../../lib/module-body/drag-drop";
import { defaultFindAnswerPlaySettings } from "../../../lib/module-body/find-answer";
import { defaultMatchingPlayerSettings } from "../../../lib/module-body/matching";
import { makeModuleResponse, stableId } from "../testing";
import { sessionResults, type ResultBlock } from "./results";

const stable_module_id = stableId(0);
const image: Image = { id: "00000000-0000-4000-8000-0000000000c1", lib: "User", kind: "png" };
const pair = (card_content: CardContent): CardPair => [{ audio: null, card_content }, { audio: null, card_content: { Text: "back" } }];
const base = { ...newCardsBaseContent(), pairs: [pair({ Text: "dog" }), pair({ Image: image }), pair({ Image: null })] };
const results = (body: Body, session: JigPlaySessionModule): readonly ResultBlock[] => sessionResults(makeModuleResponse(0, body), session);
const finished = (value: string): object => ({ label: "Times finished ", value });
const tries = (value: string): object => ({ label: "Tries ", value });

it("shows the front of each card of a Matching round, and ? for a card that is gone", () => {
  const body = matchingBody({ content: { base, player_settings: defaultMatchingPlayerSettings() } });
  const rounds = [{ 1: { failed_tries: 2 }, 0: { failed_tries: 0 } }, { 2: { failed_tries: 0 }, 9: { failed_tries: 1 } }];
  expect(results(body, { Matching: { stable_module_id, rounds } })).toEqual([
    { round: 1, items: [{ answer: { kind: "paragraph", text: "dog" }, figures: [tries("1")] }, { answer: { kind: "image", image }, figures: [tries("3")] }] },
    { round: 2, items: [{ answer: { kind: "empty" }, figures: [tries("1")] }, { answer: { kind: "text", text: "?" }, figures: [tries("2")] }] },
  ]);
});

it("shows the card of each Multiple Choice round", () => {
  const body = cardQuizBody({ content: { base, player_settings: defaultCardQuizPlayerSettings() } });
  expect(results(body, { CardQuiz: { stable_module_id, rounds: [{ card_index: 1, failed_tries: 0 }, { card_index: 0, failed_tries: 1 }] } })).toEqual([
    { round: 1, items: [{ answer: { kind: "image", image }, figures: [tries("1")] }] },
    { round: 2, items: [{ answer: { kind: "paragraph", text: "dog" }, figures: [tries("2")] }] },
  ]);
});

it("shows the text of a Drag & Drop sticker, without its rich text, and ? for a text that cannot be read", () => {
  const value = JSON.stringify({ version: "0.1.0", content: [{ children: [{ text: "one " }, { text: "two" }] }, { children: [{ text: "three" }] }] });
  const bodyOf = (text: string): Body =>
    dragDropBody({ content: { ...defaultDragDropContent(), backgrounds: defaultBackgrounds(), items: [{ kind: "Static", sticker: { Text: { ...defaultText(), value: text } } }] } });
  const session: JigPlaySessionModule = { DragDrop: { stable_module_id, items: { 0: { failed_tries: 0 }, 4: { failed_tries: 1 } } } };
  expect(results(bodyOf(value), session)).toEqual([
    { items: [{ answer: { kind: "text", text: "one two three" }, figures: [tries("1")] }] },
    { items: [{ answer: { kind: "text", text: "?" }, figures: [tries("2")] }] },
  ]);
  expect(results(bodyOf("plain"), session)[0]?.items[0]?.answer).toEqual({ kind: "text", text: "?" });
});

it("shows the questions of Answer This by their place", () => {
  const question = (question_text: string): FindAnswerQuestion => ({ title: "Title", question_text, question_audio: null, incorrect_audio: null, correct_audio: null, traces: [] });
  const body = findAnswerBody({
    content: {
      base: defaultDesignBaseContent(),
      editor_state: { step: "One", steps_completed: [] },
      mode: "Map",
      questions: [question("Where?")],
      question_field: { Dynamic: null },
      play_settings: defaultFindAnswerPlaySettings(),
    },
  });
  expect(results(body, { FindAnswer: { stable_module_id, items: [{ failed_tries: 0 }, { failed_tries: 0 }] } })).toEqual([
    { items: [{ answer: { kind: "text", text: "Where?" }, figures: [tries("1")] }] },
    { items: [{ answer: { kind: "text", text: "?" }, figures: [tries("1")] }] },
  ]);
});

it("shows the best score and the how often each item of Tracing was finished, by the item's id", () => {
  const items = [{ id: "b", label: "ב" }, { id: "a", label: "א" }] as TracingContent["items"];
  const body: Body = { tracing: { content: { items } as TracingContent } };
  const session: JigPlaySessionModule = {
    Tracing: { stable_module_id, items: [{ item_id: "a", best_score: 80, tries: 2 }, { item_id: "gone", best_score: null, tries: 0 }] },
  };
  expect(results(body, session)).toEqual([
    { items: [{ answer: { kind: "label", text: "א" }, figures: [{ label: "Best ", value: "80%" }, finished("2")] }] },
    { items: [{ answer: { kind: "label", text: "?" }, figures: [{ label: "Best ", value: "—" }, finished("0")] }] },
  ]);
  expect(results({ tracing: { content: null } }, session).flatMap(({ items: shown }) => shown.map(({ answer }) => answer))).toEqual([{ kind: "label", text: "?" }, { kind: "label", text: "?" }]);
});

it("shows the best attempt of Word Puzzles, also when the activity has no content", () => {
  const session: JigPlaySessionModule = { WordPuzzles: { stable_module_id, best_score: null, words_total: 6, best_words_found: 4, hints_used_on_best: 1, best_words: [] } };
  expect(results(wordPuzzlesBody({ content: null }), session)).toEqual([
    { items: [{ figures: [{ label: "Best ", value: "—" }, { label: "Words ", value: "4 / 6" }, { label: "Hints ", value: "1" }] }] },
  ]);
});

it("shows what a wheel asked, with the points and the mistakes, for both wheels", () => {
  const items = [{ label: "\u05d1\u05bc\u05b8 · ba", points: 2, max_points: 2, mistakes: 0 }, { label: "\u05d2\u05b4 · gi", points: 1, max_points: 2, mistakes: 1 }];
  const session: JigPlaySessionModule = { Wheel: { stable_module_id, items } };
  const shown = [
    { items: [{ answer: { kind: "lines", lines: ["\u05d1\u05bc\u05b8", "ba"] }, figures: [{ label: "Points ", value: "2 / 2" }] }] },
    { items: [{ answer: { kind: "lines", lines: ["\u05d2\u05b4", "gi"] }, figures: [{ label: "Points ", value: "1 / 2" }, { label: "Mistakes ", value: "1" }] }] },
  ];
  expect([results({ alefBetWheel: { content: null } }, session), results({ shoreshWheel: { content: null } }, session), sessionResults(undefined, session)]).toEqual([shown, shown, shown]);
  expect(results(wordPuzzlesBody({ content: null }), session)).toEqual([]);
});

it("shows what became of each artifact of a dig, with the names it had then, and the empty squares", () => {
  const find = (name: string, uncovered: boolean, collected: boolean, heard_to_end: boolean | null) => ({ artifact_id: name, name, uncovered, collected, heard_to_end });
  const finds = [find("Scarab", true, true, true), find("חותם", true, false, false), find("Coin", true, true, null), find("Lamp", false, false, false)];
  const session: JigPlaySessionModule = { DigSite: { stable_module_id, finds, empty_squares: 3 } };
  const heard = (value: string): object => ({ label: "Heard the recording ", value });
  const shown = (text: string, ...figures: object[]): object => ({ items: [{ answer: { kind: "label", text }, figures }] });
  expect(results({ digSite: { content: null } }, session)).toEqual([
    shown("Scarab", { label: "", value: "Collected" }, heard("Yes")),
    shown("חותם", { label: "", value: "Dug up, not collected" }, heard("No")),
    shown("Coin", { label: "", value: "Collected" }),
    shown("Lamp", { label: "", value: "Not found" }),
    { items: [{ figures: [{ label: "Empty squares dug ", value: "3" }] }] },
  ]);
  expect(results(wordPuzzlesBody({ content: null }), session)).toEqual([]);
});

it("shows the best score of each thing to say, with the text it had then, or that it couldn't be checked", () => {
  const item = (text: string, best_score: number | null, tries: number, skipped = false) => ({ item_id: text, text, best_score, tries, skipped });
  const items = [item("שָׁלוֹם", 82, 2), item("Good morning", null, 0), item("תּוֹדָה", null, 0, true)];
  const session: JigPlaySessionModule = { SayIt: { stable_module_id, counts_in_score: true, items } };
  const shown = (text: string, ...figures: object[]): object => ({ items: [{ answer: { kind: "label", text }, figures }] });
  expect(results({ sayIt: { content: null } }, session)).toEqual([
    shown("שָׁלוֹם", { label: "Best ", value: "82%" }, { label: "Tries ", value: "2" }),
    shown("Good morning", { label: "Best ", value: "—" }, { label: "Tries ", value: "0" }),
    shown("תּוֹדָה", { label: "", value: "Skipped: it couldn't be checked" }),
  ]);
  expect(results(wordPuzzlesBody({ content: null }), session)).toEqual([]);
});

it("shows nothing for a session of another kind, and ? without content or without the activity", () => {
  const session: JigPlaySessionModule = { CardQuiz: { stable_module_id, rounds: [] } };
  expect(results(matchingBody({ content: null }), session)).toEqual([]);
  const played: JigPlaySessionModule = { CardQuiz: { stable_module_id, rounds: [{ card_index: 0, failed_tries: 0 }] } };
  const unknown = [{ round: 1, items: [{ answer: { kind: "text", text: "?" }, figures: [tries("1")] }] }];
  expect(results(cardQuizBody({ content: null }), played)).toEqual(unknown);
  expect(sessionResults(undefined, played)).toEqual(unknown);
});
