// The state of a Matching play: the module's pairs, the pairs dealt to an Assess & Review play, and the report.
//
// Owns: entry/module/matching/play/src/base/state.rs. The game starts while the base is made.
// Consumers: ../index.ts and everything below game/. Cases: state.test.ts.
import type { Background, CardPair, CardsMode, JigPlaySessionMatchingCard, MatchingPlayerSettings, ModuleAssist, ModuleAssistUi, QuestionId, StableModuleId, ThemeId } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { random as pageRandom, type Random } from "../../../../../lib/random";
import { dealtPairIndices } from "../../../../groups/cards/play/assess-review";
import type { CardsGameBase, Phase } from "../../../../groups/cards/play/kind/base/base";
import { DEFAULT_MODULE_CONFIG, setPlayPhase, type InitFromRawArgs, type PlayBase } from "../../../../shell/play/entry/state";
import type { RawData } from "../../body";
import { createGame } from "./game/actions";
import type { Game } from "./game/state";

/** One round of the report: the tries of its pairs, by their index in the module. */
export type RoundReport = Map<number, JigPlaySessionMatchingCard>;

export interface Base extends PlayBase, CardsGameBase<Game> {
  readonly mode: CardsMode;
  readonly themeId: ThemeId;
  readonly background: Background | null;
  readonly instructions: ModuleAssist;
  /** Shown when the game is over, before the player moves on. */
  readonly endFeedback: ModuleAssist;
  readonly feedback: Mutable<ModuleAssist | ModuleAssistUi | null>;
  readonly settings: MatchingPlayerSettings;
  readonly rawPairs: readonly CardPair[];
  /** Assess & Review JIGs: the question id of each pair. */
  readonly questionIds: readonly QuestionId[];
  /** The rounds of a dealt play that are still to come (indices into the pairs); undefined without a deal. */
  readonly dealtGroups: number[][] | undefined;
  readonly phase: Mutable<Phase<Game>>;
  readonly random: Random;
  readonly playReport: { readonly stable_module_id: StableModuleId; readonly rounds: RoundReport[] };
}

/**
 * The dealt pairs in groups of `nChoices`, one group a round, in the order of the deal. A pair left alone at the end gets
 * company from the round before.
 * Legacy behavior: entry/module/matching/play/src/base/state.rs:72-81 (PB-Q-matching-37): with one card a round that
 * empties the round before, and an empty round cannot be finished.
 */
export function groupDealtPairs(dealt: readonly number[], nChoices: number): number[][] {
  const size = Math.max(nChoices, 1);
  const groups: number[][] = [];
  for (let at = 0; at < dealt.length; at += size) groups.push(dealt.slice(at, at + size));
  const last = groups.at(-1);
  if (groups.length > 1 && last?.length === 1) {
    const moved = groups.at(-2)?.pop();
    if (moved !== undefined) last.unshift(moved);
  }
  return groups;
}

/** Base::new. */
export function createBase(args: InitFromRawArgs<RawData>, random: Random = pageRandom): Base {
  const { base: content, player_settings } = unwrapJi(args.raw.content);
  const { moduleId, stableModuleId, playPhase, themeId } = args;
  const questionIds = content.question_ids ?? [];
  const dealt = dealtPairIndices(questionIds);
  const dealtGroups = dealt === undefined ? undefined : groupDealtPairs(dealt, player_settings.n_choices);
  const settings = dealtGroups === undefined ? player_settings : { ...player_settings, n_rounds: dealtGroups.length };
  const phase = createMutable<Phase<Game>>({ kind: "Init" });

  const base: Base = {
    moduleId,
    stableModuleId,
    playPhase,
    themeId,
    mode: content.mode,
    background: content.background,
    instructions: content.instructions,
    endFeedback: content.feedback,
    feedback: createMutable<ModuleAssist | ModuleAssistUi | null>(null),
    settings,
    rawPairs: content.pairs,
    questionIds,
    dealtGroups,
    phase,
    random,
    playReport: { stable_module_id: stableModuleId, rounds: [] },
    getModuleAssist: () => content.instructions,
    handleModuleAssistEnded: (type) => {
      if (type !== "Feedback") return;
      phase.set({ kind: "Ending" });
      setPlayPhase(playPhase, { Ending: "Next" });
    },
    getModuleConfig: () => ({ ...DEFAULT_MODULE_CONFIG, timer: settings.time_limit }),
  };
  // Legacy behavior: entry/module/matching/play/src/base/state.rs:105 (PB-C10-matching-nrounds0): a play without rounds is
  // over before this line, which then puts an empty board on the page for good.
  phase.set({ kind: "Playing", game: createGame(base) });
  return base;
}
