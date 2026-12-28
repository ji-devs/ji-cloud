// A pair of cards: two boxes with a recording each, and the button that removes them
// (frontend/apps/crates/entry/kids/src/kidzone/studio/cards/dom.rs:85-202).
//
// Consumer: cards-view.tsx. Cases: cards.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { moduleImageUrl } from "../../../../lib/path";
import { emitted, routedMemo } from "../../../../lib/routed";
import { Icon } from "../../kidzone/icon";
import styles from "../../kidzone/styles.module.css";
import { openPicker } from "../pictures/actions";
import { change, isBusy, type Studio } from "../state";
import { TypedInput } from "../typed-input";
import { VoiceBox } from "../voice/voice-box";
import { isPicture, MIN_ROWS, type CardsEditor, type Row, type Side, type Sides } from "./state";

const STR_REMOVE = "remove";
const STR_WORD_LABELS = ["first word", "second word"] as const;
const STR_PICTURE_LABELS = ["first picture", "second picture"] as const;
const STR_RECORDING_OF = ["the first card in this row", "the second card in this row"] as const;
const STR_FIRST_WORD = "First word";
const STR_SECOND_WORD = "Goes with it";
const STR_WORD = "Word";
const STR_PICTURE = "Picture";
const STR_LONGEST = "That’s as long as it can be.";

/** The longest word on a card (cards/dom.rs:25) */
const WORD_CHARS = 40;

export interface CardRowProps {
  /** Everything but the index is read once. */
  editor: CardsEditor;
  studio: Studio;
  row: Row;
  index: number;
  isQuiz: boolean;
}

type BoxProps = CardRowProps & { side: Side };

/** Says which row something is in, also after another row is removed. */
const rowLabel = (index: number, what: string): string => `Row ${index + 1}, ${what}`;

export function CardRow(props: CardRowProps): JSX.Element {
  const { editor, studio, row } = props;
  // Boxed: choosing the same sides again makes the boxes anew.
  const shown = routedMemo(() => ({ sides: editor.sides.signal() }));
  const box = (side: Side, sides: Sides): JSX.Element => (isPicture(sides, side) ? <PictureBox {...props} side={side} /> : <WordBox {...props} side={side} />);
  const card = (side: Side): JSX.Element => (
    <div class={styles["side"]}>
      <Show when={emitted(shown)} keyed>
        {({ sides }) => box(side, sides)}
      </Show>
      <VoiceBox voice={row.voices[side]} studio={studio} what={STR_RECORDING_OF[side]} />
    </div>
  );
  const remove = (): void => {
    editor.rows.set(editor.rows.get().filter((other) => other !== row));
    change(studio);
  };
  return (
    <li>
      {card(0)}
      {card(1)}
      <button
        class={styles["remove"]}
        type="button"
        aria-label={rowLabel(props.index, STR_REMOVE)}
        // It could be this row that's being recorded
        disabled={isBusy(studio) || editor.rows.signal().length <= MIN_ROWS}
        ref={onCapture("click", remove)}
      >
        <Icon name="fa-regular fa-trash-can" />
      </button>
    </li>
  );
}

function WordBox(props: BoxProps): JSX.Element {
  const { studio, row, side } = props;
  const placeholder = (): string => {
    // Has headings instead
    if (props.isQuiz) return "";
    if (props.editor.sides.signal() !== "Words") return STR_WORD;
    return side === 0 ? STR_FIRST_WORD : STR_SECOND_WORD;
  };
  const type = (word: string): void => {
    change(studio);
    if (word.length >= WORD_CHARS) studio.error.set(STR_LONGEST);
  };
  return (
    <TypedInput
      class={styles["box"]}
      slot="box"
      text={row.words[side]}
      onChange={type}
      maxLength={WORD_CHARS}
      label={rowLabel(props.index, STR_WORD_LABELS[side])}
      placeholder={placeholder()}
    />
  );
}

function PictureBox(props: BoxProps): JSX.Element {
  const { studio, row, side } = props;
  const picture = row.pictures[side];
  const choose = (): void => openPicker(studio, row.words[side === 0 ? 1 : 0].get(), (image) => picture.set(image));
  // Boxed: choosing the same picture again shows it anew.
  const shown = routedMemo(() => ({ image: picture.signal() }));
  return (
    <button class={styles["box"]} data-slot="box" type="button" aria-label={rowLabel(props.index, STR_PICTURE_LABELS[side])} ref={onCapture("click", choose)}>
      <Show when={emitted(shown)} keyed>
        {({ image }) =>
          image === null ? (
            <span>
              <Icon name="fa-regular fa-image" />
              {STR_PICTURE}
            </span>
          ) : (
            <span class={styles["chosen"]}>
              <img alt="" src={moduleImageUrl(image.lib, image.kind, "Resized", image.id)} />
            </span>
          )
        }
      </Show>
    </button>
  );
}
