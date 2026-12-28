// One try at an item on the page: the banner, the pickers, the board, the stroke counter, and the score card over them.
//
// Owns: entry/module/tracing/play/src/base/game/dom.rs, and tracing-play-layout of
// elements/src/module/tracing/play/misc.ts. Every try has a new view.
// Consumers: ../base.tsx. Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Match, Show, Switch, untrack } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { routedEffect, routedOnSettled } from "../../../../../../lib/routed";
import { ButtonRect, type ButtonRectHandle } from "../../../../../../ui/button-rect/button-rect";
import type { ItemNoun } from "../../../common/items";
import { CURSOR_ORDER } from "../../../components/cursors/cursors";
import { TracingBanner } from "../../../components/tracing-banner";
import { TracingBoard } from "../../../components/tracing-board";
import { BOARD_SIZE, SCORE_BOARD_SIZE } from "../../../config";
import {
  STR_BEAT_IT,
  STR_BEST_SCORE,
  STR_BOARD_LABEL,
  STR_DONE,
  STR_GREAT_JOB,
  STR_NEXT_LETTER,
  STR_NEXT_NUMBER,
  STR_NEXT_SHAPE,
  STR_NICE_TRY,
  STR_SAVED_BEST,
  STR_START_OVER,
  STR_TRACE_THE_LETTER,
  STR_TRACE_THE_NUMBER,
  STR_TRACE_THE_SHAPE,
  STR_TRY_AGAIN,
  STR_TRY_AGAIN_NEW_CURSOR,
  STR_WELL_DONE,
  STR_WHOLE_LETTER,
  STR_WHOLE_NUMBER,
  STR_WHOLE_SHAPE,
  STR_YOUR_BEST_IS,
} from "../../strings";
import { canPlay, isLastItem } from "../state";
import { canTryAgain, next, playAudioOnce, setColor, startOver, traceDown, traceMove, traceUp, tryAgain } from "./actions";
import styles from "./game.module.css";
import type { Game, ScoreInfo } from "./state";
import { TracingBestChip } from "./tracing-best-chip";
import { TracingColorPicker } from "./tracing-color-picker";
import { TracingCursorPicker, type CursorOption } from "./tracing-cursor-picker";
import { TracingScoreCard } from "./tracing-score-card";
import { TracingStrokeCounter } from "./tracing-stroke-counter";
import { TracingWellDone } from "./tracing-well-done";

/** The score card's filled button gets the focus after this long (dom.rs:25-37). */
const FOCUS_MS = 50;

const NEXT_LABEL: Readonly<Record<ItemNoun, string>> = { Letter: STR_NEXT_LETTER, Number: STR_NEXT_NUMBER, Shape: STR_NEXT_SHAPE };
const WHOLE_LABEL: Readonly<Record<ItemNoun, string>> = { Letter: STR_WHOLE_LETTER, Number: STR_WHOLE_NUMBER, Shape: STR_WHOLE_SHAPE };

function bannerText({ base, item }: Game): string {
  switch (base.noun) {
    case "Letter":
      return `${STR_TRACE_THE_LETTER} ${item.label}`;
    case "Number":
      return `${STR_TRACE_THE_NUMBER} ${item.label}`;
    case "Shape":
      return STR_TRACE_THE_SHAPE;
  }
}

function nextLabel({ base, index }: Game): string {
  return isLastItem(base, index) ? STR_DONE : NEXT_LABEL[base.noun];
}

function boardStyle(size: number): JSX.CSSProperties {
  return { width: `${size}rem`, height: `${size}rem` };
}

export function GameView(props: { readonly game: Game }): JSX.Element {
  const game = untrack(() => props.game);
  const { base, locked, strokes } = game;
  const { settings } = base;
  routedEffect(
    () => ({ phase: base.playPhase.signal() }),
    ({ phase }) => {
      if (canPlay(base, phase)) playAudioOnce(game);
    },
  );
  /** Only the pencil until the other cursors are unlocked. */
  const cursors = (): CursorOption[] =>
    settings.unlock_cursors ? CURSOR_ORDER.map((id) => ({ id, locked: id !== "pencil" && !base.cursorsUnlocked.signal() })) : [{ id: "pencil", locked: false }];
  const scoreCard = (): ScoreInfo | null => {
    const phase = game.phase.signal();
    return phase.kind === "ScoreCard" ? phase.info : null;
  };
  return (
    <span class={styles["host"]} data-component="TracingGame">
      <div class={styles["banner"]}>
        <TracingBanner>{bannerText(game)}</TracingBanner>
        <Show when={game.bestBefore !== null}>
          <TracingBestChip best={`${STR_BEST_SCORE} ${game.bestBefore}%`} beat={locked ? "" : STR_BEAT_IT} />
        </Show>
      </div>
      <div class={styles["left"]}>
        <TracingCursorPicker
          value={base.cursor.signal()}
          color={base.color.signal()}
          options={cursors()}
          onChange={(cursor) => {
            if (cursor === "pencil" || (settings.unlock_cursors && base.cursorsUnlocked.get())) base.cursor.setNeq(cursor);
          }}
        />
      </div>
      <div class={styles["board"]}>
        <TracingBoard
          strokes={strokes}
          laneWidth={Math.fround(game.item.lane_width)}
          size={BOARD_SIZE}
          guideImage={game.guideImage}
          guideOutline={game.guideOutline}
          starts={settings.show_start}
          label={`${STR_BOARD_LABEL}, ${game.item.label}`}
          activeStroke={game.currentStroke.signal() ?? -1}
          hint={game.showRing.signal()}
          startLabel={game.startLabel.signal() ?? ""}
          ink={game.ink.signal()}
          fading={game.fading.signal()}
          oops={game.oops.signal()}
          cursor={base.cursor.signal()}
          color={base.color.signal()}
          interactive={!locked && game.phase.signal().kind === "Tracing" && canPlay(base, base.playPhase.signal())}
          onTraceDown={(p) => traceDown(game, p)}
          onTraceMove={(p) => traceMove(game, p)}
          onTraceUp={() => traceUp(game)}
          host={{ style: boardStyle(BOARD_SIZE), "data-testid": "tracing.board" }}
        />
      </div>
      <div class={styles["right"]}>
        <Show when={settings.student_picks_color}>
          <TracingColorPicker
            value={base.color.signal()}
            onChange={(color) => {
              base.color.setNeq(color);
              const current = base.game.get();
              if (current !== null) setColor(current, color);
            }}
          />
        </Show>
      </div>
      <div class={styles["bottom"]}>
        <TracingStrokeCounter total={strokes.length} current={game.currentStroke.signal() ?? strokes.length} done={game.done.signal()} />
        <Show
          when={locked}
          fallback={
            <ButtonRect kind="outline" color="blue" size="large" host={{ ref: onCapture("click", () => startOver(game)) }}>
              {STR_START_OVER}
            </ButtonRect>
          }
        >
          <ButtonRect kind="filled" color="blue" size="large" host={{ ref: onCapture("click", () => next(game)) }}>
            {nextLabel(game)}
          </ButtonRect>
        </Show>
      </div>
      <Switch>
        <Match when={game.phase.signal().kind === "WellDone"}>
          <TracingWellDone
            action={
              canTryAgain(game) ? (
                <ButtonRect kind="outline" color="blue" size="large" host={{ ref: onCapture("click", () => tryAgain(game)) }}>
                  {STR_TRY_AGAIN}
                </ButtonRect>
              ) : null
            }
          >
            {STR_WELL_DONE}
          </TracingWellDone>
        </Match>
        <Match when={scoreCard()} keyed>
          {(info) => <Score game={game} info={info} />}
        </Match>
      </Switch>
    </span>
  );
}

interface ScoreAction {
  readonly label: string;
  readonly filled: boolean;
  readonly run: () => void;
}

/** The buttons of the score card; the filled one is what the student should do. */
function scoreActions(game: Game, info: ScoreInfo): readonly ScoreAction[] {
  const { base } = game;
  const onward = (filled: boolean): ScoreAction => ({ label: info.isLast ? STR_DONE : NEXT_LABEL[base.noun], filled, run: () => next(game) });
  const again = (label: string, filled: boolean): ScoreAction => ({ label, filled, run: () => tryAgain(game) });
  if (!info.triesLeft) return [onward(true)];
  if (!info.passed) return [onward(false), again(STR_TRY_AGAIN, true)];
  const hasNewCursors = base.settings.unlock_cursors && base.cursorsUnlocked.get();
  return [again(hasNewCursors ? STR_TRY_AGAIN_NEW_CURSOR : STR_TRY_AGAIN, false), onward(true)];
}

function Score(props: { readonly game: Game; readonly info: ScoreInfo }): JSX.Element {
  const { game, info } = untrack(() => ({ game: props.game, info: props.info }));
  let filledButton: ButtonRectHandle | undefined;
  routedOnSettled(() => {
    setTimeout(() => filledButton?.focus(), FOCUS_MS);
  });
  return (
    <TracingScoreCard
      heading={info.passed ? STR_GREAT_JOB : STR_NICE_TRY}
      score={info.score.score}
      stars={info.stars}
      inside={info.score.inside}
      order={info.score.order}
      wholeLabel={WHOLE_LABEL[game.base.noun]}
      bestLine={info.savedBest ? STR_SAVED_BEST : `${STR_YOUR_BEST_IS} ${info.best}%`}
      unlocked={info.unlockedNow}
      trace={
        <TracingBoard
          strokes={game.strokes}
          laneWidth={Math.fround(game.item.lane_width)}
          size={SCORE_BOARD_SIZE}
          centerline={false}
          ink={info.ink}
          host={{ "data-slot": "trace", style: boardStyle(SCORE_BOARD_SIZE) }}
        />
      }
      actions={
        <For each={scoreActions(game, info)}>
          {({ label, filled, run }) => (
            <ButtonRect
              kind={filled ? "filled" : "outline"}
              color="blue"
              size="large"
              handle={(handle) => { if (filled) filledButton = handle; }}
              host={{ "data-slot": "actions", ref: onCapture("click", run) }}
            >
              {label}
            </ButtonRect>
          )}
        </For>
      }
    />
  );
}
