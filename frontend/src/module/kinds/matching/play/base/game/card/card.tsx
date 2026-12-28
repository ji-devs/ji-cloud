// The cards on the Matching board: a top card with the place under it, a card to drag, and the card under the pointer.
//
// Owns: entry/module/matching/play/src/base/game/card/dom.rs.
// Consumers: ../game.tsx. Cases: ../game.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { unwrapJi } from "../../../../../../../lib/crash";
import { onCapture, onWindowCapture } from "../../../../../../../lib/listen";
import { noSelection } from "../../../../../../../lib/no-selection";
import { routedEffect, routedOnCleanup } from "../../../../../../../lib/routed";
import { PlayCard } from "../../../../../../groups/cards/play/card/card";
import { EmptyCard } from "../../../../../../groups/cards/play/card/empty";
import { negateSide } from "../../../../../../groups/cards/lookup";
import { isBehindInstructions } from "../../../../../../shell/play/entry/state";
import { logInfo } from "../../../../../../shell/play/log";
import { MatchingColumn } from "../../../../components/matching-column";
import type { Mutable } from "../../../../../../../lib/mutable";
import { evaluateDragOver, onRelease, startDrag } from "./actions";
import styles from "./card.module.css";
import type { CardBottom, CardDrag, CardTop } from "./state";

export interface TopProps {
  readonly state: CardTop;
  readonly topTextLength: number;
  readonly bottomTextLength: number;
}

export function Top(props: TopProps): JSX.Element {
  const { state, topTextLength, bottomTextLength } = untrack(() => ({ ...props }));
  const { card, themeId, mode, side, game } = state;
  return (
    <MatchingColumn host={{ "data-testid": "matching.column" }}>
      <PlayCard card={card} themeId={themeId} mode={mode} side={side} size="Matching" cardTextLen={topTextLength} flipped playAudioOnClick={game.audio} host={{ "data-testid": "matching.card" }} />
      <Show when={state.phase.signal()} keyed>
        {(phase) =>
          phase.kind === "Empty" ? (
            <Place state={state} dragOver={phase.dragOver} />
          ) : (
            <PlayCard card={state.other} themeId={themeId} mode={mode} side={negateSide(side)} size="Matching" cardTextLen={bottomTextLength} flipped host={{ "data-testid": "matching.landedCard" }} />
          )
        }
      </Show>
    </MatchingColumn>
  );
}

/** The place for the card that matches. */
function Place(props: { readonly state: CardTop; readonly dragOver: Mutable<boolean> }): JSX.Element {
  const { state, dragOver } = untrack(() => ({ ...props }));
  routedOnCleanup(() => {
    state.elem = undefined;
  });
  const keepElement = (element: HTMLElement): void => {
    state.elem = element;
  };
  return (
    <EmptyCard
      kind="question"
      themeId={state.themeId}
      size="Matching"
      active={dragOver.signal()}
      host={{ "data-testid": "matching.empty", ref: [onCapture("click", () => logInfo("empty space clicked...")), keepElement] }}
    />
  );
}

export interface BottomProps {
  readonly state: CardBottom;
  readonly textLength: number;
}

export function Bottom(props: BottomProps): JSX.Element {
  const { state, textLength } = untrack(() => ({ ...props }));
  const { card, themeId, mode, side } = state;
  const press = (event: PointerEvent): void => {
    if (!event.isPrimary || isBehindInstructions(state.game.base)) return;
    const element = unwrapJi(event.target instanceof HTMLElement ? event.target : undefined);
    if (state.phase.get() === "Show") startDrag(state, element, event.x, event.y);
  };
  // A drag selects no text: the next press on a selected text would start the browser's own drag of it, which takes the
  // pointer from the card. The press may land on the card under the pointer already, so that one has it too.
  return (
    <div class={styles["bottom"]} data-testid="matching.bottom" ref={[onCapture("pointerdown", press), noSelection]}>
      <Show
        when={state.phase.signal() === "Show"}
        fallback={<EmptyCard kind="translucent" themeId={themeId} size="Matching" host={{ "data-testid": "matching.empty", style: { visibility: state.phase.signal() === "Landed" ? "hidden" : "visible" } }} />}
      >
        {/* The card takes no pointer events, so that its parent gets them (needed for touch on Android). */}
        <PlayCard card={card} themeId={themeId} mode={mode} side={side} size="Matching" cardTextLen={textLength} flipped host={{ "data-testid": "matching.bottomCard", style: { "pointer-events": "none" } }} />
      </Show>
    </div>
  );
}

export interface DraggedProps {
  readonly state: CardDrag;
  readonly textLength: number;
}

export function Dragged(props: DraggedProps): JSX.Element {
  const { state, textLength } = untrack(() => ({ ...props }));
  const { card, themeId, mode, side, drag } = state;
  onWindowCapture("pointerup", (event) => {
    if (event.isPrimary) onRelease(state);
  });
  onWindowCapture("pointermove", (event) => {
    if (event.isPrimary) drag.update(event.x, event.y);
  });
  // An effect, because the card has moved by then.
  routedEffect(() => drag.transformSignal(), () => evaluateDragOver(state));
  routedOnCleanup(() => {
    state.elem = undefined;
  });
  const keepElement = (element: HTMLElement): void => {
    state.elem = element;
  };
  return (
    <PlayCard
      card={card}
      themeId={themeId}
      mode={mode}
      side={side}
      size="Matching"
      cardTextLen={textLength}
      flipped
      styleKind="dragging"
      hasTransform
      host={{ "data-testid": "matching.dragged", style: { transform: drag.transformSignal() }, ref: [keepElement, noSelection] }}
    />
  );
}
