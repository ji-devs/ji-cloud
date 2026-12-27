// An attempt on the stage: the banner, the grid, the side panel, the toast, the buttons and the score card.
//
// Owns: entry/module/word-puzzles/play/src/base/game/dom.rs and wp-play-layout in
// elements/src/module/word-puzzles/play/layout.ts. The stage is mirrored for Hebrew.
// Consumers: ../base.tsx. Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { Match, Show, Switch, untrack } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { emitted, routedEffect, routedMemo, routedOnCleanup, routedOnSettled } from "../../../../../../lib/routed";
import { ButtonRect, type ButtonRectHandle } from "../../../../../../ui/button-rect/button-rect";
import { isTouchScreen, WpCrosswordGrid } from "../../../components/wp-crossword-grid";
import { GRID_PADDING, WpWordSearchGrid, type GridLine } from "../../../components/wp-word-search-grid";
import { wordColor } from "../../../common/colors";
import { loadHebrewFont } from "../../../../../../lib/hebrew-font";
import { isRtlLanguage, isTimerOn, wordLanguageCode } from "../../../../../../lib/module-body/word-puzzles/domain";
import { GOOD_SCORE } from "../../../common/scoring";
import { selectionCells } from "../../../common/selection";
import { formatTime, nOfM, playerStrings } from "../../../common/strings";
import { CW_MAX_CELL, CW_MINI, CW_PADDING, CW_WIDTH, GRID_FOCUS_MS, HEBREW_FONT, PLAY_AGAIN_FOCUS_MS, STAGE_HEIGHT, WS_CELL_RATIO, WS_MINI } from "../../../config";
import { canPlay, finish, newGame, playAudio, wordById, type Base } from "../state";
import { clockSeconds, disposeGame, endAttempt, showsFinish, startClock } from "./actions";
import { canCheck, canHint, checkAnswers, crosswordHint, pressKey, selectEntry, tapSquare } from "./crossword";
import styles from "./game.module.css";
import { isPlaying, type CrosswordState, type Game, type ScoreInfo, type WordSearchState } from "./state";
import { clueItems, currentClue, foundLines, listItems, squares } from "./view-model";
import { cellCancel, cellDown, cellMove, cellUp, wordSearchHint } from "./word-search";
import { WpBanner } from "./wp-banner";
import { WpCluePanel } from "./wp-clue-panel";
import { WpHintButton } from "./wp-hint-button";
import { WpScoreCard, type ScoreRow } from "./wp-score-card";
import { WpStageButton } from "./wp-stage-button";
import { WpTimerChip } from "./wp-timer-chip";
import { WpTip } from "./wp-tip";
import { WpToast } from "./wp-toast";
import { WpWellDone } from "./wp-well-done";
import { WpWordList } from "./wp-word-list";

/** The last seconds of a countdown, in the color of a warning. */
const LOW_SECONDS = 10;
const LIST_SHOWS = { Words: "words", Pictures: "pictures", SoundOnly: "sound", Clues: "clues" } as const;

/** Grids of up to 10 cells have the full cell size; larger ones keep the size of a grid of 10. */
const cellSize = (full: number, count: number): number => Math.floor(Math.min((full * 10) / count, full));

/** Reactive: the attempt is on, and the instructions are out of the way. */
const isOn = ({ base, phase }: Game): boolean => phase.signal().kind === "Playing" && canPlay(base, base.playPhase.signal());

/** The cell height that fills the height of the stage, whatever the size of the grid. */
const stageCell = (size: number): number => Math.floor(STAGE_HEIGHT / (size + 2 * GRID_PADDING));

/** The largest square with which the crossword fits its place on the stage. */
const crosswordCell = (rows: number, cols: number): number =>
  Math.floor(Math.min((STAGE_HEIGHT - CW_PADDING) / Math.max(rows, 1), (CW_WIDTH - CW_PADDING) / Math.max(cols, 1), CW_MAX_CELL));

interface PartProps<Play> {
  readonly game: Game;
  readonly play: Play;
}

export function GameView(props: { readonly game: Game }): JSX.Element {
  const game = untrack(() => props.game);
  const { base, play } = game;
  const isRtl = isRtlLanguage(base.language);
  if (isRtl) loadHebrewFont();
  routedOnCleanup(() => disposeGame(game));
  routedEffect(
    () => ({ phase: base.playPhase.signal() }),
    ({ phase }) => {
      if (canPlay(base, phase)) startClock(game);
    },
  );
  const canFinish = (): boolean => isOn(game) && showsFinish(game.elapsed.signal());
  const hasCheck = play.kind === "Crossword" && base.settings.check_answers === "AtTheEnd";
  /** A click on a letter, a clue or a button leaves the keyboard with the crossword. */
  const keepFocus = (event: MouseEvent): void => {
    if (play.kind === "Crossword" && isPlaying(game)) event.preventDefault();
  };
  return (
    <span
      class={styles["host"]}
      data-component="WpPlayLayout"
      data-game={play.kind === "WordSearch" ? "word-search" : "crossword"}
      data-rtl={isRtl}
      dir={isRtl ? "rtl" : "ltr"}
      lang={isRtl ? "he" : undefined}
      style={isRtl ? { "--wp-font": HEBREW_FONT } : {}}
      onMouseDown={keepFocus}
    >
      <div class={styles["banner"]}>
        <WpBanner>{base.banner}</WpBanner>
      </div>
      <div class={styles["timer"]}>
        <Show when={isTimerOn(base.settings.timer)}>
          <TimerChip game={game} />
        </Show>
      </div>
      <div class={styles["main"]}>
        <div class={styles["board"]}>{play.kind === "WordSearch" ? <WordSearch game={game} play={play} /> : <Crossword game={game} play={play} />}</div>
        <div class={styles["side"]}>
          <Show when={game.showsTip.signal()}>
            <WpTip>{base.strings.dragTip}</WpTip>
          </Show>
          {play.kind === "WordSearch" ? <WordList game={game} /> : <CluePanel game={game} play={play} />}
          <Show when={hasCheck || canFinish()}>
            <div class={styles["actions"]}>
              <Show when={canFinish()}>
                <WpStageButton host={{ ref: onCapture("click", () => endAttempt(game)) }}>{base.strings.finish}</WpStageButton>
              </Show>
              {play.kind === "Crossword" && hasCheck ? <CheckButton game={game} play={play} /> : undefined}
            </div>
          </Show>
          <div class={styles["toast"]}>
            <Show when={game.toast.signal()} keyed>
              {({ word, color, playsSound }) => <WpToast word={word} color={color} sub={playsSound ? base.strings.playingSound : ""} />}
            </Show>
          </div>
        </div>
      </div>
      <div class={styles["bottomStart"]}>
        <Show when={base.settings.hints}>
          <HintButton game={game} />
        </Show>
      </div>
      <div class={styles["status"]} role="status" aria-live="polite">
        {game.status.signal()}
      </div>
      <Show when={game.phase.signal()} keyed>
        {(phase) => (
          <Switch>
            <Match when={phase.kind === "WellDone"}>
              <WpWellDone>{base.strings.wellDone}</WpWellDone>
            </Match>
            <Match when={phase.kind === "Score" ? phase.info : undefined}>{(info) => <ScoreCard game={game} info={untrack(info)} />}</Match>
          </Switch>
        )}
      </Show>
    </span>
  );
}

function TimerChip(props: { readonly game: Game }): JSX.Element {
  const game = untrack(() => props.game);
  const { settings, strings } = game.base;
  const seconds = (): number => clockSeconds(game, game.elapsed.signal());
  return <WpTimerChip label={strings.timer} time={formatTime(seconds())} low={typeof settings.timer !== "string" && seconds() <= LOW_SECONDS} />;
}

function WordSearch(props: PartProps<WordSearchState>): JSX.Element {
  const { game, play } = untrack(() => ({ game: props.game, play: props.play }));
  const { base } = game;
  const highlights = routedMemo(() => foundLines(play.foundCells.signal()));
  const selection = routedMemo((): GridLine | undefined => {
    const current = play.selection.signal();
    return current === undefined ? undefined : { cells: selectionCells(current), color: wordColor(game.found.signal().length) };
  });
  return (
    <WpWordSearchGrid
      size={play.layout.size}
      cells={play.layout.cells}
      rtl={isRtlLanguage(base.language)}
      cell={stageCell(play.layout.size)}
      cellWidth={stageCell(play.layout.size) * WS_CELL_RATIO}
      label={base.strings.wordSearchGrid}
      interactive={isOn(game)}
      highlights={emitted(highlights)}
      selection={emitted(selection)}
      flash={play.flash.signal()}
      onCellDown={(cell) => cellDown(game, play, cell)}
      onCellMove={(cell) => cellMove(game, play, cell)}
      onCellUp={(cell) => cellUp(game, play, cell)}
      onCellCancel={() => cellCancel(play)}
    />
  );
}

function WordList(props: { readonly game: Game }): JSX.Element {
  const game = untrack(() => props.game);
  const { base } = game;
  const { strings, settings } = base;
  const items = routedMemo(() => listItems(base, game.found.signal(), base.playing.signal()));
  const play = (index: number): void => {
    const word = base.words[index];
    if (word !== undefined && word.audio !== null) playAudio(base, word.audio, word.id);
  };
  return (
    <WpWordList
      heading={strings.wordsToFind}
      shows={LIST_SHOWS[settings.word_list_shows]}
      hearLabel={strings.hear}
      foundLabel={strings.found}
      scrollUpLabel={strings.scrollUp}
      scrollDownLabel={strings.scrollDown}
      count={nOfM(strings, game.found.signal().length, base.total)}
      items={emitted(items) ?? []}
      onPlay={play}
    />
  );
}

function Crossword(props: PartProps<CrosswordState>): JSX.Element {
  const { game, play } = untrack(() => ({ game: props.game, play: props.play }));
  const { base } = game;
  const { board } = play;
  // Typing goes to the grid from the start: the start button, which had the focus, is gone by then. A tablet opens its
  // keyboard for a tap only.
  routedEffect(
    () => isOn(game),
    (is) => {
      if (is && !isTouchScreen()) setTimeout(() => play.focusGrid(), GRID_FOCUS_MS);
    },
  );
  const shown = routedMemo(() =>
    squares(base, board, {
      typed: play.typed.signal(),
      locked: play.locked.signal(),
      wrong: play.wrong.signal(),
      found: game.found.signal(),
      selected: { entry: play.entry.signal(), cell: play.cell.signal() },
    }),
  );
  return (
    <WpCrosswordGrid
      handle={(api) => { play.focusGrid = api.focus; }}
      emptyLabel={base.strings.emptySquare}
      rows={board.rows}
      cols={board.cols}
      rtl={isRtlLanguage(base.language)}
      cell={crosswordCell(board.rows, board.cols)}
      deviceKeyboard
      label={base.strings.crosswordGrid}
      interactive={isOn(game)}
      squares={emitted(shown) ?? []}
      onSquareTap={(square) => tapSquare(play, square)}
      onKey={(key) => pressKey(game, play, key)}
    />
  );
}

function CluePanel(props: PartProps<CrosswordState>): JSX.Element {
  const { game, play } = untrack(() => ({ game: props.game, play: props.play }));
  const { base } = game;
  const { clueLanguage } = base;
  const strings = playerStrings(clueLanguage);
  const { board } = play;
  const clue = routedMemo(() => currentClue(base, board, play.entry.signal()));
  const across = routedMemo(() => clueItems(base, board, { across: true, entry: play.entry.signal(), found: game.found.signal() }));
  const down = routedMemo(() => clueItems(base, board, { across: false, entry: play.entry.signal(), found: game.found.signal() }));
  const playClue = (): void => {
    const entry = board.entries[play.entry.get()];
    const audio = entry === undefined ? undefined : wordById(base, entry.wordId)?.clue.audio;
    if (audio !== undefined && audio !== null) playAudio(base, audio, undefined);
  };
  return (
    <WpCluePanel
      host={{ dir: isRtlLanguage(clueLanguage) ? "rtl" : "ltr", lang: wordLanguageCode(clueLanguage) }}
      acrossLabel={strings.across}
      downLabel={strings.down}
      hearClueLabel={strings.hearClue}
      meta={emitted(clue)?.meta ?? ""}
      clue={emitted(clue)?.text ?? ""}
      image={emitted(clue)?.image}
      hasAudio={emitted(clue)?.hasAudio ?? false}
      across={emitted(across) ?? []}
      down={emitted(down) ?? []}
      onClue={(entry) => {
        selectEntry(play, entry);
        play.focusGrid();
      }}
      onPlayClue={playClue}
      scrollUpLabel={strings.scrollUp}
      scrollDownLabel={strings.scrollDown}
    />
  );
}

function HintButton(props: { readonly game: Game }): JSX.Element {
  const game = untrack(() => props.game);
  const { base, play } = game;
  // hint_disabled_signal: what canHint reads is tracked here.
  const isDisabled = routedMemo((): boolean => {
    const isFinished = !isOn(game) || game.found.signal().length >= base.total;
    if (play.kind === "WordSearch") return isFinished;
    play.typed.signal();
    play.entry.signal();
    return isFinished || !canHint(game, play);
  });
  const useHint = (): void => (play.kind === "WordSearch" ? wordSearchHint(game, play) : crosswordHint(game, play));
  return <WpHintButton label={base.strings.hint} disabled={emitted(isDisabled) ?? false} host={{ ref: onCapture("click", useHint) }} />;
}

function CheckButton(props: PartProps<CrosswordState>): JSX.Element {
  const { game, play } = untrack(() => ({ game: props.game, play: props.play }));
  const isDisabled = routedMemo((): boolean => {
    play.typed.signal();
    return !isOn(game) || !canCheck(play);
  });
  const check = (): void => {
    if (canCheck(play)) checkAnswers(game, play);
  };
  return (
    <WpStageButton filled disabled={emitted(isDisabled) ?? false} host={{ ref: onCapture("click", check) }}>
      {game.base.strings.check}
    </WpStageButton>
  );
}

function scoreHeading({ strings, total }: Base, { play }: Game, { score, found }: ScoreInfo): string {
  if (score < GOOD_SCORE) return strings.niceTry;
  return play.kind === "Crossword" && found >= total ? strings.crosswordSolved : strings.greatJob;
}

/** A first attempt without a point is nothing to keep. */
function bestLine({ strings }: Base, { isBest, score, best }: ScoreInfo): string {
  if (!isBest) return `${strings.yourBestIs} ${best}%`;
  return score > 0 ? strings.savedBest : "";
}

function scoreRows({ strings, settings, total }: Base, { play }: Game, { found, hints, seconds }: ScoreInfo): ScoreRow[] {
  return [
    { label: play.kind === "WordSearch" ? strings.wordsFound : strings.wordsSolved, value: nOfM(strings, found, total) },
    { label: strings.hintsUsed, value: String(hints) },
    ...(isTimerOn(settings.timer) ? [{ label: strings.time, value: formatTime(seconds) }] : []),
  ];
}

function ScoreCard(props: { readonly game: Game; readonly info: ScoreInfo }): JSX.Element {
  const { game, info } = untrack(() => ({ game: props.game, info: props.info }));
  const { base } = game;
  const { strings } = base;
  let again: ButtonRectHandle | undefined;
  routedOnSettled(() => {
    setTimeout(() => again?.focus(), PLAY_AGAIN_FOCUS_MS);
  });
  return (
    <WpScoreCard
      heading={scoreHeading(base, game, info)}
      score={info.score}
      stars={info.stars}
      starsLabel={strings.stars}
      rows={scoreRows(base, game, info)}
      bestLine={bestLine(base, info)}
      savedBest={info.isBest && info.score > 0}
      grid={<MiniGrid game={game} />}
      actions={
        <>
          <ButtonRect kind="outline" color="blue" size="large" handle={(api) => { again = api; }} host={{ ref: onCapture("click", () => newGame(base)) }}>
            {strings.playAgain}
          </ButtonRect>
          <ButtonRect kind="filled" color="blue" size="large" host={{ ref: onCapture("click", () => finish(base)) }}>
            {strings.done}
          </ButtonRect>
        </>
      }
    />
  );
}

/** The finished grid, as it was when the attempt ended. */
function MiniGrid(props: { readonly game: Game }): JSX.Element {
  const { base, play, found } = untrack(() => props.game);
  const isRtl = isRtlLanguage(base.language);
  if (play.kind === "WordSearch") {
    const { size, cells } = play.layout;
    return <WpWordSearchGrid size={size} cells={cells} rtl={isRtl} cell={cellSize(WS_MINI, size)} label={base.strings.wordSearchGrid} highlights={foundLines(play.foundCells.get())} />;
  }
  const { board, typed, locked, wrong } = play;
  return (
    <WpCrosswordGrid
      flat
      emptyLabel={base.strings.emptySquare}
      rows={board.rows}
      cols={board.cols}
      rtl={isRtl}
      cell={cellSize(CW_MINI, Math.max(board.rows, board.cols, 1))}
      label={base.strings.crosswordGrid}
      squares={squares(base, board, { typed: typed.get(), locked: locked.get(), wrong: wrong.get(), found: found.get() })}
    />
  );
}
