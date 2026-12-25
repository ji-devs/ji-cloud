// The Word Puzzles module's body functions as the editor shell and the player take them.
//
// Owns: the names the kind uses for its body types, and its BodyExt, built from lib/module-body/word-puzzles
// (shared/rust/src/domain/module/body/word_puzzles.rs).
// Consumers: module/kinds/word-puzzles/edit, module/kinds/word-puzzles/play.
// Cases: body.test.ts, edit/corpus.test.ts, lib/module-body/module-body.test.ts.
import type {
  Clue,
  WordItem,
  WordPuzzlesContent,
  WordPuzzlesMode,
  WordPuzzlesModuleData,
  WordPuzzlesPlaySettings,
  WordPuzzlesStep,
  WordSearchLayout,
} from "../../../contract/index";
import type { BodyExt } from "../../../lib/module-body/body";
import { defaultWordPuzzlesPlaySettings, wordPuzzlesBodyExt } from "../../../lib/module-body/word-puzzles";
import { defaultClue } from "../../../lib/module-body/word-puzzles/domain";

export type RawData = WordPuzzlesModuleData;
export type Mode = WordPuzzlesMode;
export type Step = WordPuzzlesStep;

/** What a save can leave out: the fields with #[serde(default)] (word_puzzles.rs:140-470). */
type SavedClue = Partial<Clue>;
type SavedWord = Pick<WordItem, "id" | "text"> & Partial<Omit<WordItem, "id" | "text" | "clue">> & { readonly clue?: SavedClue };
type SavedLayout = Omit<WordSearchLayout, "grid_size"> & Partial<Pick<WordSearchLayout, "grid_size">>;
type SavedContent = Pick<WordPuzzlesContent, "base" | "editor_state" | "mode"> & {
  readonly topic?: Partial<WordPuzzlesContent["topic"]>;
  readonly words?: readonly SavedWord[];
  readonly word_search?: SavedLayout | null;
  readonly crossword?: WordPuzzlesContent["crossword"];
  readonly play_settings?: Partial<Omit<WordPuzzlesPlaySettings, "directions">> & { readonly directions?: Partial<WordPuzzlesPlaySettings["directions"]> };
  readonly assess_review?: { readonly questions_per_play: number; readonly ai_mode?: Mode | null } | null;
};

const readWord = (word: SavedWord): WordItem => ({
  id: word.id,
  text: word.text,
  origin: word.origin ?? "Teacher",
  image: word.image ?? null,
  audio: word.audio ?? null,
  clue: { ...defaultClue(), ...word.clue },
});

/** Content as serde reads it: every absent field with a default gets it. The API fills those of `base` (its feedback). */
export function readSavedContent(saved: SavedContent): WordPuzzlesContent {
  const { word_search: layout, assess_review: bank } = saved;
  const settings = defaultWordPuzzlesPlaySettings();
  return {
    base: saved.base,
    editor_state: saved.editor_state,
    mode: saved.mode,
    topic: { text: "", age: "Ages7To9", language: "English", ...saved.topic },
    words: (saved.words ?? []).map(readWord),
    word_search: layout === undefined || layout === null ? null : { ...layout, grid_size: layout.grid_size ?? "Auto" },
    crossword: saved.crossword ?? null,
    play_settings: { ...settings, ...saved.play_settings, directions: { ...settings.directions, ...saved.play_settings?.directions } },
    ...(bank === undefined || bank === null ? {} : { assess_review: { questions_per_play: bank.questions_per_play, ai_mode: bank.ai_mode ?? null } }),
  };
}

/** BodyExt, BodyConvert and TryFrom<Body> of word_puzzles::ModuleData. */
export const wordPuzzlesBody: BodyExt<RawData, Mode, Step> = {
  ...wordPuzzlesBodyExt,
  tryFromBody: (body) => {
    const read = wordPuzzlesBodyExt.tryFromBody(body);
    return !read.ok || read.value.content === null ? read : { ok: true, value: { content: readSavedContent(read.value.content) } };
  },
};
