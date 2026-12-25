// The name question and the player of a play code (frontend/apps/crates/entry/kids/src/play_code/dom.rs).
// Consumers: pages/kids/kidzone. Cases: router.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { RouteTextDirection, TextDirection } from "../../../contract/index";
import { defaultJigPlayerOptions } from "../../../lib/asset";
import { onCapture } from "../../../lib/listen";
import { createMutable } from "../../../lib/mutable";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { PlayerPopup } from "../../../ui/player-popup/player-popup";
import { typedText } from "../../../ui/kidzone/typed-text";
import zoneStyles from "../kidzone/styles.module.css";
import { KidsStudentCodeName } from "./kids-student-code-name";
import { playerUrl, type PlayCode } from "./state";

const STR_NAME_PLACEHOLDER = "Type your name";
const STR_CLEAR_ICON = "×";
const STR_CLEAR = "Clear";
const STR_PLAY = "Play";

const ROUTE_DIRECTION: { readonly [key in TextDirection]: RouteTextDirection } = { ltr: "LeftToRight", rtl: "RightToLeft" };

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
        <NameInput onPlay={(name) => play.name.set(name)} />
      </Show>
    </div>
  );
}

// Legacy behavior: the page's rules for buttons and inputs win over the look the name screen gives them
// (frontend/apps/crates/entry/kids/src/kidzone/styles.css:16-19, PB-Q-kids-kidzone-20).
function NameInput(props: { readonly onPlay: (name: string) => void }): JSX.Element {
  // Well-formed, as a Rust String always was: half an emoji becomes U+FFFD, and encodeURIComponent would throw on it.
  const name = createMutable("");
  // Legacy behavior: a name of spaces is a name, and Enter does nothing
  // (frontend/apps/crates/entry/kids/src/play_code/dom.rs:64-70, PB-Q-kids-11).
  const play = (): void => {
    const typed = name.get();
    if (typed !== "") props.onPlay(typed);
  };
  return (
    <KidsStudentCodeName
      input={
        <input
          data-slot="input"
          class={zoneStyles["inZone"]}
          placeholder={STR_NAME_PLACEHOLDER}
          value={name.signal()}
          ref={(element) => onCapture("input", () => name.set(typedText(element)))(element)}
        />
      }
      clear={
        <button data-slot="clear" class={zoneStyles["inZone"]} ref={onCapture("click", () => name.set(""))}>
          <span class={zoneStyles["inZone"]} style={{ "font-size": "30px" }}>
            {STR_CLEAR_ICON}
          </span>
          {STR_CLEAR}
        </button>
      }
      play={
        <ButtonRect color="red" size="large" disabled={name.signal() === ""} host={{ "data-slot": "play", class: zoneStyles["inZone"], ref: onCapture("click", play) }}>
          {STR_PLAY}
          <FaIcon icon="fa-light fa-play" host={{ class: zoneStyles["inZone"], style: { color: "var(--main-yellow)", "font-size": "20px" } }} />
        </ButtonRect>
      }
    />
  );
}

function Jig(props: { /** Read once. */ readonly play: PlayCode; readonly onClose: () => void }): JSX.Element {
  const { id, settings, shareUrl, name } = props.play;
  const playersName = name.get();
  // Legacy behavior: with a signed URL only the options' draft_or_live counts; the rest reaches nobody
  // (frontend/apps/crates/entry/kids/src/play_code/dom.rs:82-91, PB-Q-kids-10).
  const playerOptions = {
    Jig: {
      ...defaultJigPlayerOptions("Live"),
      players_name: playersName,
      is_student: true,
      direction: ROUTE_DIRECTION[settings.direction],
      scoring: settings.scoring,
      drag_assist: settings.dragAssist,
    },
  };
  return <PlayerPopup assetId={{ jigId: id }} signedUrl={playerUrl(shareUrl, playersName)} playerOptions={playerOptions} onClose={() => props.onClose()} />;
}
