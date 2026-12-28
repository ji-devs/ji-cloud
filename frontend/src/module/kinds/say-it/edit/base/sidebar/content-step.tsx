// The first step's sidebar: the words in rows to type in, and under them the transliteration and the recording of the
// chosen one. The suggestions take their place while they are open.
//
// Consumers: ./sidebar.tsx. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { Audio, SayItItem, SayItUnit } from "../../../../../../contract/index";
import { SAY_IT_MAX_ITEMS, SAY_IT_MAX_TEXT } from "../../../../../../lib/module-body/say-it";
import { routedOnCleanup, routedOnSettled } from "../../../../../../lib/routed";
import { DIR_AUTO } from "../../../../../../ui/direction";
import { HebrewButtons } from "../../../../../../ui/hebrew-buttons/hebrew-buttons";
import type { SidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { TextField } from "../../../../../shell/edit/components/text-field";
import { leaveInput } from "../../../../../systems/audio-input/actions";
import { AudioInput } from "../../../../../systems/audio-input/audio-input";
import { createAudioInput } from "../../../../../systems/audio-input/state";
import { Icon } from "../../../common/icons";
import { STR_ONE } from "../../../common/texts";
import { addItem, changeItem, moveItem, removeItem, select, setUnit, type Base } from "../state";
import { probe } from "../suggest";
import { Choice } from "./choice";
import styles from "./steps.module.css";
import { SuggestPanel } from "./suggest-panel";

const STR_TITLE = "What should the student say?";
const STR_SUGGEST = "Suggest ideas for me";
const STR_RECORDED = "Recorded";
const STR_NOT_RECORDED = "No recording yet";
const STR_REMOVE = "Remove";
const STR_UP = "Move up";
const STR_DOWN = "Move down";
const STR_TRANSLITERATION = "Transliteration (optional)";
const STR_TRANSLITERATION_HINT = "Shabbat shalom";
const STR_WITHOUT_RECORDING = "Without your recording, students only read it.";
const STR_CHECK_RECORDING = "You changed the text. If your recording doesn't say this, record it again.";
const STR_LONGEST = `This is as long as it can be: ${SAY_IT_MAX_TEXT} characters.`;
const STR_CHECK_VOWELS = "Check the vowel marks before you record.";
const STR_UNITS: readonly { readonly value: SayItUnit; readonly name: string }[] = [
  { value: "Words", name: "Words" },
  { value: "Sentences", name: "Sentences" },
];

const MAX_TRANSLITERATION = 200;
const HAS_VOWEL_MARKS = /[\u05b0-\u05bb\u05c7]/u;

/** What of a text can be heard, so without its vowel marks, spaces and commas. */
const lettersOf = (text: string): string => text.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

const nameOf = (unit: SayItUnit, at: number): string => `${unit === "Words" ? "Word" : "Sentence"} ${at + 1}`;

export function ContentStep(props: { readonly sidebar: SidebarState<Base> }): JSX.Element {
  const { base } = untrack(() => props.sidebar);
  void probe(base);
  return (
    <Show when={base.suggest.isOpen.signal()} fallback={<Words base={base} />}>
      <SuggestPanel base={base} />
    </Show>
  );
}

/** Read once. */
interface BaseProps {
  readonly base: Base;
}

function Words(props: BaseProps): JSX.Element {
  const base = untrack(() => props.base);
  const { unit, items, selected, suggest } = base;
  const fields = new Map<string, HTMLInputElement>();
  // The field of a row that is added gets the focus, which also scrolls to it; not of those there from the start.
  let isShown = false;
  routedOnSettled(() => void (isShown = true));
  const attach = (field: HTMLInputElement, { id, text }: SayItItem): void => {
    fields.set(id, field);
    if (isShown && text === "") setTimeout(() => field.focus(), 0);
  };
  /** Enter goes on to the next row, and makes one under the last. */
  const goOn = (id: string): void => {
    const all = items.get();
    const next = all[all.findIndex((item) => item.id === id) + 1];
    if (next === undefined) addItem(base);
    else fields.get(next.id)?.focus();
  };
  return (
    <div class={styles["content"]}>
      <div class={styles["top"]}>
        <h3 class={styles["title"]}>{STR_TITLE}</h3>
        <Choice label={STR_TITLE} options={STR_UNITS} value={unit.signal()} onChange={(value) => setUnit(base, value)} />
        <div class={styles["helpers"]}>
          <Show when={suggest.isAvailable.signal()}>
            <button type="button" class={styles["suggest"]} data-testid="sayIt.suggest" onClick={() => suggest.isOpen.set(true)}>
              <Icon name="sparkle" class={styles["icon"]} />
              {STR_SUGGEST}
            </button>
          </Show>
          <HebrewButtons kind="keyboard-only" field={() => fields.get(selected.get())} host={{ class: styles["keyboard"] }} />
        </div>
      </div>
      <div class={styles["list"]}>
        <ol class={styles["rows"]}>
          <For each={items.signal()} keyed={({ id }) => id}>
            {(item, at) => {
              const { id } = untrack(item);
              const take = (field: HTMLInputElement, isSmall: boolean): void => {
                const text = [...field.value].slice(0, SAY_IT_MAX_TEXT).join("");
                if (text !== field.value) field.value = text;
                changeItem(base, id, { text }, isSmall);
              };
              return (
                <li class={styles["row"]} data-selected={selected.signal() === id ? "true" : "false"} data-testid="sayIt.row">
                  <span class={styles["number"]} aria-hidden="true">
                    {at() + 1}
                  </span>
                  <input
                    ref={(field) => attach(field, untrack(item))}
                    type="text"
                    form=""
                    dir={DIR_AUTO}
                    class={styles["text"]}
                    aria-label={nameOf(unit.signal(), at())}
                    placeholder={`Type a ${STR_ONE[unit.signal()]}`}
                    value={item().text}
                    onFocus={() => select(base, id)}
                    onInput={(event) => take(event.currentTarget, true)}
                    onChange={(event) => take(event.currentTarget, false)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.isComposing) goOn(id);
                    }}
                  />
                  <span class={styles["voice"]} data-recorded={item().audio === null ? "false" : "true"} role="img" aria-label={item().audio === null ? STR_NOT_RECORDED : STR_RECORDED} title={item().audio === null ? STR_NOT_RECORDED : STR_RECORDED}>
                    <Icon name="mic" class={styles["icon"]} />
                  </span>
                  <button type="button" class={styles["remove"]} aria-label={`${STR_REMOVE} ${item().text.trim() || nameOf(unit.signal(), at()).toLowerCase()}`} onClick={() => removeItem(base, id)}>
                    <Icon name="close" class={styles["smallIcon"]} />
                  </button>
                </li>
              );
            }}
          </For>
        </ol>
        <Show when={items.signal().length < SAY_IT_MAX_ITEMS} fallback={<p class={styles["note"]}>{`${SAY_IT_MAX_ITEMS} is the most in one activity.`}</p>}>
          <button type="button" class={styles["add"]} data-testid="sayIt.add" onClick={() => addItem(base)}>
            {`+ Add a ${STR_ONE[unit.signal()]}`}
          </button>
        </Show>
      </div>
      <Show when={selected.signal()} keyed>
        {(id) => (
          <Show when={items.signal().find((item) => item.id === id)}>
            {(item) => <Details base={base} item={item()} at={items.signal().findIndex((one) => one.id === id)} />}
          </Show>
        )}
      </Show>
    </div>
  );
}

interface DetailsProps extends BaseProps {
  /** Another item is another component: its id is read once. */
  readonly item: SayItItem;
  readonly at: number;
}

function Details(props: DetailsProps): JSX.Element {
  const { base, id } = untrack(() => ({ base: props.base, id: props.item.id }));
  const name = (): string => nameOf(base.unit.signal(), props.at);
  /** What was there to say when it was recorded, or when the item was chosen. */
  let recorded = untrack(() => lettersOf(props.item.text));
  const setAudio = (audio: Audio | null): void => {
    recorded = lettersOf(base.items.get().find((item) => item.id === id)?.text ?? "");
    changeItem(base, id, { audio });
  };
  const input = createAudioInput({
    extAudio: () => base.items.signal().find((item) => item.id === id)?.audio,
    onAdd: setAudio,
    onDelete: () => setAudio(null),
  });
  routedOnCleanup(() => leaveInput(input));
  /** Of the text above, so it stands right under it. */
  const status = (): string | undefined => {
    const { audio, text } = props.item;
    if (audio !== null && recorded !== "" && recorded !== lettersOf(text)) return STR_CHECK_RECORDING;
    return [...text].length >= SAY_IT_MAX_TEXT ? STR_LONGEST : undefined;
  };
  const note = (): string | undefined => {
    if (props.item.audio !== null) return undefined;
    return HAS_VOWEL_MARKS.test(props.item.text) ? `${STR_CHECK_VOWELS} ${STR_WITHOUT_RECORDING}` : STR_WITHOUT_RECORDING;
  };
  return (
    <section class={styles["details"]} aria-label={name()} data-testid="sayIt.details">
      <div class={styles["detailsTop"]}>
        <h3 class={styles["title"]}>{name()}</h3>
        <button type="button" class={styles["move"]} aria-label={STR_UP} title={STR_UP} disabled={props.at === 0} onClick={() => moveItem(base, id, -1)}>
          <Icon name="up" class={styles["icon"]} />
        </button>
        <button type="button" class={styles["move"]} aria-label={STR_DOWN} title={STR_DOWN} disabled={props.at === base.items.signal().length - 1} onClick={() => moveItem(base, id, 1)}>
          <Icon name="down" class={styles["icon"]} />
        </button>
      </div>
      <p class={styles["status"]} role="status" data-testid="sayIt.status">
        {status()}
      </p>
      <TextField
        label={STR_TRANSLITERATION}
        placeholder={STR_TRANSLITERATION_HINT}
        max={MAX_TRANSLITERATION}
        testId="sayIt.transliteration"
        isLatin
        value={props.item.transliteration}
        onText={(transliteration, isSmall) => changeItem(base, id, { transliteration }, isSmall)}
      />
      <div>
        <h4 class={styles["heading"]}>{`Your recording of ${name().toLowerCase()}`}</h4>
        <AudioInput state={input} isCompact />
        <Show when={note()}>{(text) => <p class={styles["note"]}>{text()}</p>}</Show>
      </div>
    </section>
  );
}
