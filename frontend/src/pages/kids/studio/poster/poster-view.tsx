// Making a talking poster (frontend/apps/crates/entry/kids/src/kidzone/studio/poster.rs:118-159).
//
// Consumer: editor-view.tsx. Cases: poster.test.tsx.
import type { JSX } from "@solidjs/web";
import { trimText } from "../../../../lib/module-body/word-puzzles/domain";
import styles from "../../kidzone/styles.module.css";
import { AREA_LIMITS } from "../scene/geometry";
import { Scene } from "../scene/scene";
import { change, type Studio } from "../state";
import { StudioKeys } from "../studio-keys";
import { TypedInput } from "../typed-input";
import { VoiceBox } from "../voice/voice-box";
import { fontSize, type PosterEditor } from "./state";

const STR_WORDS = "Words on my poster";
const STR_VOICE = "What does your poster say?";
const STR_RECORDING_OF = "the poster";

const WORDS_CHARS = 60;

export function PosterView(props: { editor: PosterEditor; studio: Studio }): JSX.Element {
  const { editor, studio } = props;
  // Out of a width of 1920, as in the player
  const words = (): JSX.Element => (
    <p class={styles["posterWords"]} data-slot="poster-words" dir="auto" style={{ "font-size": `${fontSize(trimText(editor.words.signal())) / 19.2}cqw` }}>
      {editor.words.signal()}
    </p>
  );
  return (
    <div class={styles["editor"]}>
      <Scene studio={studio} picture={editor.picture} limits={AREA_LIMITS} things={words} />
      {/* Young students have the recording */}
      {!studio.young && (
        <>
          <label class={styles["field"]}>
            {STR_WORDS}
            <TypedInput text={editor.words} onChange={() => change(studio)} maxLength={WORDS_CHARS} />
          </label>
          <StudioKeys />
        </>
      )}
      <div class={styles["field"]}>
        {STR_VOICE}
        <VoiceBox voice={editor.voice} studio={studio} what={STR_RECORDING_OF} />
      </div>
    </div>
  );
}
