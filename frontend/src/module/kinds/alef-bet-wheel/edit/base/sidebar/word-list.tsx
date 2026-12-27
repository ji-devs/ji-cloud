// Word builder, Word balloons and Picture balloons: the teacher's own words, each with its meaning, picture and recording.
// Without words the starter words play. A word is typed with its nikud, and its sounds are found by themselves: all of them
// to build it, only the first to pop it.
//
// Consumers: ./sidebar.tsx. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { Audio, WheelWord } from "../../../../../../contract/index";
import { unwrapJi } from "../../../../../../lib/crash";
import { onCapture } from "../../../../../../lib/listen";
import { MAX_ITEMS } from "../../../../../../lib/module-body/alef-bet-wheel";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import { routedOnCleanup, routedOnSettled } from "../../../../../../lib/routed";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { HebrewButtons } from "../../../../../../ui/hebrew-buttons/hebrew-buttons";
import { leaveInput } from "../../../../../systems/audio-input/actions";
import { AudioInput } from "../../../../../systems/audio-input/audio-input";
import { createAudioInput } from "../../../../../systems/audio-input/state";
import { ImageSearch } from "../../../../../systems/image-search/image-search";
import { createImageSearch } from "../../../../../systems/image-search/state";
import { englishOf } from "../../../../../groups/wheel/alef-bet/letters";
import { LibraryPicture } from "../../../common/library-picture";
import { MAX_LETTERS, MAX_PARTS, splitWord, startOfWord, type Split, type SplitProblem } from "../../../common/split-word";
import type { Mode } from "../../../body";
import { changeWord, setWords, type Base } from "../state";
import styles from "./lists.module.css";

const STR_ADD = "Add a word";
const STR_CLEAR = "Use the starter words";
const STR_WORD = "Hebrew word";
const STR_MEANING = "Meaning";
const STR_MEANING_HINT = "such as: fish";
const STR_NEEDS_PICTURE = "Add a picture. It goes on the balloon.";
const STR_SILENT = "silent";
const STR_PICTURE = "Picture";
const STR_RECORDING = "Recording";
const STR_NO_PICTURE = "Remove the picture";
const STR_EDIT = "Edit";
const STR_NEW = "New word";

interface Wording {
  readonly title: string;
  readonly starter: string;
  readonly own: string;
  readonly sounds: string;
  readonly split: (word: string) => Split;
  readonly tooLong: string;
}

const BALLOONS = { own: "Each one is on a balloon. Words that start with the same sound are found together.", sounds: "Starts with:", split: startOfWord, tooLong: `Choose a word of at most ${MAX_LETTERS} letters.` };
const WORDINGS: Partial<Readonly<Record<Mode, Wording>>> = {
  WordBuilder: {
    title: "Words to build",
    starter: "Students build our starter words, such as דָּג and כֶּלֶב. Add words to use your own.",
    own: "Students build these, in this order.",
    sounds: "Sounds:",
    split: splitWord,
    tooLong: `Choose a word of at most ${MAX_PARTS} letters.`,
  },
  WordBalloons: { ...BALLOONS, title: "Words to pop", starter: "Students look for our starter words, such as שָׁלוֹם and בַּיִת. Add words to use your own." },
  PictureBalloons: { ...BALLOONS, title: "Pictures to pop", starter: "Students look for our starter pictures, such as a sun and a house. Add words with a picture to use your own." },
};

export const hasWordList = (mode: Mode): boolean => WORDINGS[mode] !== undefined;
const wordingOf = ({ mode }: Base): Wording => unwrapJi(WORDINGS[mode]);
const lacksPicture = ({ mode }: Base, word: WheelWord): boolean => mode === "PictureBalloons" && word.image === null;

const PROBLEMS: Readonly<Record<Exclude<SplitProblem, "TooLong">, string>> = {
  Empty: "Type a word. Students don't get it until then.",
  NotHebrew: "Type one Hebrew word, without spaces or other signs.",
  NoVowels: "Add the vowels, so students know which sounds to build.",
  Oo: "The wheel has no “oo” sound (kubutz or shuruk). Choose another word.",
  NoStart: "Add the vowel of the first letter, so students know how the word starts.",
};

type Panel = "picture" | "recording";

export function WordList(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  const { words } = base;
  const wording = wordingOf(base);
  const opened = createMutable<string | undefined>(undefined);
  const add = (): void => {
    const id = crypto.randomUUID();
    setWords(base, [...words.get(), { id, text: "", meaning: "", parts: [], image: null, audio: null }]);
    opened.set(id);
  };
  return (
    <section class={styles["section"]} aria-label={wording.title}>
      <h3 class={styles["title"]}>{wording.title}</h3>
      <p class={styles["text"]}>{words.signal().length === 0 ? wording.starter : wording.own}</p>
      <ol class={styles["words"]}>
        <For each={words.signal()} keyed={({ id }) => id}>
          {(word) => <WordRow base={base} word={word()} opened={opened} />}
        </For>
      </ol>
      <div class={styles["actions"]}>
        <ButtonRect kind="outline" color="blue" disabled={words.signal().length >= MAX_ITEMS} host={{ ref: onCapture("click", add) }}>
          {STR_ADD}
        </ButtonRect>
        <Show when={words.signal().length > 0}>
          <ButtonRect kind="text" color="blue" host={{ ref: onCapture("click", () => setWords(base, [])) }}>
            {STR_CLEAR}
          </ButtonRect>
        </Show>
      </div>
    </section>
  );
}

interface WordProps {
  /** Read once. */
  readonly base: Base;
  readonly word: WheelWord;
}

function WordRow(props: WordProps & { readonly opened: Mutable<string | undefined> }): JSX.Element {
  const { base, opened, id } = untrack(() => ({ base: props.base, opened: props.opened, id: props.word.id }));
  const isOpen = (): boolean => opened.signal() === id;
  const name = (): string => (props.word.text === "" ? STR_NEW : props.word.text);
  const isUnfinished = (): boolean => props.word.parts.length === 0 || lacksPicture(base, props.word);
  return (
    <li class={styles["word"]} data-unfinished={isUnfinished() ? "true" : "false"}>
      <div class={styles["line"]}>
        <button type="button" class={styles["name"]} aria-expanded={isOpen() ? "true" : "false"} aria-label={`${STR_EDIT} ${name()}`} onClick={() => opened.set(isOpen() ? undefined : id)}>
          <span class={styles["hebrew"]} lang="he">
            {name()}
          </span>
          <span class={styles["meaning"]}>{props.word.meaning}</span>
        </button>
        <button type="button" class={styles["remove"]} aria-label={`Remove ${name()}`} onClick={() => setWords(base, base.words.get().filter((word) => word.id !== id))}>
          ×
        </button>
      </div>
      <Show when={isOpen()}>
        <WordEditor base={base} word={props.word} />
      </Show>
    </li>
  );
}

function WordEditor(props: WordProps): JSX.Element {
  const { base, id } = untrack(() => ({ base: props.base, id: props.word.id }));
  const { split: splitInMode, sounds: soundsLabel, tooLong } = wordingOf(base);
  const panel = createMutable<Panel | undefined>(undefined);
  let field: HTMLInputElement | undefined;
  routedOnSettled(() => {
    if (field?.value === "") field.focus();
  });
  const type = (text: string, isSmall: boolean): void => {
    const split = splitInMode(text);
    changeWord(base, id, { text: text.trim(), parts: split.ok ? split.parts : [] }, isSmall);
  };
  const problem = (): string | undefined => {
    const split = splitInMode(props.word.text);
    if (split.ok) return lacksPicture(base, props.word) ? STR_NEEDS_PICTURE : undefined;
    return split.problem === "TooLong" ? tooLong : PROBLEMS[split.problem];
  };
  const toggle = (kind: Panel): void => panel.set(panel.get() === kind ? undefined : kind);
  const sounds = (): string => {
    const split = splitInMode(props.word.text);
    return split.ok ? split.parts.map(({ text, sound }) => `${text} ${sound === null ? STR_SILENT : englishOf(sound)}`).join("  ·  ") : "";
  };
  return (
    <div class={styles["editor"]}>
      <div class={styles["field"]}>
        <span class={styles["fieldHead"]}>
          {STR_WORD}
          <HebrewButtons kind="full" field={() => field} />
        </span>
        <input
          ref={(element) => {
            field = element;
          }}
          type="text"
          class={[styles["input"], styles["hebrew"]]}
          dir="rtl"
          lang="he"
          aria-label={STR_WORD}
          value={props.word.text}
          onInput={(event) => type(event.currentTarget.value, true)}
          onChange={(event) => type(event.currentTarget.value, false)}
        />
      </div>
      <p class={styles["text"]} role="status">
        <Show when={problem()} fallback={<span dir="ltr">{`${soundsLabel} ${sounds()}`}</span>}>
          {(text) => <span class={styles["problem"]}>{text()}</span>}
        </Show>
      </p>
      <label class={styles["field"]}>
        {STR_MEANING}
        <input
          type="text"
          class={styles["input"]}
          placeholder={STR_MEANING_HINT}
          value={props.word.meaning}
          onInput={(event) => changeWord(base, id, { meaning: event.currentTarget.value }, true)}
          onChange={(event) => changeWord(base, id, { meaning: event.currentTarget.value })}
        />
      </label>
      <div class={styles["actions"]}>
        <PanelButton name={STR_PICTURE} isOpen={panel.signal() === "picture"} isSet={props.word.image !== null} onClick={() => toggle("picture")} />
        <PanelButton name={STR_RECORDING} isOpen={panel.signal() === "recording"} isSet={props.word.audio !== null} onClick={() => toggle("recording")} />
      </div>
      <Show when={panel.signal() === "picture"}>
        <Show when={props.word.image}>
          {(image) => (
            <div class={styles["chosen"]}>
              <LibraryPicture image={image()} class={styles["image"]} />
              <ButtonRect kind="text" color="blue" host={{ ref: onCapture("click", () => changeWord(base, id, { image: null })) }}>
                {STR_NO_PICTURE}
              </ButtonRect>
            </div>
          )}
        </Show>
        <PicturePanel base={base} id={id} />
      </Show>
      <Show when={panel.signal() === "recording"}>
        <RecordingPanel base={base} id={id} />
      </Show>
    </div>
  );
}

function PanelButton(props: { readonly name: string; readonly isOpen: boolean; readonly isSet: boolean; readonly onClick: () => void }): JSX.Element {
  return (
    <button type="button" class={styles["panelButton"]} aria-expanded={props.isOpen ? "true" : "false"} onClick={() => props.onClick()}>
      {props.isSet ? `${props.name} ✓` : props.name}
    </button>
  );
}

interface PanelProps {
  /** Read once. */
  readonly base: Base;
  readonly id: string;
}

function PicturePanel(props: PanelProps): JSX.Element {
  const { base, id } = untrack(() => ({ base: props.base, id: props.id }));
  const search = createImageSearch({ kind: "Sticker" }, { onSelect: (image) => changeWord(base, id, { image }) });
  return <ImageSearch state={search} />;
}

function RecordingPanel(props: PanelProps): JSX.Element {
  const { base, id } = untrack(() => ({ base: props.base, id: props.id }));
  const setAudio = (audio: Audio | null): void => changeWord(base, id, { audio });
  const input = createAudioInput({
    extAudio: () => base.words.signal().find((word) => word.id === id)?.audio,
    onAdd: setAudio,
    onDelete: () => setAudio(null),
  });
  routedOnCleanup(() => leaveInput(input));
  return <AudioInput state={input} />;
}
