// What a card shows: its text at the size the module's longest text allows, its image, or the empty image.
//
// Owns: components/src/module/_groups/cards/play/card/dom/common.rs (Size and its id, StyleKind, SimpleTransform,
// render_media) and the card-text element (elements/src/module/_groups/cards/play/card/text.ts).
// Consumers: card.tsx, empty.tsx and the four card kinds. Effect and StyleKind are in ../../helpers.ts.
// Cases: card.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { CardsCard, Image, MediaLibrary } from "../../../../../contract/index";
import { getCardTextLength } from "../../../../../lib/module-body/cards";
import { DIR_AUTO } from "../../../../../ui/direction";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import { ImgJi } from "../../../../../ui/img-ji/img-ji";
import { ImgUi } from "../../../../../ui/img-ui/img-ui";
import { getCardFontSize, type Size } from "../../lookup";
import styles from "./card-text.module.css";

/** Size::as_str_id (common.rs:20). The card styles select on it. */
export const SIZE_ID: Readonly<Record<Size, string>> = {
  Memory: "memory",
  Flashcards: "flashcards",
  QuizOption: "quiz-option",
  QuizTarget: "quiz-target",
  Matching: "matching",
};

export interface SimpleTransform {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

/** MediaLibrary::to_str (shared/rust/src/media.rs:69). */
const LIBRARY_ID = { Global: "global", User: "user", Web: "web" } as const satisfies Record<MediaLibrary, string>;

export interface CardTextProps {
  readonly value?: string;
  /** A CSS length. Default "40rem". */
  readonly fontSize?: string;
  readonly host?: HostProps;
}

export function CardText(props: CardTextProps): JSX.Element {
  const root = hostAttrs("CardText", undefined, () => props.host);
  return (
    <span {...root}>
      <span class={styles["text"]} dir={DIR_AUTO} style={{ "font-size": props.fontSize ?? "40rem" }}>
        {props.value ?? ""}
      </span>
    </span>
  );
}

export interface CardMediaProps {
  readonly card: CardsCard;
  readonly size: Size;
  /** The longest text of the cards shown together; this card's own length when absent. */
  readonly cardTextLen?: number | undefined;
  /** The slot name the media takes in the card. */
  readonly slot?: string;
}

/** render_media (common.rs:68). */
export function CardMedia(props: CardMediaProps): JSX.Element {
  const host = (testId: string): HostProps => ({ "data-testid": testId, ...(props.slot === undefined ? {} : { "data-slot": props.slot }) });
  const text = (): string | undefined => ("Text" in props.card.card_content ? props.card.card_content.Text : undefined);
  const image = (): Image | null => ("Image" in props.card.card_content ? props.card.card_content.Image : null);
  return (
    <Show
      when={text() !== undefined}
      fallback={
        <Show when={image()} fallback={<ImgUi host={host("cards.cardImage")} path="core/_common/image-empty.svg" />}>
          {(shown) => <ImgJi host={host("cards.cardImage")} id={shown().id} lib={LIBRARY_ID[shown().lib]} kind={shown().kind} />}
        </Show>
      }
    >
      <CardText host={host("cards.cardText")} value={text() ?? ""} fontSize={getCardFontSize(props.cardTextLen ?? getCardTextLength(props.card), props.size)} />
    </Show>
  );
}
