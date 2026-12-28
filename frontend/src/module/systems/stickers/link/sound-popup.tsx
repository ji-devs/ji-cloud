// The popup in which an author records or uploads what a click on a sticker says.
//
// Consumers: groups/design/edit/kind/base/main/main-cover-poster.tsx. Cases: links.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { createMutable } from "../../../../lib/mutable";
import { routedOnCleanup } from "../../../../lib/routed";
import { ButtonRect } from "../../../../ui/button-rect/button-rect";
import { Dialog } from "../../../../ui/dialog/dialog";
import { FaButton } from "../../../../ui/fa-button/fa-button";
import { holdFocus } from "../../../../ui/keyboard";
import { PopupBody } from "../../../../ui/popup-body/popup-body";
import { leaveInput } from "../../audio-input/actions";
import { AudioInput } from "../../audio-input/audio-input";
import { createAudioInput } from "../../audio-input/state";
import type { Stickers } from "../state";
import styles from "./sound-popup.module.css";
import { linkTarget, setSound, type LinkedSticker, type StickerLinks } from "./state";

const STR_HEADING = "What should a click say?";
const STR_CLOSE = "Close";
const STR_DONE = "Done";
const STR_THEN_OPENS = "Students hear it first, then the activity opens.";
const STR_THEN_ENDS = "Students hear it first, then the JIG ends.";
const STR_ONLY_SOUND = "Students hear it when they click.";

export interface SoundPopupProps<T> {
  /** Both are read once. */
  stickers: Stickers<T>;
  links: StickerLinks;
}

/** Shows itself while a sticker gets its sound. */
export function SoundPopup<T>(props: SoundPopupProps<T>): JSX.Element {
  const { stickers, links } = untrack(() => ({ stickers: props.stickers, links: props.links }));
  return (
    <Show when={links.voicing.signal()} keyed>
      {(sticker) => (
        <Dialog onClose={() => links.voicing.set(null)}>
          <Sound stickers={stickers} links={links} sticker={sticker} />
        </Dialog>
      )}
    </Show>
  );
}

function Sound<T>(props: SoundPopupProps<T> & { readonly sticker: LinkedSticker }): JSX.Element {
  const { stickers, links, sticker } = untrack(() => ({ stickers: props.stickers, links: props.links, sticker: props.sticker }));
  let root: HTMLElement | undefined;
  holdFocus(() => root);
  const close = (): void => links.voicing.set(null);
  const problem = createMutable("");
  const input = createAudioInput({
    extAudio: () => sticker.audio.signal(),
    onAdd: (audio) => {
      problem.setNeq("");
      setSound(stickers, sticker, audio);
    },
    onDelete: () => setSound(stickers, sticker, undefined),
    onNoMicrophone: (message) => problem.set(message),
  });
  const hint = (): string => {
    const link = sticker.link.signal();
    const target = link === undefined ? undefined : linkTarget(links, link)?.kind;
    if (target === "Module") return STR_THEN_OPENS;
    return target === "Finish" ? STR_THEN_ENDS : STR_ONLY_SOUND;
  };
  // A recording that is still going is kept, as if they had pressed Stop.
  routedOnCleanup(() => leaveInput(input));

  return (
    <div class={styles["host"]} ref={(element) => { root = element; }} tabindex={-1} role="dialog" aria-modal="true" aria-label={STR_HEADING} data-testid="soundPopup">
      <PopupBody
        close={<FaButton icon="fa-regular fa-xmark" host={{ "data-slot": "close", "aria-label": STR_CLOSE, ref: onCapture("click", close) }} />}
        heading={<h3 data-slot="heading">{STR_HEADING}</h3>}
        body={
          <div class={styles["body"]} data-slot="body">
            <p class={styles["hint"]}>{hint()}</p>
            <AudioInput state={input} />
            <p class={styles["problem"]} role="alert">{input.addMethod.signal() === "Record" ? problem.signal() : ""}</p>
            <ButtonRect kind="filled" color="blue" host={{ class: styles["done"], "data-testid": "soundPopup.done", ref: onCapture("click", close) }}>
              {STR_DONE}
            </ButtonRect>
          </div>
        }
      />
    </div>
  );
}
