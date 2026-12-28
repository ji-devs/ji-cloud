// The state of an Alef-Bet Wheel while it is edited: what is on the wheel, its settings and its instructions.
//
// Consumers: ../state.ts, ./main, ./sidebar. Cases: ../editor.test.tsx.
import type { AlefBetWheelContent, AlefBetWheelPlaySettings, ModuleAssist, WheelLetter, WheelSound, WheelVowel, WheelWord } from "../../../../../contract/index";
import { WHEEL_LETTERS, WHEEL_VOWELS } from "../../../../../lib/module-body/alef-bet-wheel";
import { unwrapJi } from "../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { createContinueNext, type ContinueNext } from "../../../../groups/design/edit/kind/base/continue-next";
import type { BaseExt, BaseInitFromRawArgs } from "../../../../shell/edit/entry/strategy";
import type { HistoryState } from "../../../../shell/edit/history/state";
import { alefBetWheelBody, type Mode, type RawData, type Step } from "../../body";
import type { WheelState } from "../../../../groups/wheel/alef-bet/wheel-state";

export interface Base extends BaseExt<Step> {
  readonly history: HistoryState<RawData>;
  readonly step: Pick<Mutable<Step>, "get" | "signal">;
  readonly mode: Mode;
  /** The chosen ones, in the order of the alef-bet; none chosen means all. */
  readonly letters: Mutable<readonly WheelLetter[]>;
  readonly vowels: Mutable<readonly WheelVowel[]>;
  /** Build the sound: the ones to build. Letter balloons: the letters to find. None means the wheel picks. */
  readonly sounds: Mutable<readonly WheelSound[]>;
  /** Word builder, Word balloons and Picture balloons: the teacher's words, also unfinished ones; none means the starter words. */
  readonly words: Mutable<readonly WheelWord[]>;
  readonly playSettings: Mutable<AlefBetWheelPlaySettings>;
  readonly instructions: Mutable<ModuleAssist>;
  readonly feedback: Mutable<ModuleAssist>;
  /** The wheel on the canvas; undefined while there is none. */
  readonly canvas: Mutable<WheelState | undefined>;
  /** The settings step's next tab. */
  readonly continueNextFn: ContinueNext;
}

export function createBase({ history, step, assetId, moduleId, raw }: BaseInitFromRawArgs<RawData, Step>): Base {
  const content = unwrapJi(raw.content);
  const continueNextFn = createContinueNext();
  return {
    history,
    step,
    mode: content.mode,
    letters: createMutable<readonly WheelLetter[]>(content.letters),
    vowels: createMutable<readonly WheelVowel[]>(content.vowels),
    sounds: createMutable<readonly WheelSound[]>(content.sounds),
    words: createMutable<readonly WheelWord[]>(content.words),
    playSettings: createMutable(content.play_settings),
    instructions: createMutable(content.base.instructions),
    feedback: createMutable(content.base.feedback),
    canvas: createMutable<WheelState | undefined>(undefined),
    continueNextFn,

    allowedStepChange: () => true,
    modeLabel: () => alefBetWheelBody.modes.label(content.mode),
    canContinueNext: () => true,
    continueNext: () => (step.get() === "Two" ? continueNextFn.run() : false),
    getAssetId: () => assetId,
    getModuleId: () => moduleId,
  };
}

/** Changes the content, as a step of the history; `isSmall` saves it without one. */
export function modifyContent({ history }: Base, modify: (content: AlefBetWheelContent) => void, isSmall = false): void {
  const change = ({ content }: RawData): void => {
    if (content !== null) modify(content);
  };
  if (isSmall) history.saveCurrentModify(change);
  else history.pushModify(change);
}

export function setLetters(base: Base, letters: readonly WheelLetter[]): void {
  base.letters.set(letters);
  modifyContent(base, (content) => void (content.letters = [...letters]));
}

export function setVowels(base: Base, vowels: readonly WheelVowel[]): void {
  base.vowels.set(vowels);
  modifyContent(base, (content) => void (content.vowels = [...vowels]));
}

/** `item` in or out of `chosen`. With every one chosen it is the same as none, and saved as that. */
function toggled<T>(all: readonly T[], chosen: readonly T[], item: T): readonly T[] {
  const next = all.filter((each) => chosen.includes(each) !== (each === item));
  return next.length === all.length ? [] : next;
}

export const toggleLetter = (base: Base, letter: WheelLetter): void => setLetters(base, toggled(WHEEL_LETTERS, base.letters.get(), letter));
export const toggleVowel = (base: Base, vowel: WheelVowel): void => setVowels(base, toggled(WHEEL_VOWELS, base.vowels.get(), vowel));

export function setSounds(base: Base, sounds: readonly WheelSound[]): void {
  base.sounds.set(sounds);
  modifyContent(base, (content) => void (content.sounds = [...sounds]));
}

/** `isSmall`: while the teacher types, so that undo does not go letter by letter. */
export function setWords(base: Base, words: readonly WheelWord[], isSmall = false): void {
  base.words.set(words);
  modifyContent(base, (content) => void (content.words = [...words]), isSmall);
}

export function changeWord(base: Base, id: string, change: Partial<WheelWord>, isSmall = false): void {
  setWords(base, base.words.get().map((word) => (word.id === id ? { ...word, ...change } : word)), isSmall);
}

export function updateSettings(base: Base, change: Partial<AlefBetWheelPlaySettings>): void {
  const settings = { ...base.playSettings.get(), ...change };
  base.playSettings.set(settings);
  modifyContent(base, (content) => void (content.play_settings = settings));
}
