// The window that finds a picture (frontend/apps/crates/entry/kids/src/kidzone/studio/pictures.rs:139-272).
//
// Consumer: studio.tsx. Cases: pictures.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { Image } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import { moduleImageUrl } from "../../../../lib/path";
import { routedOnCleanup, routedOnSettled } from "../../../../lib/routed";
import { typedText } from "../../../../ui/kidzone/typed-text";
import { Icon } from "../../kidzone/icon";
import { Said } from "../../kidzone/said";
import styles from "../../kidzone/styles.module.css";
import type { Studio } from "../state";
import { searchPictures, showMore, takeFile, takePicture } from "./actions";
import type { Picker, Search } from "./state";

const STR_TITLE = "Find a picture";
const STR_SPOKEN = "Find a picture. Tap My own to use one from this device.";
const STR_LOOK_FOR = "What to look for";
const STR_EXAMPLE = "Apple";
const STR_FIND = "Find";
const STR_OWN = "My own";
const STR_LOOKING = "Looking for pictures";
const STR_NONE = "No pictures here. Try another word.";
const STR_MORE = "More pictures";
const STR_CLOSE = "Close";

export interface PictureWindowProps {
  /** Both are read once: another search window is another picker. */
  picker: Picker;
  studio: Studio;
}

export function PictureWindow(props: PictureWindowProps): JSX.Element {
  const { picker, studio } = props;
  let dialog: HTMLDialogElement | undefined;
  let box: HTMLInputElement | undefined;
  const close = (): void => studio.window.set(null);
  const submit = (event: Event): void => {
    event.preventDefault();
    searchPictures(picker);
  };
  const type = (input: HTMLInputElement): void => {
    input.value = picker.words.get();
    box = input;
    onCapture("input", () => picker.words.set(typedText(input)))(input);
  };
  routedOnSettled(() => {
    dialog?.showModal();
    box?.focus();
  });
  // Closing it, not only removing it, puts the focus back where it was.
  routedOnCleanup(() => dialog?.close());
  return (
    <dialog class={[styles["window"], styles["picker"]]} aria-labelledby="window-title" ref={[(element) => (dialog = element), onCapture("cancel", close)]}>
      <Said words={() => STR_SPOKEN}>
        <h2 id="window-title">{STR_TITLE}</h2>
      </Said>
      <form class={styles["find"]} ref={onCapture("submit", submit, { passive: false })}>
        <input type="search" dir="auto" maxlength="80" aria-label={STR_LOOK_FOR} placeholder={STR_EXAMPLE} ref={type} />
        <button class={styles["button"]} type="submit">
          {STR_FIND}
        </button>
      </form>
      <div class={styles["choices"]}>
        <OwnPicture picker={picker} studio={studio} />
      </div>
      <p class={styles["error"]} role="alert">
        {picker.error.signal() ?? ""}
      </p>
      <Show when={picker.search.signal()} keyed>
        {(search) => results(props, search)}
      </Show>
      <button class={styles["textButton"]} type="button" ref={onCapture("click", close)}>
        {STR_CLOSE}
      </button>
    </dialog>
  );
}

function results({ picker, studio }: PictureWindowProps, search: Search): JSX.Element {
  switch (search.type) {
    case "Failed":
      return undefined;
    case "Looking":
      return <progress aria-label={STR_LOOKING} />;
    case "Done":
      if (search.found.pictures.get().length === 0) return <p>{STR_NONE}</p>;
      return (
        <div class={styles["results"]}>
          <div class={styles["found"]} data-slot="found">
            <For each={search.found.pictures.signal()}>{(image, index) => <FoundPicture picker={picker} studio={studio} image={image} number={index() + 1} />}</For>
          </div>
          <Show when={picker.nextPage.signal() !== null}>
            <button class={styles["textButton"]} type="button" ref={onCapture("click", () => showMore(picker, search.found))}>
              {STR_MORE}
            </button>
          </Show>
        </div>
      );
  }
}

/** Opens the device's own file or camera chooser. */
function OwnPicture(props: PictureWindowProps): JSX.Element {
  const { picker, studio } = props;
  const take = (input: HTMLInputElement): void =>
    onCapture("change", () => {
      const file = input.files?.[0];
      if (file === undefined) return;
      // So that choosing the same file again counts as a change
      input.value = "";
      takeFile(picker, studio, file);
    })(input);
  return (
    <label class={[styles["choice"], styles["own"]]}>
      <Icon name="fa-regular fa-image" />
      {STR_OWN}
      <input type="file" accept="image/*" disabled={picker.busy.signal()} ref={take} />
    </label>
  );
}

function FoundPicture(props: PictureWindowProps & { image: Image; number: number }): JSX.Element {
  const { picker, studio, image } = props;
  return (
    <button type="button" aria-label={`Picture ${props.number}`} disabled={picker.busy.signal()} ref={onCapture("click", () => takePicture(picker, studio, image))}>
      <img alt="" loading="lazy" src={moduleImageUrl(image.lib, image.kind, "Thumbnail", image.id)} />
    </button>
  );
}
