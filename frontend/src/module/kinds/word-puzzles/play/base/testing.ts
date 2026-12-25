// A Word Puzzles attempt for the tests of the player.
//
// Owns: test helpers only. Consumers: the tests of module/kinds/word-puzzles/play. Cases: none of its own.
import type { WordPuzzlesContent, WordPuzzlesMode, WordPuzzlesPlaySettings, WordLanguage } from "../../../../../contract/index";
import { createMutable } from "../../../../../lib/mutable";
import { createRandom } from "../../../../../lib/random";
import type { InitSource, ModulePlayPhase } from "../../../../shell/play/entry/state";
import { sampleContent } from "../../common/debug";
import type { CrosswordState, Game, WordSearchState } from "./game/state";
import { createBase, type Base } from "./state";

const JIG = "00000000-0000-4000-8000-0000000000a0";

export interface PlayOptions {
  readonly mode?: WordPuzzlesMode;
  readonly language?: WordLanguage;
  readonly settings?: Partial<WordPuzzlesPlaySettings>;
  readonly source?: InitSource;
  readonly phase?: ModulePlayPhase;
  /** Changes the sample before it is played. */
  readonly change?: (content: WordPuzzlesContent) => WordPuzzlesContent;
}

/** The Hanukkah sample: seed 7, eight words. */
export function createTestBase(options: PlayOptions = {}): Base {
  const sample = sampleContent(options.mode ?? "WordSearch", options.language ?? "English");
  const content = { ...sample, play_settings: { ...sample.play_settings, ...options.settings } };
  return createBase(
    {
      assetId: { jigId: JIG },
      moduleId: JIG,
      stableModuleId: JIG,
      asset: { jig: { id: JIG } } as never,
      raw: { content: options.change?.(content) ?? content },
      source: options.source ?? "Load",
      themeId: "Blank",
      playPhase: createMutable<ModulePlayPhase>(options.phase ?? "Playing"),
    },
    createRandom(() => 0),
  );
}

export function gameOf(base: Base): Game {
  const game = base.game.get();
  if (game === undefined) throw new Error("nothing to play");
  return game;
}

export function wordSearchOf({ play }: Game): WordSearchState {
  if (play.kind !== "WordSearch") throw new Error("not a word search");
  return play;
}

export function crosswordOf({ play }: Game): CrosswordState {
  if (play.kind !== "Crossword") throw new Error("not a crossword");
  return play;
}
