// Writing the words of a puzzle, and what they make
// (frontend/apps/crates/entry/kids/src/kidzone/studio/puzzle.rs:176-230,312-375).
//
// Consumer: editor-view.tsx. Cases: puzzle.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { WordPuzzlesMode } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import { MAX_CLUE_CHARS } from "../../../../lib/module-body/word-puzzles/domain";
import { MIN_WORDS } from "../../../../lib/module-body/word-puzzles/validation";
import { emitted, routedMemo } from "../../../../lib/routed";
import { Icon } from "../../kidzone/icon";
import styles from "../../kidzone/styles.module.css";
import { focusNew } from "../fields";
import type { Studio } from "../state";
import { StudioKeys } from "../studio-keys";
import { TypedInput } from "../typed-input";
import { PuzzlePreview } from "./puzzle-preview";
import { addWord, changePuzzle, chooseMode, MOST_WORDS, removeWord, WORD_CHARS, wordError, type PuzzleEditor, type Word } from "./state";

const STR_KIND = "Kind of puzzle";
const STR_WORD_SEARCH = "Word search";
const STR_CROSSWORD = "Crossword";
const STR_TIP_WORD_SEARCH = "Write 4 to 10 words to hide, all in one language.";
const STR_TIP_CROSSWORD = "Write 4 to 10 words, all in one language, and a clue for each.";
const STR_WORD = "Word";
const STR_CLUE = "Clue";
const STR_ADD = "Add a word";

const MODES: readonly (readonly [mode: WordPuzzlesMode, label: string])[] = [
  ["WordSearch", STR_WORD_SEARCH],
  ["Crossword", STR_CROSSWORD],
];

interface PuzzleViewProps {
  /** Both are read once. */
  editor: PuzzleEditor;
  studio: Studio;
}

export function PuzzleView(props: PuzzleViewProps): JSX.Element {
  const { editor, studio } = props;
  const isCrossword = (): boolean => editor.mode.signal() === "Crossword";
  const list = focusNew(editor.added);
  // Boxed: numbers change when one is removed, so every change makes all of them, and the
  // button that adds one, anew.
  const shown = routedMemo(() => ({ words: editor.words.signal() }));
  return (
    <div class={styles["editor"]}>
      <div class={styles["choices"]} role="group" aria-label={STR_KIND}>
        <For each={MODES}>
          {([mode, label]) => (
            <button class={styles["choice"]} type="button" aria-pressed={editor.mode.signal() === mode ? "true" : "false"} ref={onCapture("click", () => chooseMode(editor, studio, mode))}>
              {label}
            </button>
          )}
        </For>
      </div>
      <p class={styles["tip"]}>{isCrossword() ? STR_TIP_CROSSWORD : STR_TIP_WORD_SEARCH}</p>
      <ol class={[styles["rows"], styles["words"], isCrossword() ? styles["withClues"] : undefined]} ref={list}>
        <Show when={emitted(shown)} keyed>
          {({ words }) => words.map((word, index) => <WordRow editor={editor} studio={studio} word={word} number={index + 1} />)}
        </Show>
      </ol>
      <Show when={emitted(shown)} keyed>
        {({ words }) =>
          words.length < MOST_WORDS && (
            <button class={styles["textButton"]} type="button" ref={onCapture("click", () => addWord(editor, studio))}>
              <Icon name="fa-solid fa-plus" />
              {STR_ADD}
            </button>
          )
        }
      </Show>
      <StudioKeys />
      <PuzzlePreview made={editor.made.signal()} />
    </div>
  );
}

function WordRow(props: PuzzleViewProps & { word: Word; number: number }): JSX.Element {
  const { editor, studio, word, number } = props;
  const onChange = (): void => changePuzzle(editor, studio);
  // A clue's box is made anew when the kind of puzzle is.
  return (
    <li>
      <TypedInput class={styles["box"]} slot="box" text={word.text} onChange={onChange} maxLength={WORD_CHARS} label={`${STR_WORD} ${number}`} placeholder={STR_WORD} />
      {editor.mode.signal() === "Crossword" && (
        <TypedInput class={styles["box"]} slot="box" text={word.clue} onChange={onChange} maxLength={MAX_CLUE_CHARS} label={`${STR_CLUE} ${number}`} placeholder={STR_CLUE} />
      )}
      <button
        class={styles["remove"]}
        type="button"
        aria-label={`Remove word ${number}`}
        disabled={editor.words.signal().length <= MIN_WORDS}
        ref={onCapture("click", () => removeWord(editor, studio, word))}
      >
        <Icon name="fa-regular fa-trash-can" />
      </button>
      <p class={[styles["tip"], styles["wrong"]]}>{wordError(editor.made.signal(), word.id)}</p>
    </li>
  );
}
