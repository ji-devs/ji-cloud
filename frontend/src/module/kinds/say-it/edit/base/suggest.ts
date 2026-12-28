// Words and sentences that the AI suggests for what the teacher describes. They choose which ones to add.
//
// The API answers a request without a description before anything else and at no cost: 501 where suggestions are not
// configured or hidden, and then the editor has no sign of them.
// Consumers: ./state.ts, ./sidebar. Cases: ../editor.test.tsx.
import type { SayItItem, SayItPronunciation, SayItUnit, SuggestedSaying, WordLanguage } from "../../../../../contract/index";
import { api } from "../../../../../lib/api";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { languageOf } from "../../common/texts";
import type { Base } from "./state";

/** MAX_DESCRIPTION_CHARS of shared/rust/src/domain/say_it.rs */
export const MAX_DESCRIPTION = 200;
/** How many each request asks for: MAX_SUGGESTIONS of the same file is 10. */
const COUNT = 8;
/** The most texts that a request can name as those not to suggest again (MAX_EXCLUDE in backend/api). */
const MAX_EXCLUDE = 100;
const NOT_CONFIGURED = 501;
const RATE_LIMITED = 429;
const BAD_REQUEST = 400;

export interface Idea extends SuggestedSaying {
  readonly isChosen: boolean;
}

export type SuggestStatus = "idle" | "loading" | "none" | "rate-limited" | "failed";

export interface Suggest {
  readonly isAvailable: Mutable<boolean>;
  /** In place of the words, in the sidebar. */
  readonly isOpen: Mutable<boolean>;
  readonly description: Mutable<string>;
  readonly language: Mutable<WordLanguage>;
  readonly ideas: Mutable<readonly Idea[]>;
  readonly status: Mutable<SuggestStatus>;
  /** Counts the requests: only the answer to the last one is used. */
  run: number;
}

/** The probe's answer: undo and redo make the editor again over the same history. */
const answers = new WeakMap<Base["history"], boolean>();

export const isWritten = ({ text }: { readonly text: string }): boolean => text.trim() !== "";

export function createSuggest(history: Base["history"], items: readonly SayItItem[]): Suggest {
  const written = items.filter(isWritten);
  return {
    isAvailable: createMutable(answers.get(history) ?? false),
    isOpen: createMutable(false),
    description: createMutable(""),
    language: createMutable(written.length > 0 && written.every(({ text }) => languageOf(text) === "English") ? "English" : "Hebrew"),
    ideas: createMutable<readonly Idea[]>([]),
    status: createMutable<SuggestStatus>("idle"),
    run: 0,
  };
}

interface Asked {
  readonly description: string;
  readonly language: WordLanguage;
  readonly unit: SayItUnit;
  readonly pronunciation: SayItPronunciation;
  readonly exclude: readonly string[];
}

const ask = (asked: Asked) => api.withAuthStatus("say_it.SuggestSayings", {}, { ...asked, count: COUNT, exclude: [...asked.exclude] });

/** Finds out once whether there are suggestions. */
export async function probe({ history, suggest, unit, pronunciation }: Base): Promise<void> {
  if (answers.has(history)) return;
  const { status } = await ask({ description: "", language: "English", unit: unit.get(), pronunciation: pronunciation.get(), exclude: [] });
  // Any other answer, such as none, says nothing: off now, and asked again when the teacher comes back to the step.
  if (status !== BAD_REQUEST && status !== NOT_CONFIGURED) return;
  answers.set(history, status === BAD_REQUEST);
  suggest.isAvailable.set(status === BAD_REQUEST);
}

/** Another description or language is another list. */
export function changeWish({ suggest }: Base, change: { readonly description?: string; readonly language?: WordLanguage }): void {
  if (change.description !== undefined) suggest.description.set(change.description);
  if (change.language !== undefined && change.language !== suggest.language.get()) {
    suggest.language.set(change.language);
    forgetIdeas(suggest);
  }
}

/** Also for another pronunciation: the ideas say how each is said in the one before. */
export function forgetIdeas(suggest: Suggest): void {
  suggest.run += 1;
  suggest.ideas.set([]);
  suggest.status.set("idle");
}

/** `isMore`: more ideas of the same kind, under those there are. */
export async function askForIdeas(base: Base, isMore = false): Promise<void> {
  const { suggest, unit, pronunciation, items } = base;
  const description = suggest.description.get().trim();
  if (description === "" || suggest.status.get() === "loading") return;
  if (!isMore) forgetIdeas(suggest);
  suggest.run += 1;
  const { run } = suggest;
  suggest.status.set("loading");
  const before = suggest.ideas.get();
  const exclude = [...items.get().filter(isWritten), ...before].map(({ text }) => text).slice(-MAX_EXCLUDE);
  const { result, status } = await ask({ description, language: suggest.language.get(), unit: unit.get(), pronunciation: pronunciation.get(), exclude });
  if (suggest.run !== run) return;
  if (!result.ok) {
    suggest.status.set(status === RATE_LIMITED ? "rate-limited" : "failed");
    return;
  }
  // None is chosen by itself: the teacher is the one who knows what fits.
  suggest.ideas.set([...before, ...result.value.sayings.map((saying) => ({ ...saying, isChosen: false }))]);
  suggest.status.set(result.value.sayings.length === 0 ? "none" : "idle");
}

export function toggleIdea({ suggest }: Base, at: number): void {
  suggest.ideas.update((ideas) => ideas.map((idea, place) => (place === at ? { ...idea, isChosen: !idea.isChosen } : idea)));
}
