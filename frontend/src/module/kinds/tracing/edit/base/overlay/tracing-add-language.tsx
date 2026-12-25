// "Add another language": its name, its writing direction, and its letters, from a font file that is read here or from pictures.
//
// Owns: tracing-add-language of elements/src/module/tracing/edit/dialogs.ts. Consumers: overlay.tsx. Cases: overlay.test.tsx.
import type { JSX } from "@solidjs/web";
import { createUniqueId, For, Show } from "solid-js";
import { rethrowIfCrash } from "../../../../../../lib/crash";
import { createMutable } from "../../../../../../lib/mutable";
import { routedOnSettled } from "../../../../../../lib/routed";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { hostAttrs } from "../../../../../../ui/host";
import { STR_CANCEL } from "../../strings";
import type { NewLanguage } from "../alphabets";
import styles from "./dialog.module.css";
import { MAX_FONT_BYTES, parseFont, readFont, type FontGlyph, type FontResult } from "./font";
import { LanguageDialog } from "./language-dialog";

const STR_ADD_TITLE = "Add another language";
const STR_NAME = "Language name";
const STR_DIRECTION = "Writing direction";
const STR_LTR = "Left → right";
const STR_RTL = "Right → left";
const STR_LETTERS = "Letters";
const STR_SOURCE_FONT = "Upload a font";
const STR_SOURCE_PICTURES = "Upload letter pictures";
const STR_FONT_FILE = "Font file (.ttf, .otf, .woff; up to 10 MB)";
const STR_FONT_TOO_LARGE = "The font file is larger than 10 MB.";
const STR_FONT_NO_LETTERS = "No letters were found in this font.";
const STR_FONT_UNREADABLE = "This font file could not be read.";
const STR_LETTERS_FOUND = "letters found";
const STR_HAS_CAPITALS = "Does this alphabet have capital letters?";
const STR_YES = "Yes";
const STR_NO = "No";
const STR_PICTURES = "Letter pictures";
const STR_UPLOADING = "Uploading…";
const STR_LETTER = "Letter";
const STR_REMOVE = "Remove letter";
const STR_SUBMIT = "Add language and draw strokes";

const RTL_SCRIPTS: readonly string[] = ["Hebrew", "Arabic"];

export interface TracingAddLanguageProps {
  /** The pictures that are uploaded so far, in order. */
  readonly pictures: readonly { readonly url: string }[];
  readonly uploading: boolean;
  readonly saving: boolean;
  readonly error: string;
  readonly onPictures: (files: readonly File[]) => void;
  readonly onRemovePicture: (index: number) => void;
  readonly onAdd: (language: NewLanguage) => void;
  readonly onClose: () => void;
}

interface RadiosProps<Value> {
  readonly legend: string;
  readonly options: readonly { readonly value: Value; readonly label: string }[];
  readonly value: Value;
  readonly onPick: (value: Value) => void;
}

function Radios<Value>(props: RadiosProps<Value>): JSX.Element {
  const name = createUniqueId();
  return (
    <fieldset class={styles["group"]}>
      <legend class={styles["label"]}>{props.legend}</legend>
      <div class={styles["row"]}>
        <For each={props.options}>
          {({ value, label }) => (
            <label>
              <input data-shadow type="radio" name={name} form="" checked={value === props.value} onChange={() => props.onPick(value)} />{" "}
              {label}
            </label>
          )}
        </For>
      </div>
    </fieldset>
  );
}

export function TracingAddLanguage(props: TracingAddLanguageProps): JSX.Element {
  const root = hostAttrs("TracingAddLanguage", styles["host"], () => undefined);
  const nameId = createUniqueId();
  const name = createMutable("");
  const direction = createMutable<"ltr" | "rtl">("ltr");
  const source = createMutable<"font" | "pictures">("font");
  const font = createMutable<FontResult | null>(null);
  const fontError = createMutable("");
  const hasCapitals = createMutable(true);
  const labels = createMutable<readonly string[]>([]);
  /** Whether the direction is that of the font, and not a choice of the teacher. */
  let isFontDirection = false;
  let nameInput: HTMLInputElement | undefined;
  routedOnSettled(() => nameInput?.focus());

  /** Without capitals, the small letters of a font that has both. */
  const lettersOf = (result: FontResult | null, withCapitals: boolean): readonly FontGlyph[] => {
    if (result === null) return [];
    if (!result.hasBothCases || withCapitals) return result.glyphs;
    return result.glyphs.filter((glyph) => glyph.case === "lower").map((glyph) => ({ ...glyph, case: null }));
  };
  const letters = (): readonly FontGlyph[] => lettersOf(font.signal(), hasCapitals.signal());
  const labelAt = (list: readonly string[], index: number): string => (list[index] ?? "").trim();
  const canSubmit = (): boolean => {
    if (name.signal().trim() === "" || props.saving || props.uploading) return false;
    if (source.signal() === "font") return letters().length > 0;
    return props.pictures.length > 0 && props.pictures.every((_, i) => labelAt(labels.signal(), i) !== "");
  };

  async function onFont(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    font.set(null);
    fontError.set("");
    if (file === undefined) return;
    if (file.size > MAX_FONT_BYTES) {
      fontError.set(STR_FONT_TOO_LARGE);
      return;
    }
    try {
      const result = readFont(parseFont(await file.arrayBuffer()));
      if (result.glyphs.length === 0) {
        fontError.set(STR_FONT_NO_LETTERS);
        return;
      }
      font.set(result);
      hasCapitals.set(result.hasBothCases);
      if (RTL_SCRIPTS.includes(result.script)) {
        isFontDirection ||= direction.get() === "ltr";
        direction.set("rtl");
      } else if (isFontDirection) {
        isFontDirection = false;
        direction.set("ltr");
      }
    } catch (error) {
      rethrowIfCrash(error);
      fontError.set(STR_FONT_UNREADABLE);
    }
  }

  function onPictures(input: HTMLInputElement): void {
    const files = Array.from(input.files ?? []);
    if (files.length > 0) props.onPictures(files);
    input.value = "";
  }

  function removePicture(index: number): void {
    labels.update((list) => list.toSpliced(index, 1));
    props.onRemovePicture(index);
  }

  function submit(): void {
    if (!canSubmit()) return;
    const [result, withCapitals] = [font.get(), hasCapitals.get()];
    props.onAdd({
      name: name.get().trim(),
      direction: direction.get(),
      source:
        source.get() === "font"
          ? { kind: "font", hasCase: result?.hasBothCases === true && withCapitals, glyphs: lettersOf(result, withCapitals) }
          : { kind: "pictures", labels: props.pictures.map((_, i) => labelAt(labels.get(), i)) },
    });
  }

  const fontPart = (): JSX.Element => (
    <>
      <label>
        {STR_FONT_FILE}
        <br />
        <input data-shadow type="file" form="" accept=".ttf,.otf,.woff" onChange={(event) => void onFont(event.currentTarget)} />
      </label>
      <Show when={fontError.signal() !== ""}>
        <div class={styles["error"]} role="alert">
          {fontError.signal()}
        </div>
      </Show>
      <Show when={letters().length > 0}>
        {/* Three text nodes, as in dialogs.ts:350: their glyphs are not placed as one run. */}
        <div class={styles["found"]} role="status">
          {letters().length}
          {[" ", STR_LETTERS_FOUND]}
        </div>
      </Show>
      <Show when={font.signal()?.hasBothCases === true}>
        <Radios
          legend={STR_HAS_CAPITALS}
          options={[
            { value: true, label: STR_YES },
            { value: false, label: STR_NO },
          ]}
          value={hasCapitals.signal()}
          onPick={(value) => hasCapitals.set(value)}
        />
      </Show>
    </>
  );
  const picturesPart = (): JSX.Element => (
    <>
      <label>
        {STR_PICTURES}
        <br />
        <input data-shadow type="file" form="" accept="image/*" multiple onChange={(event) => onPictures(event.currentTarget)} />
      </label>
      <Show when={props.uploading}>
        <div role="status">{STR_UPLOADING}</div>
      </Show>
      <div class={styles["pictures"]}>
        <For each={props.pictures} keyed={false}>
          {(picture, index) => (
            <div class={styles["picture"]}>
              <img data-shadow class={styles["pictureImage"]} src={picture().url} alt="" />
              <button type="button" class={styles["pictureRemove"]} aria-label={`${STR_REMOVE} ${index + 1}`} title={`${STR_REMOVE} ${index + 1}`} onClick={() => removePicture(index)}>
                ✕
              </button>
              <input
                data-shadow
                class={[styles["text"], styles["pictureName"]]}
                type="text"
                form=""
                maxlength="20"
                aria-label={`${STR_LETTER} ${index + 1}`}
                placeholder={STR_LETTER}
                value={labels.signal()[index] ?? ""}
                onInput={({ currentTarget: { value } }) => labels.update((list) => props.pictures.map((_, i) => (i === index ? value : (list[i] ?? ""))))}
              />
            </div>
          )}
        </For>
      </div>
    </>
  );

  return (
    <span {...root}>
      <LanguageDialog title={STR_ADD_TITLE} onClose={() => props.onClose()}>
        <label class={styles["label"]} for={nameId}>
          {STR_NAME}
        </label>
        <input
          data-shadow
          ref={(element) => { nameInput = element; }}
          id={nameId}
          class={styles["text"]}
          type="text"
          form=""
          maxlength="40"
          value={name.signal()}
          onInput={(event) => name.set(event.currentTarget.value)}
        />
        <Radios<"ltr" | "rtl">
          legend={STR_DIRECTION}
          options={[
            { value: "ltr", label: STR_LTR },
            { value: "rtl", label: STR_RTL },
          ]}
          value={direction.signal()}
          onPick={(value) => {
            isFontDirection = false;
            direction.set(value);
          }}
        />
        <Radios<"font" | "pictures">
          legend={STR_LETTERS}
          options={[
            { value: "font", label: STR_SOURCE_FONT },
            { value: "pictures", label: STR_SOURCE_PICTURES },
          ]}
          value={source.signal()}
          onPick={(value) => source.set(value)}
        />
        <Show when={source.signal() === "font"} fallback={picturesPart()}>
          {fontPart()}
        </Show>
        <Show when={props.error !== ""}>
          <div class={styles["error"]} role="alert">
            {props.error}
          </div>
        </Show>
        <div class={styles["actions"]}>
          <ButtonRect kind="outline" color="blue" host={{ onClick: () => props.onClose() }}>
            {STR_CANCEL}
          </ButtonRect>
          <ButtonRect kind="filled" color="blue" disabled={!canSubmit()} host={{ onClick: submit }}>
            {STR_SUBMIT}
          </ButtonRect>
        </div>
      </LanguageDialog>
    </span>
  );
}
