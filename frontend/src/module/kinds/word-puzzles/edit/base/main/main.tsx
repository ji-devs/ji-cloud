// The canvas of the editor: the puzzle as it is now, over the theme's background. The preview step has none.
//
// Owns: entry/module/word-puzzles/edit/src/base/main/{state,dom}.rs. Consumers: ../init.ts.
// Cases: main.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { GridSize, WordPuzzlesMode } from "../../../../../../contract/index";
import { onCapture } from "../../../../../../lib/listen";
import { emitted, routedEffect, routedMemo } from "../../../../../../lib/routed";
import { Backgrounds } from "../../../../../systems/backgrounds/backgrounds";
import type { Step } from "../../../body";
import { isRtlLanguage } from "../../../../../../lib/module-body/word-puzzles/domain";
import { autoSize, gridWords, wasEnlarged } from "../../../../../systems/word-puzzles/word-search";
import { WpCrosswordGrid } from "../../../components/wp-crossword-grid";
import { WpWordSearchGrid } from "../../../components/wp-word-search-grid";
import { loadHebrewFont } from "../../../../../../lib/hebrew-font";
import { EDIT_CW_CELL, EDIT_WS_CELL, HEBREW_FONT } from "../../../config";
import {
  STR_AR_CAPTION,
  STR_AR_EMPTY,
  STR_CW_CAPTION,
  STR_ENLARGED,
  STR_EXAMPLE_PREFIX,
  STR_REARRANGE,
  STR_SHUFFLE,
  STR_WS_CAPTION,
  STR_WS_CAPTION_FRESH,
} from "../../strings";
import { setGridSize, shuffle } from "../actions";
import { drawnWords, type Base } from "../state";
import styles from "./main.module.css";
import { allLines, answerSquares, emptyMessage, examples, type Example } from "./view-model";
import { WpEditCanvas } from "./wp-edit-canvas";
import { WpGridSize } from "./wp-grid-size";
import { WpPillButton } from "./wp-pill-button";

const STR_WORD_SEARCH_PREVIEW = "Word search preview";
const STR_CROSSWORD_PREVIEW = "Crossword preview";

const FIXED_SIZES: Readonly<Record<string, GridSize>> = { 8: { Fixed: 8 }, 10: { Fixed: 10 }, 12: { Fixed: 12 } };

export interface MainProps {
  /** Read once. */
  readonly base: Base;
}

interface CanvasProps extends MainProps {
  /** Read once. */
  readonly step: Step;
}

export function Main(props: MainProps): JSX.Element {
  const base = untrack(() => props.base);
  routedEffect(
    () => isRtlLanguage(base.topic.signal().language),
    (isHebrew) => {
      if (isHebrew) loadHebrewFont();
    },
  );
  const shown = routedMemo(
    (): { readonly step: Step; readonly mode: WordPuzzlesMode } => {
      const [step, mode, crossword, wordSearch] = [base.step.signal(), base.mode.signal(), base.crossword.signal(), base.wordSearch.signal()];
      // The sample of an Assess & Review crossword that places too few words is a word search, as in a play.
      const isFallback = base.assessReview && mode === "Crossword" && crossword === null && wordSearch !== null;
      return { step, mode: isFallback ? "WordSearch" : mode };
    },
    { equals: (a, b) => a.step === b.step && a.mode === b.mode },
  );
  return (
    <span class={styles["main"]}>
      <Show when={emitted(shown)} keyed>
        {({ step, mode }) => {
          if (step === "Four") return null;
          return mode === "WordSearch" ? <WordSearchCanvas base={base} step={step} /> : <CrosswordCanvas base={base} step={step} />;
        }}
      </Show>
    </span>
  );
}

/** render_bg. */
export function MainBackground(props: MainProps): JSX.Element {
  return <Backgrounds state={props.base.backgrounds} />;
}

/** Reactive: names the Hebrew font for what is drawn. */
const fontOf = ({ topic }: Base): JSX.CSSProperties => (isRtlLanguage(topic.signal().language) ? { "--wp-font": HEBREW_FONT } : {});

/** Reactive. */
const listOf = (base: Base) => ({ words: drawnWords(base), language: base.topic.signal().language });

function gridSizeValue(size: GridSize): string {
  return size === "Auto" ? "auto" : String(size.Fixed);
}

function WordSearchCanvas(props: CanvasProps): JSX.Element {
  const { base, step } = untrack(() => ({ base: props.base, step: props.step }));
  const { assessReview } = base;
  const isEditing = step === "One";
  // An Assess & Review play makes its own grid, so there is no size to choose and nothing to shuffle.
  const hasTools = isEditing && !assessReview;
  const caption = routedMemo((): string => {
    const words = base.words.signal();
    const isFresh = base.suggest.signal().kind === "Suggested" && words.length > 0 && words.every(({ origin }) => origin === "Suggested");
    if (assessReview) return STR_AR_CAPTION;
    if (!isEditing) return "";
    return isFresh ? STR_WS_CAPTION_FRESH : STR_WS_CAPTION;
  });
  const empty = routedMemo((): string => {
    const [list, hasSuggestions] = [listOf(base), base.suggestionsAvailable.signal()];
    if (base.wordSearch.signal() !== null) return "";
    return assessReview ? STR_AR_EMPTY : emptyMessage(list, "WordSearch", hasSuggestions);
  });
  const note = (): string => {
    const layout = base.wordSearch.signal();
    return hasTools && layout !== null && wasEnlarged(layout) ? STR_ENLARGED : "";
  };
  // The size of the grid that is shown, which can be larger than the first one tried.
  const auto = routedMemo(() => {
    const [{ words, language }, layout] = [listOf(base), base.wordSearch.signal()];
    return layout?.grid_size === "Auto" ? layout.size : autoSize(gridWords(words, language));
  });
  const grid = routedMemo(() => {
    const [layout, list, { directions }] = [base.wordSearch.signal(), listOf(base), base.playSettings.signal()];
    if (layout === null) return undefined;
    const legend: readonly Example[] = step === "Three" ? examples(layout, list, directions) : [];
    return { layout, legend, lines: step === "Three" ? legend.map(({ line }) => line) : allLines(layout, list), isRtl: isRtlLanguage(list.language) };
  });
  return (
    <WpEditCanvas
      host={{ get style() { return fontOf(base); } }}
      caption={emitted(caption) ?? ""}
      note={note()}
      empty={emitted(empty) ?? ""}
      toolbarStart={
        hasTools ? (
          <WpGridSize value={gridSizeValue(base.gridSize.signal())} auto={emitted(auto) ?? 0} onChange={(value) => setGridSize(base, FIXED_SIZES[value] ?? "Auto")} />
        ) : undefined
      }
      toolbarEnd={
        hasTools ? (
          <WpPillButton icon="shuffle" disabled={base.wordSearch.signal() === null} host={{ ref: onCapture("click", () => shuffle(base)) }}>
            {STR_SHUFFLE}
          </WpPillButton>
        ) : undefined
      }
    >
      <Show when={emitted(grid)} keyed>
        {({ layout, legend, lines, isRtl }) => (
          <div class={styles["preview"]}>
            <WpWordSearchGrid
              size={layout.size}
              cells={layout.cells}
              rtl={isRtl}
              cell={Math.floor((EDIT_WS_CELL * 10) / layout.size)}
              label={STR_WORD_SEARCH_PREVIEW}
              highlights={lines}
            />
            <Show when={legend.length > 0}>
              <div class={styles["legend"]}>
                {`${STR_EXAMPLE_PREFIX} `}
                <For each={legend}>
                  {({ arrow, word, color }, at) => (
                    <span>
                      <strong style={{ color }}>{`${at() > 0 ? " · " : ""}${arrow} `}</strong>
                      {word}
                    </span>
                  )}
                </For>
              </div>
            </Show>
          </div>
        )}
      </Show>
    </WpEditCanvas>
  );
}

function CrosswordCanvas(props: CanvasProps): JSX.Element {
  const { base, step } = untrack(() => ({ base: props.base, step: props.step }));
  const { assessReview } = base;
  const isEditing = step === "One";
  const editCaption = isEditing ? STR_CW_CAPTION : "";
  const empty = routedMemo((): string => {
    const [list, hasSuggestions, layout] = [listOf(base), base.suggestionsAvailable.signal(), base.crossword.signal()];
    if (layout !== null && layout.entries.length > 0) return "";
    return assessReview ? STR_AR_EMPTY : emptyMessage(list, "Crossword", hasSuggestions);
  });
  const grid = routedMemo(() => {
    const [layout, list] = [base.crossword.signal(), listOf(base)];
    if (layout === null || layout.entries.length === 0) return undefined;
    const squares = answerSquares(layout, list);
    return squares === undefined ? undefined : { rows: layout.rows, cols: layout.cols, squares, isRtl: isRtlLanguage(list.language) };
  });
  return (
    <WpEditCanvas
      host={{ get style() { return fontOf(base); } }}
      caption={assessReview ? STR_AR_CAPTION : editCaption}
      empty={emitted(empty) ?? ""}
      toolbarEnd={
        isEditing && !assessReview ? (
          <WpPillButton icon="refresh" disabled={base.crossword.signal() === null} host={{ ref: onCapture("click", () => shuffle(base)) }}>
            {STR_REARRANGE}
          </WpPillButton>
        ) : undefined
      }
    >
      <Show when={emitted(grid)} keyed>
        {({ rows, cols, squares, isRtl }) => (
          <WpCrosswordGrid
            rows={rows}
            cols={cols}
            rtl={isRtl}
            cell={Math.floor(Math.min((EDIT_CW_CELL * 10) / Math.max(rows, cols, 1), EDIT_CW_CELL))}
            label={STR_CROSSWORD_PREVIEW}
            emptyLabel=""
            squares={squares}
          />
        )}
      </Show>
    </WpEditCanvas>
  );
}
