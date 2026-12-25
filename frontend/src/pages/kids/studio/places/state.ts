// The two activities with places on a picture. In Listen & Learn, every place says something. In Answer This, every
// question has one right place (frontend/apps/crates/entry/kids/src/kidzone/studio/places.rs).
//
// Consumers: editor.ts, the places' views. Cases: places.test.tsx.
import {
  bodyToBodyByKind,
  findAnswerBody,
  tappingBoardBody,
  type Audio,
  type Body,
  type FindAnswerModuleData,
  type FindAnswerQuestion,
  type Image,
  type TappingBoardModuleData,
} from "../../../../contract/index";
import { findAnswerBodyExt } from "../../../../lib/module-body/find-answer";
import { tappingBoardBodyExt } from "../../../../lib/module-body/tapping-board";
import { trimText } from "../../../../lib/module-body/word-puzzles/domain";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import type { EditorBase } from "../editor-base";
import { area, middle, pictureLayer, readPicture, type Point } from "../scene/geometry";
import { change, type Studio } from "../state";
import { createVoice, isRecorded, type Voice } from "../voice/state";

const STR_NEED_PLACES = "Choose a picture and add places. Every place needs a word or a recording.";
const STR_NEED_PLACES_YOUNG = "Choose a picture and add places. Every place needs a recording.";
const STR_NEED_QUESTIONS = "Choose a picture. Every question needs words or a recording, and a place in the picture.";
const STR_NEED_QUESTIONS_YOUNG = "Choose a picture. Every question needs a recording, and a place in the picture.";

const MIDDLE: Point = [0.5, 0.5];

/** Nothing is Listen & Learn, Questions is Answer This. */
export type Asks = "Nothing" | "Questions";

/** The most places or questions (places.rs:44-49) */
export const MOST: Readonly<Record<Asks, number>> = { Nothing: 8, Questions: 5 };

/** The longest words (places.rs:51-56) */
export const WORD_CHARS: Readonly<Record<Asks, number>> = { Nothing: 40, Questions: 80 };
/** What one of them is called */
export const STR_NAME: Readonly<Record<Asks, string>> = { Nothing: "Place", Questions: "Question" };

/** A place on the picture with what it says, or a question with its right place. */
export interface Place {
  readonly at: Mutable<Point>;
  /** A question starts without one */
  readonly isPlaced: Mutable<boolean>;
  readonly words: Mutable<string>;
  readonly voice: Voice;
}

export interface PlacesEditor extends EditorBase {
  readonly type: "Places";
  readonly asks: Asks;
  readonly picture: Mutable<Image | null>;
  readonly places: Mutable<readonly Place[]>;
  /** The one that was used last. A tap on the picture places this question. */
  readonly chosen: Mutable<Place | null>;
  readonly added: Mutable<number>;
}

function createPlace(at: Point | null, words: string, audio: Audio | null): Place {
  return { at: createMutable(at ?? MIDDLE), isPlaced: createMutable(at !== null), words: createMutable(words), voice: createVoice(audio) };
}

/** A tracked read. */
function isFull(place: Place): boolean {
  const hasWords = trimText(place.words.signal()) !== "";
  const recorded = isRecorded(place.voice);
  return place.isPlaced.signal() && (hasWords || recorded);
}

function withPlaces(asks: Asks, firstPicture: Image | null, saved: readonly Place[]): PlacesEditor {
  const first = asks === "Questions" && saved.length === 0 ? [createPlace(null, "", null)] : saved;
  const picture = createMutable(firstPicture);
  const places = createMutable<readonly Place[]>(first);
  return {
    type: "Places",
    asks,
    picture,
    places,
    chosen: createMutable<Place | null>(first[0] ?? null),
    added: createMutable(0),
    isReady: () => {
      const list = places.signal();
      return picture.signal() !== null && list.length > 0 && list.every(isFull);
    },
    need: (young) => {
      if (asks === "Nothing") return young ? STR_NEED_PLACES_YOUNG : STR_NEED_PLACES;
      return young ? STR_NEED_QUESTIONS_YOUNG : STR_NEED_QUESTIONS;
    },
    write: (_kind, body) => (asks === "Nothing" ? writeBoard(picture.get(), places.get(), body) : writeQuestions(picture.get(), places.get(), body)),
  };
}

export function newPlaces(asks: Asks): PlacesEditor {
  return withPlaces(asks, null, []);
}

export function openBoard({ content }: TappingBoardModuleData): PlacesEditor | undefined {
  if (content === null) return undefined;
  const places = content.traces.map((trace) => createPlace(middle(trace), trace.text ?? "", trace.audio));
  return withPlaces("Nothing", readPicture(content.base.backgrounds), places);
}

export function openQuestions({ content }: FindAnswerModuleData): PlacesEditor | undefined {
  if (content === null) return undefined;
  const places = content.questions.map(({ traces, question_text, question_audio }) => {
    const [trace] = traces;
    return createPlace(trace === undefined ? null : middle(trace), question_text, question_audio);
  });
  return withPlaces("Questions", readPicture(content.base.backgrounds), places);
}

function savedBoard(body: Body | null): TappingBoardModuleData {
  const value = body === null ? undefined : bodyToBodyByKind(body);
  if (value?.kind === "TappingBoard" && value.data.content !== null) return structuredClone(value.data);
  const data = tappingBoardBodyExt.newWithModeAndTheme("Scene", "Jigzi");
  // Shows where the places are, and goes on when all were tapped
  if (data.content !== null) data.content.play_settings = { hint: "Highlight", next: "SelectAll" };
  return data;
}

function writeBoard(picture: Image | null, places: readonly Place[], body: Body | null): Body | undefined {
  const data = savedBoard(body);
  const { content } = data;
  if (content === null) return undefined;
  content.base.backgrounds.layer_1 = pictureLayer(picture);
  content.base.stickers = [];
  content.traces = places.map((place) => {
    const words = trimText(place.words.get());
    return { ...area(place.at.get(), "Regular"), text: words === "" ? null : words, audio: place.voice.audio.get() };
  });
  return tappingBoardBody(data);
}

function savedQuestions(body: Body | null): FindAnswerModuleData {
  const value = body === null ? undefined : bodyToBodyByKind(body);
  if (value?.kind === "FindAnswer" && value.data.content !== null) return structuredClone(value.data);
  return findAnswerBodyExt.newWithModeAndTheme("Scene", "Jigzi");
}

function writeQuestions(picture: Image | null, places: readonly Place[], body: Body | null): Body | undefined {
  const data = savedQuestions(body);
  const { content } = data;
  if (content === null) return undefined;
  content.base.backgrounds.layer_1 = pictureLayer(picture);
  // The player shows each question above the picture
  content.base.stickers = [];
  content.question_field = { Dynamic: null };
  content.questions = places.map(
    (place, index): FindAnswerQuestion => ({
      title: `${STR_NAME.Questions} ${index + 1}`,
      question_text: trimText(place.words.get()),
      question_audio: place.voice.audio.get(),
      incorrect_audio: null,
      correct_audio: null,
      traces: place.isPlaced.get() ? [area(place.at.get(), "Correct")] : [],
    }),
  );
  return findAnswerBody(data);
}

export function addPlace(editor: PlacesEditor, studio: Studio, at: Point | null): void {
  if (editor.places.get().length >= MOST[editor.asks]) return;
  const place = createPlace(at, "", null);
  editor.chosen.set(place);
  editor.places.set([...editor.places.get(), place]);
  editor.added.set(editor.added.get() + 1);
  change(studio);
}

/** A tap on the picture, next to the places. */
export function tapPicture(editor: PlacesEditor, studio: Studio, at: Point): void {
  if (editor.asks === "Nothing") {
    addPlace(editor, studio, at);
    return;
  }
  const question = editor.chosen.get();
  if (question === null) return;
  question.at.set(at);
  question.isPlaced.set(true);
  change(studio);
}

export function removePlace(editor: PlacesEditor, studio: Studio, place: Place): void {
  const left = editor.places.get().filter((other) => other !== place);
  editor.places.set(left);
  editor.chosen.set(left[0] ?? null);
  change(studio);
}
