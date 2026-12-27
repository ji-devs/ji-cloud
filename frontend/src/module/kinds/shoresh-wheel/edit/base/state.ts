// The state of a Shoresh Wheel while it is edited: its roots, binyanim and tenses, its settings and its instructions.
//
// Consumers: ../state.ts, ./main, ./sidebar. Cases: ../editor.test.tsx.
import type { Binyan, ModuleAssist, ShoreshWheelContent, ShoreshWheelPlaySettings, Tense } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { createContinueNext, type ContinueNext } from "../../../../groups/design/edit/kind/base/continue-next";
import type { BaseExt, BaseInitFromRawArgs } from "../../../../shell/edit/entry/strategy";
import type { HistoryState } from "../../../../shell/edit/history/state";
import { shoreshWheelBody, type Mode, type RawData, type Step } from "../../body";
import { BINYAN_LIST, TENSE_LIST } from "../../verbs/conjugate";
import { ROOTS } from "../../verbs/roots";
import type { VerbWheel } from "../../wheel/state";

export interface Base extends BaseExt<Step> {
  readonly history: HistoryState<RawData>;
  readonly step: Pick<Mutable<Step>, "get" | "signal">;
  readonly mode: Mode;
  /** The chosen ones, in the order of their lists; none chosen means the usual ones of the game. */
  readonly roots: Mutable<readonly string[]>;
  readonly binyanim: Mutable<readonly Binyan[]>;
  readonly tenses: Mutable<readonly Tense[]>;
  readonly playSettings: Mutable<ShoreshWheelPlaySettings>;
  readonly instructions: Mutable<ModuleAssist>;
  readonly feedback: Mutable<ModuleAssist>;
  /** The Shoresh wheel on the canvas; undefined while there is none. */
  readonly canvas: Mutable<VerbWheel | undefined>;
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
    roots: createMutable<readonly string[]>(content.roots),
    binyanim: createMutable<readonly Binyan[]>(content.binyanim),
    tenses: createMutable<readonly Tense[]>(content.tenses),
    playSettings: createMutable(content.play_settings),
    instructions: createMutable(content.base.instructions),
    feedback: createMutable(content.base.feedback),
    canvas: createMutable<VerbWheel | undefined>(undefined),
    continueNextFn,

    allowedStepChange: () => true,
    modeLabel: () => shoreshWheelBody.modes.label(content.mode),
    canContinueNext: () => true,
    continueNext: () => (step.get() === "Two" ? continueNextFn.run() : false),
    getAssetId: () => assetId,
    getModuleId: () => moduleId,
  };
}

/** Changes the content, as a step of the history; `isSmall` saves it without one. */
export function modifyContent({ history }: Base, modify: (content: ShoreshWheelContent) => void, isSmall = false): void {
  const change = ({ content }: RawData): void => {
    if (content !== null) modify(content);
  };
  if (isSmall) history.saveCurrentModify(change);
  else history.pushModify(change);
}

export function setRoots(base: Base, roots: readonly string[]): void {
  base.roots.set(roots);
  modifyContent(base, (content) => void (content.roots = [...roots]));
}

export function setBinyanim(base: Base, binyanim: readonly Binyan[]): void {
  base.binyanim.set(binyanim);
  modifyContent(base, (content) => void (content.binyanim = [...binyanim]));
}

export function setTenses(base: Base, tenses: readonly Tense[]): void {
  base.tenses.set(tenses);
  modifyContent(base, (content) => void (content.tenses = [...tenses]));
}

/** `item` in or out of `chosen`. All of them is a choice too: a game has fewer without one. */
const toggled = <T>(all: readonly T[], chosen: readonly T[], item: T): readonly T[] => all.filter((each) => chosen.includes(each) !== (each === item));

export const toggleRoot = (base: Base, root: string): void => setRoots(base, toggled(ROOTS.map(({ letters }) => letters), base.roots.get(), root));
export const toggleBinyan = (base: Base, binyan: Binyan): void => setBinyanim(base, toggled(BINYAN_LIST, base.binyanim.get(), binyan));
export const toggleTense = (base: Base, tense: Tense): void => setTenses(base, toggled(TENSE_LIST, base.tenses.get(), tense));

export function updateSettings(base: Base, change: Partial<ShoreshWheelPlaySettings>): void {
  const settings = { ...base.playSettings.get(), ...change };
  base.playSettings.set(settings);
  modifyContent(base, (content) => void (content.play_settings = settings));
}
