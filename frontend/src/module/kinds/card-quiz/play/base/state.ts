// The state of a Card Quiz play: the module's data, the pairs dealt to it, the report and the game.
//
// Owns: entry/module/card-quiz/play/src/base/state.rs.
// Consumers: base.tsx, ../index.ts and game/. Cases: state.test.ts.
import type {
  Background,
  CardPair,
  CardQuizPlayerSettings,
  CardsMode,
  JigPlaySessionCardQuiz,
  ModuleAssist,
  ModuleAssistUi,
  ModuleId,
  QuestionId,
  StableModuleId,
  ThemeId,
} from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { newJigPlaySessionCardQuiz } from "../../../../../lib/jig-codes";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { random as pageRandom, type Random } from "../../../../../lib/random";
import { dealtPairIndices } from "../../../../groups/cards/play/assess-review";
import type { Phase } from "../../../../groups/cards/play/kind/base/base";
import { DEFAULT_MODULE_CONFIG, setPlayPhase, type InitFromRawArgs, type ModulePlayPhase, type PlayBase } from "../../../../shell/play/entry/state";
import type { RawData } from "../../body";
import { createGame } from "./game/actions";
import type { Game } from "./game/state";

export interface Base extends PlayBase {
  readonly moduleId: ModuleId;
  readonly stableModuleId: StableModuleId;
  readonly mode: CardsMode;
  readonly themeId: ThemeId;
  readonly background: Background | null;
  readonly instructions: ModuleAssist;
  /** Shown when the game is over, before the player moves on. */
  readonly endFeedback: ModuleAssist;
  readonly feedback: Mutable<ModuleAssist | ModuleAssistUi | null>;
  readonly settings: CardQuizPlayerSettings;
  /** Every pair of the module, also those not dealt. */
  readonly rawPairs: readonly CardPair[];
  /** Assess & Review JIGs: the question id of each pair. */
  readonly questionIds: readonly QuestionId[];
  /** Assess & Review JIGs: the pairs dealt to this play (indices into rawPairs), in deal order. */
  readonly dealt: readonly number[] | undefined;
  readonly phase: Mutable<Phase<Game>>;
  readonly playPhase: Mutable<ModulePlayPhase>;
  /** Sent when the game is over. */
  readonly playReport: JigPlaySessionCardQuiz;
}

/** Base::new. */
export function createBase(args: InitFromRawArgs<RawData>, random: Random = pageRandom): Base {
  const { base: content, player_settings } = unwrapJi(args.raw.content);
  const questionIds = content.question_ids ?? [];
  // Differs from matching: entry/module/card-quiz/play/src/base/state.rs:67-72: an Assess & Review JIG plays one round per
  // dealt pair.
  const dealt = dealtPairIndices(questionIds);
  const settings = dealt === undefined ? player_settings : { ...player_settings, n_rounds: dealt.length };
  const { playPhase } = args;
  const phase = createMutable<Phase<Game>>({ kind: "Init" });
  const base: Base = {
    moduleId: args.moduleId,
    stableModuleId: args.stableModuleId,
    mode: content.mode,
    themeId: args.themeId,
    background: content.background,
    instructions: content.instructions,
    endFeedback: content.feedback,
    feedback: createMutable<ModuleAssist | ModuleAssistUi | null>(null),
    settings,
    rawPairs: content.pairs,
    questionIds,
    dealt,
    phase,
    playPhase,
    playReport: newJigPlaySessionCardQuiz(args.stableModuleId),
    getModuleAssist: () => content.instructions,
    handleModuleAssistEnded: (type) => {
      if (type !== "Feedback") return;
      phase.set({ kind: "Ending" });
      setPlayPhase(playPhase, { Ending: "Next" });
    },
    getModuleConfig: () => ({ ...DEFAULT_MODULE_CONFIG, timer: settings.time_limit }),
  };
  // Legacy behavior: entry/module/card-quiz/play/src/base/state.rs:94 (PB-C10-cardquiz-nrounds0): a game without rounds is
  // over inside createGame, and this puts it back on the page: an empty stage stays.
  phase.set({ kind: "Playing", game: createGame(base, random) });
  return base;
}
