// The state of a Flashcards play: the module's data, with only the pairs dealt to it, and the game.
//
// Owns: entry/module/flashcards/play/src/base/state.rs.
// Consumers: base.tsx, ../index.ts and game/. Cases: state.test.ts.
import type {
  Background,
  CardPair,
  CardsMode,
  FlashcardsPlayerSettings,
  ModuleAssist,
  ModuleAssistUi,
  ModuleId,
  StableModuleId,
  ThemeId,
} from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { random as pageRandom, type Random } from "../../../../../lib/random";
import { dealtPairIndices } from "../../../../groups/cards/play/assess-review";
import type { Phase } from "../../../../groups/cards/play/kind/base/base";
import { setPlayPhase, type InitFromRawArgs, type ModulePlayPhase, type PlayBase } from "../../../../shell/play/entry/state";
import type { RawData } from "../../body";
import { createGame, type Game } from "./game/state";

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
  readonly settings: FlashcardsPlayerSettings;
  /** Assess & Review JIGs: only the dealt pairs. */
  readonly rawPairs: readonly CardPair[];
  readonly phase: Mutable<Phase<Game>>;
  readonly playPhase: Mutable<ModulePlayPhase>;
}

/** Base::new. */
export function createBase(args: InitFromRawArgs<RawData>, random: Random = pageRandom): Base {
  const { base: content, player_settings } = unwrapJi(args.raw.content);
  // Assess & Review JIGs: exactly the dealt pairs. An id without a pair is left out.
  const at = dealtPairIndices(content.question_ids ?? [], content.pairs);
  const dealt = at === undefined ? undefined : content.pairs.filter((_pair, index) => at.includes(index));
  const { playPhase } = args;
  const phase = createMutable<Phase<Game>>({ kind: "Init" });
  const end = (): void => {
    phase.set({ kind: "Ending" });
    setPlayPhase(playPhase, { Ending: "Next" });
  };
  const base: Base = {
    moduleId: args.moduleId,
    stableModuleId: args.stableModuleId,
    mode: content.mode,
    themeId: args.themeId,
    background: content.background,
    instructions: content.instructions,
    endFeedback: content.feedback,
    feedback: createMutable<ModuleAssist | ModuleAssistUi | null>(null),
    settings: dealt === undefined ? player_settings : { ...player_settings, view_pairs: dealt.length },
    rawPairs: dealt ?? content.pairs,
    phase,
    playPhase,
    getModuleAssist: () => content.instructions,
    handleModuleAssistEnded: (type) => {
      if (type === "Feedback") end();
    },
    play: () => {
      if (base.rawPairs.length === 0) end();
    },
  };
  if (base.rawPairs.length > 0) phase.set({ kind: "Playing", game: createGame(base, random) });
  return base;
}
