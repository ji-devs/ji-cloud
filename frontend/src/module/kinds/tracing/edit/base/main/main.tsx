// The stage of the tracing editor: the stickers to edit, then the board with the strip and the actions around it.
//
// Owns: entry/module/tracing/edit/src/base/main/dom.rs. Consumers: ../../state.ts. Cases: main.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { emitted, routedEffect, routedMemo } from "../../../../../../lib/routed";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { Backgrounds } from "../../../../../systems/backgrounds/backgrounds";
import { checkStickersShown } from "../../../../../systems/stickers/embed/shown-host";
import { EDITOR_EMBED_TAGS } from "../../../../../systems/stickers/embed/tags";
import { stickersToRaw } from "../../../../../systems/stickers/state";
import { Stickers } from "../../../../../systems/stickers/stickers";
import { StickersRaw } from "../../../../../systems/stickers/stickers-raw";
import { nounForSource, type ItemNoun } from "../../../common/items";
import { point } from "../../../common/geometry";
import { TracingBanner } from "../../../components/tracing-banner";
import { TracingBoard } from "../../../components/tracing-board";
import { BOARD_SIZE, tolerance, type Strictness } from "../../../config";
import {
  STR_A_RANGE,
  STR_DONE_EDITING,
  STR_EDIT_STROKE_ORDER,
  STR_LETTERS_TO_TRACE,
  STR_NO_ITEMS,
  STR_NUMBERS_TO_TRACE,
  STR_ONE_LETTER,
  STR_ONE_NUMBER,
  STR_ONE_SHAPE,
  STR_PICK_LETTERS,
  STR_PICK_NUMBERS,
  STR_PICK_SHAPES,
  STR_SETTINGS_BAND_GENTLE,
  STR_SETTINGS_BAND_MEDIUM,
  STR_SETTINGS_BAND_STRICT,
  STR_SHAPES_TO_TRACE,
  STR_TRY_IT,
} from "../../strings";
import { goToPreview, isSourceRtl, moveItem, rangeOf, selectItem, setRange, setSelectionMode, sourceGlyphs, type SelectionMode } from "../actions";
import type { Base } from "../state";
import { commitStrokes, deletePoint, movePoint, refreshBoard, setEditingStrokes, toolDown, toolMove, toolUp } from "../strokes";
import styles from "./main.module.css";
import { TracingEditCanvas } from "./tracing-edit-canvas";
import { TracingLegend } from "./tracing-legend";
import { TracingSelectionStrip } from "./tracing-selection-strip";

export interface MainProps {
  /** Read once. */
  readonly base: Base;
}

interface CanvasProps extends MainProps {
  /** Read once. */
  readonly step: "Two" | "Three";
}

export function Main(props: MainProps): JSX.Element {
  const base = untrack(() => props.base);
  // The stroke tool of an item takes the drawing on the Content step only.
  routedEffect(
    () => ({ step: base.step.signal() }),
    () => refreshBoard(base),
  );
  return (
    <span class={styles["main"]}>
      <Show when={base.step.signal()} keyed>
        {(step) => {
          if (step === "One") return <Stickers stickers={base.stickers} embedTags={EDITOR_EMBED_TAGS} options={{ animations: true }} />;
          return step === "Four" ? null : <Canvas base={base} step={step} />;
        }}
      </Show>
    </span>
  );
}

function Canvas(props: CanvasProps): JSX.Element {
  const { base, step } = untrack(() => ({ ...props }));
  const [stickers, themeId] = [stickersToRaw(base.stickers), base.themeId.get()];
  // Legacy behavior: edit/src/base/main/dom.rs:66-76 (PB-Q-shared-board-508): a sticker that cannot be shown is one crash of the
  // whole view, so no sticker and no board appears.
  const canShow = routedMemo(() => {
    checkStickersShown(stickers);
    return true;
  });
  return (
    <Show when={emitted(canShow)}>
      <StickersRaw stickers={stickers} themeId={themeId} embedTags={EDITOR_EMBED_TAGS} />
      <TracingEditCanvas
        strip={step === "Two" ? <Strip base={base} /> : undefined}
        board={<Board base={base} step={step} />}
        bottom={
          <div class={styles["bottom"]} data-slot="bottom">
            {step === "Three" ? <SettingsBottom base={base} /> : <ContentBottom base={base} />}
          </div>
        }
      />
    </Show>
  );
}

const BANDS: Readonly<Record<Strictness, string>> = { Gentle: STR_SETTINGS_BAND_GENTLE, Medium: STR_SETTINGS_BAND_MEDIUM, Strict: STR_SETTINGS_BAND_STRICT };

function SettingsBottom(props: MainProps): JSX.Element {
  const base = untrack(() => props.base);
  return (
    <>
      <TracingLegend band={BANDS[base.playSettings.signal().strictness]} />
      <ButtonRect kind="filled" color="blue" host={{ ref: onCapture("click", () => goToPreview(base)) }}>
        {STR_TRY_IT}
      </ButtonRect>
    </>
  );
}

/** Made anew with each change of the board, the tab or the tool, so the button loses the focus. */
function ContentBottom(props: MainProps): JSX.Element {
  const base = untrack(() => props.base);
  const shown = routedMemo(() => ({
    empty: base.board.signal().empty,
    editing: base.editingStrokes.signal(),
    none: base.tab.signal() === "upload" || base.alphabetEditor.signal() !== null,
  }));
  return (
    <Show when={emitted(shown)} keyed>
      {({ empty, editing, none }) => {
        if (none) return null;
        if (empty) return <TracingBanner>{STR_NO_ITEMS}</TracingBanner>;
        return (
          <ButtonRect kind={editing ? "filled" : "outline"} color="blue" host={{ ref: onCapture("click", () => setEditingStrokes(base, !base.editingStrokes.get())) }}>
            {editing ? STR_DONE_EDITING : STR_EDIT_STROKE_ORDER}
          </ButtonRect>
        );
      }}
    </Show>
  );
}

const STRIP_TEXTS: Readonly<Record<ItemNoun, { readonly heading: string; readonly modes: readonly [string, string, string] }>> = {
  Letter: { heading: STR_LETTERS_TO_TRACE, modes: [STR_ONE_LETTER, STR_A_RANGE, STR_PICK_LETTERS] },
  Number: { heading: STR_NUMBERS_TO_TRACE, modes: [STR_ONE_NUMBER, STR_A_RANGE, STR_PICK_NUMBERS] },
  Shape: { heading: STR_SHAPES_TO_TRACE, modes: [STR_ONE_SHAPE, STR_A_RANGE, STR_PICK_SHAPES] },
};

function selectionMode(base: Base): SelectionMode {
  const selection = base.selection.signal();
  if (selection === "One") return "one";
  return selection === "Pick" ? "pick" : "range";
}

/** Legacy behavior: edit/src/base/main/dom.rs:140-150 (PB-Q-tracing-02): none on the Upload tab, so only the current shape can be edited. */
function Strip(props: MainProps): JSX.Element {
  const base = untrack(() => props.base);
  // A new object each time, for a new strip each time.
  const shown = routedMemo(() => ({ visible: base.tab.signal() !== "upload" && !base.editingStrokes.signal() && base.alphabetEditor.signal() === null }));
  // A shared alphabet is loaded after the strip is shown.
  const source = routedMemo(() => {
    base.alphabet.signal();
    return {
      texts: STRIP_TEXTS[nounForSource(base.source.signal())],
      options: sourceGlyphs(base).flatMap(({ ready, label }) => (ready ? [label] : [])),
      rtl: isSourceRtl(base),
    };
  });
  return (
    <Show when={emitted(shown)} keyed>
      {({ visible }) =>
        visible ? (
          <TracingSelectionStrip
            heading={emitted(source)?.texts.heading ?? ""}
            modeLabels={emitted(source)?.texts.modes ?? STRIP_TEXTS.Letter.modes}
            options={emitted(source)?.options ?? []}
            rtl={emitted(source)?.rtl ?? false}
            mode={selectionMode(base)}
            from={rangeOf(base.selection.signal())?.from ?? ""}
            to={rangeOf(base.selection.signal())?.to ?? ""}
            chips={base.items.signal().map(({ label }, i) => ({ label, current: i === base.current.signal() }))}
            onMode={(mode) => setSelectionMode(base, mode)}
            onFrom={(from) => setRange(base, { from })}
            onTo={(to) => setRange(base, { to })}
            onChip={(index) => selectItem(base, index)}
            onMoveChip={(from, to) => moveItem(base, from, to)}
            host={{ "data-slot": "strip" }}
          />
        ) : null
      }
    </Show>
  );
}

function Board(props: CanvasProps): JSX.Element {
  const { base, step } = untrack(() => ({ ...props }));
  const board = base.board.signal;
  const isParked = (): boolean => !board().toolOpen && board().strokes.length > 0;
  return (
    <TracingBoard
      size={BOARD_SIZE}
      starts
      activeStroke={0}
      strokes={board().strokes}
      laneWidth={board().laneWidth}
      guideImage={board().guideImage ?? ""}
      guideOutline={board().guideOutline ?? ""}
      label={board().label}
      handles={board().handles}
      editPoints={board().editPoints}
      highlightStroke={board().highlight}
      arrows={board().toolOpen}
      interactive={board().toolOpen}
      systemCursor={board().toolOpen}
      hint={isParked()}
      parked={isParked()}
      ink={base.strokeTool.preview.signal()}
      tolerance={step === "Three" ? tolerance(board().laneWidth, base.playSettings.signal().strictness) : undefined}
      onTraceDown={(at) => toolDown(base, point(at.x, at.y))}
      onTraceMove={(at) => toolMove(base, point(at.x, at.y))}
      onTraceUp={() => toolUp(base)}
      onPointMove={({ stroke, index, x, y }) => movePoint(base, stroke, index, point(x, y))}
      onPointUp={() => commitStrokes(base)}
      onPointDelete={({ stroke, index }) => deletePoint(base, stroke, index)}
      host={{ class: styles["board"], "data-slot": "board" }}
    />
  );
}

/** render_bg. */
export function MainBackground(props: MainProps): JSX.Element {
  return <Backgrounds state={props.base.backgrounds} />;
}
