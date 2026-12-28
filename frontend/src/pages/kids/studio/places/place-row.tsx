// What a place says, or a question (frontend/apps/crates/entry/kids/src/kidzone/studio/places.rs:211-274).
//
// Consumer: places-view.tsx. Cases: places.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../../lib/listen";
import { Icon } from "../../kidzone/icon";
import styles from "../../kidzone/styles.module.css";
import { change, isBusy } from "../state";
import { TypedInput } from "../typed-input";
import { VoiceBox } from "../voice/voice-box";
import type { PlaceSpotProps } from "./place-spot";
import { removePlace, STR_NAME, WORD_CHARS } from "./state";

const STR_WHERE = "Where is the…?";
const STR_WORD = "Word";
const STR_TAP_NOW = "Now tap the right place in the picture.";

export function PlaceRow(props: PlaceSpotProps): JSX.Element {
  const { editor, studio, place, number } = props;
  const isQuestion = editor.asks === "Questions";
  const name = `${STR_NAME[editor.asks]} ${number}`;
  const lowerName = name.toLowerCase();
  // The last question stays
  const least = isQuestion ? 2 : 1;
  const choose = (): void => editor.chosen.set(place);
  const isChosen = (): boolean => editor.chosen.signal() === place;
  return (
    <li class={isChosen() ? styles["chosenRow"] : undefined} ref={onCapture("focusin", choose)}>
      <button class={styles["number"]} type="button" aria-label={`Choose ${lowerName}`} aria-pressed={isChosen() ? "true" : "false"} ref={onCapture("click", choose)}>
        {number}
      </button>
      <div class={styles["says"]}>
        {/* Young students have the recording */}
        {!studio.young && (
          <TypedInput
            class={styles["box"]}
            slot="box"
            text={place.words}
            onChange={() => change(studio)}
            maxLength={WORD_CHARS[editor.asks]}
            label={`${name}, words`}
            placeholder={isQuestion ? STR_WHERE : STR_WORD}
          />
        )}
        <VoiceBox voice={place.voice} studio={studio} what={lowerName} />
        {isQuestion && <p class={styles["tip"]}>{place.isPlaced.signal() ? "" : STR_TAP_NOW}</p>}
      </div>
      <button
        class={styles["remove"]}
        type="button"
        aria-label={`Remove ${lowerName}`}
        disabled={isBusy(studio) || editor.places.signal().length < least}
        ref={onCapture("click", () => removePlace(editor, studio, place))}
      >
        <Icon name="fa-regular fa-trash-can" />
      </button>
    </li>
  );
}
