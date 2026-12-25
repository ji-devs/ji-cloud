// The name question and the player of a play code (frontend/apps/crates/entry/kids/src/play_code/dom.rs).
// Consumers: pages/kids/kidzone. Cases: router.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { defaultJigPlayerOptions } from "../../../lib/asset";
import { onCapture } from "../../../lib/listen";
import { createMutable } from "../../../lib/mutable";
import { trim } from "../../../lib/trim";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { PlayerPopup } from "../../../ui/player-popup/player-popup";
import { typedText } from "../../../ui/kidzone/typed-text";
import { KidsStudentCodeName } from "./kids-student-code-name";
import { playerUrl, type PlayCode } from "./state";

const STR_NAME_PLACEHOLDER = "Type your name";
const STR_CLEAR_ICON = "×";
const STR_CLEAR = "Clear";
const STR_PLAY = "Play";
const STR_DIFFERENT_CODE = "Different code";

/** A name fits on one line of the teacher's report. */
const MAX_NAME_CHARS = 60;

export interface PlayCodeViewProps {
  /** Read once. */
  play: PlayCode;
  onClose: () => void;
}

export function PlayCodeView(props: PlayCodeViewProps): JSX.Element {
  const { play } = props;
  return (
    <div>
      <Show when={play.askName && play.name.signal() === null} fallback={<Jig play={play} onClose={() => props.onClose()} />}>
        <NameInput onPlay={(name) => play.name.set(name)} onBack={() => props.onClose()} />
      </Show>
    </div>
  );
}

function NameInput(props: { readonly onPlay: (name: string) => void; readonly onBack: () => void }): JSX.Element {
  // Well-formed, as a Rust String always was: half an emoji becomes U+FFFD, and encodeURIComponent would throw on it.
  const name = createMutable("");
  const play = (event: Event): void => {
    // The page would load again.
    event.preventDefault();
    const typed = trim(name.get());
    if (typed !== "") props.onPlay(typed);
  };
  return (
    <KidsStudentCodeName
      onSubmit={play}
      back={
        <button data-slot="back" type="button" ref={onCapture("click", () => props.onBack())}>
          <FaIcon icon="fa-solid fa-angle-left" />
          {STR_DIFFERENT_CODE}
        </button>
      }
      input={
        <input
          data-slot="input"
          aria-label={STR_NAME_PLACEHOLDER}
          autocomplete="off"
          maxlength={MAX_NAME_CHARS}
          placeholder={STR_NAME_PLACEHOLDER}
          value={name.signal()}
          ref={(element) => onCapture("input", () => name.set(typedText(element)))(element)}
        />
      }
      clear={
        <button data-slot="clear" type="button" ref={onCapture("click", () => name.set(""))}>
          <span style={{ "font-size": "30px" }}>
            {STR_CLEAR_ICON}
          </span>
          {STR_CLEAR}
        </button>
      }
      play={
        <ButtonRect color="red" size="large" disabled={trim(name.signal()) === ""} host={{ "data-slot": "play", ref: onCapture("click", play, { passive: false }) }}>
          {STR_PLAY}
          <FaIcon icon="fa-light fa-play" host={{ style: { color: "var(--main-yellow)", "font-size": "20px" } }} />
        </ButtonRect>
      }
    />
  );
}

function Jig(props: { /** Read once. */ readonly play: PlayCode; readonly onClose: () => void }): JSX.Element {
  const { id, shareUrl, name } = props.play;
  // The other settings of the play come from the server, by the address.
  const playerOptions = { Jig: { ...defaultJigPlayerOptions("Live"), is_student: true } };
  return <PlayerPopup assetId={{ jigId: id }} signedUrl={playerUrl(shareUrl, name.get())} playerOptions={playerOptions} onClose={() => props.onClose()} />;
}
