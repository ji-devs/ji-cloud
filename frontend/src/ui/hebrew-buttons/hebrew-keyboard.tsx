// The on-screen Hebrew keyboard: each key types into the control that has the focus.
//
// Owns: elements/src/core/hebrew-buttons/hebrew-keyboard/{hebrew-keyboard,letter,niqqud,punctuation,cantillations,
// buttons}.ts. A click on it gives the focus back to the control that lost it.
// Consumers: ./hebrew-buttons.tsx. ui/input-textarea-content finds it by data-component, to stay in edit mode.
// The rich-text editor has its own insertion: ./keyboard-target.ts.
// Cases: hebrew-buttons.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { createMutable } from "../../lib/mutable";
import { AnchoredOverlayAbsolute } from "../anchored-overlay-absolute/anchored-overlay-absolute";
import { FaIcon } from "../fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import styles from "./hebrew-keyboard.module.css";
import { keyboardTargetOf } from "./keyboard-target";
import { CANTILLATIONS, LETTERS, NIQQUDS, PUNCTUATIONS, type KeyInfo } from "./keyboard-keys";

const STR_DRAG_ME = "Drag me around";
const STR_DELETE = "Erase";
const STR_ENTER = "Enter";
const STR_SPACE = "Space";
const STR_SPACE_KEY = "רווח";
const STR_CANTILLATIONS = "Taamai mikra";
const STR_CANTILLATIONS_KEY = "טעמי מקרא";

const IMAGE_FOLDER = "module/_common/edit/widgets/hebrew-keyboard";

/** The two letters that leave room for the enter key, which reaches into their row. */
const SECOND_COLUMN_LETTERS: readonly string[] = ["tet", "fay"];

type TextControl = HTMLInputElement | HTMLTextAreaElement;

function focusedControl(): TextControl | undefined {
  const element = document.activeElement;
  return element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement ? element : undefined;
}

/** The control's own listeners take these as typing; they bubble because Solid's input listener is at the document. */
function report(control: TextControl): void {
  control.dispatchEvent(new Event("input", { bubbles: true }));
  control.dispatchEvent(new Event("change", { bubbles: true }));
}

function typeChar(char: string): void {
  const editor = keyboardTargetOf(document.activeElement);
  if (editor !== undefined) {
    editor.setTextAtSelection(char);
    return;
  }
  const control = focusedControl();
  if (control === undefined) return;
  const start = control.selectionStart ?? 0;
  const end = control.selectionEnd ?? 0;
  // The browser applies maxlength only to real typing. A key that does not fit still removes the selected text.
  const fits = control.maxLength < 0 || control.value.length - (end - start) + char.length <= control.maxLength;
  control.setRangeText(fits ? char : "", start, end, "end");
  report(control);
}

function erase(): void {
  const editor = keyboardTargetOf(document.activeElement);
  if (editor !== undefined) {
    editor.triggerBackspace();
    return;
  }
  const control = focusedControl();
  if (control === undefined) return;
  const start = control.selectionStart ?? 0;
  const end = control.selectionEnd ?? 0;
  if (start === end) {
    if (start === 0) return;
    // Legacy behavior: elements/src/core/hebrew-buttons/hebrew-keyboard/hebrew-keyboard.ts:241 (PB-T070-cards-keyboard-erase-unit):
    // one UTF-16 unit goes, so a character of two units leaves half of itself.
    control.value = control.value.slice(0, start - 1) + control.value.slice(start);
    control.setSelectionRange(start - 1, start - 1);
  } else {
    control.setRangeText("", start, end, "end");
  }
  report(control);
}

/** A focus that arrives here goes back to where it came from. */
function returnFocus(event: FocusEvent): void {
  if (event.relatedTarget instanceof HTMLElement) event.relatedTarget.focus();
}

export interface HebrewKeyboardProps {
  /** Its onFocusIn would replace the keyboard's own. */
  host?: Omit<HostProps, "onFocusIn"> | undefined;
}

export function HebrewKeyboard(props: HebrewKeyboardProps): JSX.Element {
  const root = hostAttrs("HebrewKeyboard", styles["host"], () => props.host);
  const cantillationsOpen = createMutable(false);
  return (
    <span {...root} data-testid="hebrew.keyboard" tabindex={0} onFocusIn={returnFocus}>
      <div class={styles["main"]}>
        <div class={[styles["row"], styles["row1"]]}>
          <button type="button" class={styles["key"]} onClick={erase}>
            <span class={styles["tooltip"]} data-testid="hebrew.keyTooltip">{STR_DELETE}</span>
            <ImgUi path={`${IMAGE_FOLDER}/delete.svg`} />
          </button>
          <For each={LETTERS.slice(0, 11)}>{letterKey}</For>
        </div>
        <div class={[styles["row"], styles["row2"]]}>
          <div class={styles["enterWrapper"]}>
            <button type="button" class={styles["enter"]} onClick={() => typeChar("\n")}>
              <ImgUi path={`${IMAGE_FOLDER}/enter.svg`} host={{ class: styles["enterImage"] }} />
            </button>
            <span class={styles["tooltip"]} data-testid="hebrew.keyTooltip">{STR_ENTER}</span>
          </div>
          <For each={LETTERS.slice(11, 23)}>{letterKey}</For>
        </div>
        <div class={[styles["row"], styles["row3"]]}>
          <span />
          <For each={LETTERS.slice(23)}>{letterKey}</For>
        </div>
        <div class={[styles["row"], styles["row4"]]}>
          <For each={NIQQUDS}>{(key) => markKey(key, "niqqud")}</For>
        </div>
        <div class={[styles["row"], styles["row5"]]}>
          <AnchoredOverlayAbsolute
            positionY="center"
            positionX="left-out"
            host={{ "data-testid": "hebrew.cantillations" }}
            open={cantillationsOpen.signal()}
            onClose={() => cantillationsOpen.setNeq(false)}
            anchor={
              <button
                type="button"
                class={[styles["key"], styles["cantillationsKey"]]}
                data-open={cantillationsOpen.signal() ? "" : undefined}
                onClick={() => cantillationsOpen.set(!cantillationsOpen.get())}
              >
                <span class={styles["tooltip"]} data-testid="hebrew.keyTooltip">{STR_CANTILLATIONS}</span>
                {STR_CANTILLATIONS_KEY}
              </button>
            }
            overlay={
              <div class={styles["cantillations"]}>
                <For each={CANTILLATIONS}>{(key) => markKey(key, "cantillation")}</For>
              </div>
            }
          />
          <button type="button" class={styles["key"]} onClick={() => typeChar(" ")}>
            <span class={styles["tooltip"]} data-testid="hebrew.keyTooltip">{STR_SPACE}</span>
            {STR_SPACE_KEY}
          </button>
          <For each={PUNCTUATIONS}>
            {(key) => (
              <button type="button" class={styles["key"]} onClick={() => typeChar(key.char)}>
                <span class={styles["tooltip"]} data-testid="hebrew.keyTooltip">{key.name}</span>
                <ImgUi path={`${IMAGE_FOLDER}/punctuation-${key.id}.svg`} host={{ class: styles["keyImage"] }} />
              </button>
            )}
          </For>
        </div>
      </div>
      <div class={styles["under"]}>
        <FaIcon icon="fa-solid fa-grip-dots" /> {STR_DRAG_ME}
      </div>
    </span>
  );
}

function letterKey(key: KeyInfo): JSX.Element {
  return (
    <button
      type="button"
      class={[styles["key"], SECOND_COLUMN_LETTERS.includes(key.id) ? styles["secondColumn"] : undefined]}
      onClick={() => typeChar(key.char)}
    >
      <span class={styles["tooltip"]} data-testid="hebrew.keyTooltip">{key.name}</span>
      {key.char}
    </button>
  );
}

/** A mark that joins a letter, drawn on a dotted square that stands for the letter. */
function markKey(key: KeyInfo, kind: "niqqud" | "cantillation"): JSX.Element {
  return (
    <button type="button" class={styles["key"]} onClick={() => typeChar(key.char)}>
      <span class={styles["tooltip"]} data-testid="hebrew.keyTooltip">{key.name}</span>
      <span class={styles["letterPlaceholder"]} />
      <ImgUi path={`${IMAGE_FOLDER}/${kind}-${key.id}.svg`} host={{ class: styles["keyImage"] }} />
    </button>
  );
}
