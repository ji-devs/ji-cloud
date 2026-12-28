// The cards of a Matching round: the top cards with the place under them, the bottom cards, and the one that is dragged.
//
// Owns: entry/module/matching/play/src/base/game/card/state.rs.
// Consumers: ./actions.ts, ./card.tsx, ../state.ts. Cases: ../game.test.tsx.
import type { CardsCard, CardsMode, ThemeId } from "../../../../../../../contract/index";
import { Drag } from "../../../../../../../lib/drag";
import { boundsFromRect, type Bounds } from "../../../../../../../lib/math/bounds";
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";
import { negateSide, type Side } from "../../../../../../groups/cards/lookup";
import type { CardPairId, Game } from "../state";

interface CardOfPair {
  readonly game: Game;
  readonly card: CardsCard;
  readonly pairId: number;
  readonly side: Side;
  readonly themeId: ThemeId;
  readonly mode: CardsMode;
}

/** The place under a top card: empty, or its card landed there. */
export type TopPhase = { readonly kind: "Empty"; readonly dragOver: Mutable<boolean> } | { readonly kind: "Landed" };

export interface CardTop extends CardOfPair {
  /** The card that belongs under it, and its pair: that of another place after an exchange with a card that is as right. */
  other: CardsCard;
  otherPairId: number;
  readonly phase: Mutable<TopPhase>;
  /** The element of the empty place. */
  elem: HTMLElement | undefined;
}

/** "Remove": the card is under the pointer, and a pale one marks its place. */
export type BottomPhase = "Show" | "Remove" | "Landed";

export interface CardBottom extends CardOfPair {
  readonly phase: Mutable<BottomPhase>;
  /** How often it was dropped on a wrong place. */
  triedCount: number;
}

export interface CardDrag extends CardOfPair {
  readonly drag: Drag<null>;
  elem: HTMLElement | undefined;
}

function cardOfPair(game: Game, pair: CardPairId, side: Side): CardOfPair {
  const { themeId, mode } = game.base;
  return { game, card: side === "left" ? pair.left : pair.right, pairId: pair.id, side, themeId, mode };
}

export function createCardTop(game: Game, pair: CardPairId): CardTop {
  const side: Side = game.base.settings.swap ? "right" : "left";
  return {
    ...cardOfPair(game, pair, side),
    other: cardOfPair(game, pair, negateSide(side)).card,
    otherPairId: pair.id,
    phase: createMutable<TopPhase>({ kind: "Empty", dragOver: createMutable(false) }),
    elem: undefined,
  };
}

export function createCardBottom(game: Game, pair: CardPairId): CardBottom {
  return { ...cardOfPair(game, pair, game.base.settings.swap ? "left" : "right"), phase: createMutable<BottomPhase>("Show"), triedCount: 0 };
}

export function setDragOver({ phase }: CardTop, isDragOver: boolean): void {
  const now = phase.get();
  if (now.kind === "Empty") now.dragOver.setNeq(isDragOver);
}

export function isDragOver({ phase }: CardTop): boolean {
  const now = phase.get();
  return now.kind === "Empty" && now.dragOver.get();
}

export function isLanded({ phase }: CardTop): boolean {
  return phase.get().kind === "Landed";
}

/** CardDrag::new: anchored where the pointer is on `element`, the place the card is taken from. */
export function createCardDrag({ game, card, pairId, side, themeId, mode }: CardBottom, element: Element, x: number, y: number): CardDrag {
  return { game, card, pairId, side, themeId, mode, drag: Drag.newAnchorElementResize(x, y, element, true, null), elem: undefined };
}

export function dragBounds({ elem }: CardDrag): Bounds | undefined {
  return elem === undefined ? undefined : boundsFromRect(elem.getBoundingClientRect());
}
