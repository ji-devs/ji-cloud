// The sidebar of the content step: the topic, the words or the clues, and the sound or picture of the selected word.
//
// Owns: entry/module/word-puzzles/edit/src/base/sidebar/content.rs. Consumers: ./sidebar.tsx.
// Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import type { Topic, WordItem, WordPuzzlesMode } from "../../../../../../contract/index";
import { postToAssetEditor } from "../../../../../../lib/iframe";
import { onCapture } from "../../../../../../lib/listen";
import { MAX_WORDS, MIN_WORDS } from "../../../../../../lib/module-body/word-puzzles/validation";
import { emitted, routedMemo, routedOnCleanup } from "../../../../../../lib/routed";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { confirm } from "../../../../../../ui/confirm/confirm";
import { AssessReviewBankPanel } from "../../../../../shell/edit/components/assess-review-bank-panel";
import { logInfo } from "../../../../../shell/edit/log";
import { AudioInput } from "../../../../../systems/audio-input/audio-input";
import { leaveInput } from "../../../../../systems/audio-input/actions";
import { createAudioInput } from "../../../../../systems/audio-input/state";
import { ImageSearch } from "../../../../../systems/image-search/image-search";
import { createImageSearch } from "../../../../../systems/image-search/state";
import { AGE_BAND_ID, AGE_BAND_LABEL, clueLanguage, trimText, wordLanguageCode } from "../../../../../../lib/module-body/word-puzzles/domain";
import * as str from "../../strings";
import { addWord, commitClue, commitWord, inputClue, inputWord, removeWord, selectWord, setMode, togglePanel, updateWord } from "../actions";
import { isOpen, type Base, type ContentTab, type Panel } from "../state";
import { addMore, commitTopic, newList, refreshClue, setAge, setClueLanguage, setLanguage, shownTopic, suggestAllClues } from "../suggest";
import { clueOrder, clueRows, placedNote, wordRows } from "./view-model";
import { WpBankWords } from "./wp-bank-words";
import { WpClueLanguage } from "./wp-clue-language";
import { WpClueRows } from "./wp-clue-rows";
import { WpNote } from "./wp-note";
import { WpPanelSection } from "./wp-panel-section";
import { WpSegmented, type SegmentedOption } from "./wp-segmented";
import { WpSidebarLayout } from "./wp-sidebar-layout";
import { WpTopicBox } from "./wp-topic-box";
import { WpWordRows } from "./wp-word-rows";

export interface ContentProps {
  /** Read once. */
  readonly base: Base;
}

/** The questions of the bank that the panel shows. */
const PREVIEW_QUESTIONS = 5;
const MODES: readonly SegmentedOption<WordPuzzlesMode>[] = [
  { value: "WordSearch", label: str.STR_WORD_SEARCH },
  { value: "Crossword", label: str.STR_CROSSWORD },
];
const TABS: readonly SegmentedOption<ContentTab>[] = [
  { value: "Words", label: str.STR_TAB_WORDS },
  { value: "Clues", label: str.STR_TAB_CLUES },
];

export function Content(props: ContentProps): JSX.Element {
  const base = untrack(() => props.base);
  return base.assessReview ? <BankContent base={base} /> : <TeacherContent base={base} />;
}

function TeacherContent(props: ContentProps): JSX.Element {
  const base = untrack(() => props.base);
  const isClues = (): boolean => base.mode.signal() === "Crossword" && base.tab.signal() === "Clues";
  const openTab = (tab: ContentTab): void => {
    base.panel.set(undefined);
    base.tab.set(tab);
  };
  return (
    <WpSidebarLayout
      top={
        <Show when={base.mode.signal() === "Crossword"}>
          <WpSegmented tabs options={TABS} value={base.tab.signal()} onSelect={openTab} />
        </Show>
      }
      hasBottom={!isClues() || base.suggestionsAvailable.signal()}
      bottom={
        <Show
          when={isClues()}
          fallback={
            <ButtonRect kind="outline" color="blue" disabled={base.words.signal().length >= MAX_WORDS} host={{ ref: onCapture("click", () => addWord(base)) }}>
              {str.STR_ADD_WORD}
            </ButtonRect>
          }
        >
          <Show when={base.suggestionsAvailable.signal()}>
            <ButtonRect kind="outline" color="blue" host={{ ref: onCapture("click", () => suggestAllClues(base)) }}>
              {str.STR_SUGGEST_ALL_CLUES}
            </ButtonRect>
          </Show>
        </Show>
      }
    >
      <Show when={isClues()} fallback={<Words base={base} />}>
        <Clues base={base} />
      </Show>
    </WpSidebarLayout>
  );
}

/** The words of an Assess & Review JIG are the answers of its bank, so they are only shown. The AI picked the game, so it can be changed here. */
function BankContent(props: ContentProps): JSX.Element {
  const base = untrack(() => props.base);
  const { aiMode } = base;
  const words = base.words.get();
  const tag = `${str.STR_AR_AI_PICK} ${AGE_BAND_LABEL[base.topic.get().age]}`;
  const options = MODES.map((option) => ({ ...option, tag: option.value === aiMode ? tag : undefined }));
  const questions = words.slice(0, PREVIEW_QUESTIONS).map(({ text, clue }) => (trimText(clue.text) === "" ? text : clue.text));
  const editBank = (): void => {
    if (!postToAssetEditor("OpenQuestionBank").ok) logInfo("Couldn't post message to the editor");
  };
  return (
    <WpSidebarLayout
      hasBottom={false}
      top={<WpSegmented label={str.STR_GAME} options={options} value={base.mode.signal()} onSelect={(mode) => setMode(base, mode)} />}
    >
      <AssessReviewBankPanel scored questionCount={words.length} preview={questions} perPlay={base.perPlay.signal()} text={str.bankPanelText} onEditBank={editBank} />
      <WpBankWords label={`${str.STR_AR_ANSWERS} (${words.length})`} rows={words.map(({ text, clue }) => ({ text, clue: clue.text }))} />
    </WpSidebarLayout>
  );
}

function Words(props: ContentProps): JSX.Element {
  const base = untrack(() => props.base);
  const { words, topic, mode, selected, suggest, count, noteClosed, suggestionsAvailable } = base;
  const shown = (): Topic => shownTopic(base.pending.signal(), suggest.signal(), topic.signal());
  const rows = routedMemo(() => wordRows(words.signal(), selected.signal(), mode.signal(), topic.signal().language));
  /** Pictures show in the list of a word search only. */
  const hasPictures = (): boolean => mode.signal() === "WordSearch" && base.playSettings.signal().word_list_shows === "Pictures";
  const isLoading = (): boolean => suggest.signal().kind === "Loading";
  const isFull = (): boolean => words.signal().length >= MAX_WORDS;
  return (
    <>
      <WpTopicBox
        topic={shown().text}
        age={AGE_BAND_ID[shown().age]}
        language={wordLanguageCode(shown().language)}
        count={count.signal()}
        onTopic={(text) => commitTopic(base, text)}
        onAge={(id) => setAge(base, id)}
        onLanguage={(code) => setLanguage(base, code)}
        onCount={(wanted) => count.set(wanted)}
      />
      <SuggestNote base={base} />
      <MissingNote base={base} />
      <WpWordRows
        hint={hasPictures() ? str.STR_PICTURES_HINT : str.STR_SOUNDS_HINT}
        hasPictures={hasPictures()}
        rows={emitted(rows) ?? []}
        loading={isLoading()}
        suggestMore={suggestionsAvailable.signal() && noteClosed.signal() && words.signal().length > 0 && !isLoading()}
        suggestMoreDisabled={isFull()}
        onSuggestMore={() => addMore(base)}
        onSelect={(index) => selectWord(base, index)}
        onInput={(index, text) => inputWord(base, index, text)}
        onCommit={(index, text) => commitWord(base, index, text)}
        onPicture={(index) => togglePanel(base, index, "WordPicture")}
        onSound={(index) => togglePanel(base, index, "WordSound")}
        onRemove={(index) => removeWord(base, index)}
        openPanel={openPanel(base, { picture: "WordPicture", sound: "WordSound" })}
        panel={<MediaPanel base={base} />}
      />
    </>
  );
}

/** render_note */
function SuggestNote(props: ContentProps): JSX.Element {
  const base = untrack(() => props.base);
  // A new object each time: every change makes the note again.
  const shown = routedMemo(() => ({
    state: base.suggest.signal(),
    isClosed: base.noteClosed.signal(),
    isAvailable: base.suggestionsAvailable.signal(),
    count: base.words.signal().length,
  }));
  const close = (): void => base.noteClosed.set(true);
  return (
    <Show when={emitted(shown)} keyed>
      {({ state, isClosed, isAvailable, count }) => {
        if (!isAvailable) return null;
        if (state.kind === "Loading") {
          return (
            <WpNote color="purple" loading>
              {`${str.STR_FINDING_WORDS} ${state.topic.text}…`}
            </WpNote>
          );
        }
        if (state.kind === "Suggested" && !isClosed) {
          return (
            <WpNote color="purple" onClose={close} suggestions={{ isFull: count >= MAX_WORDS, onNewList: () => newList(base), onAddMore: () => addMore(base) }}>
              <strong data-slot="strong">{`${state.count} ${str.STR_WORDS_SUGGESTED}`}</strong>
              {` ${str.STR_FOR} ${state.topic}, ${str.STR_AGES} ${state.age}. ${str.STR_EDIT_HINT}`}
            </WpNote>
          );
        }
        if ((state.kind === "Error" || state.kind === "RateLimited") && !isClosed) {
          return (
            <WpNote color="red" onClose={close}>
              {state.kind === "Error" ? str.STR_SUGGEST_FAILED : str.STR_RATE_LIMITED}
            </WpNote>
          );
        }
        return null;
      }}
    </Show>
  );
}

/** Why Continue is off, when no row is marked in red. An empty list says so on the canvas. */
function MissingNote(props: ContentProps): JSX.Element {
  const base = untrack(() => props.base);
  const text = routedMemo((): string => {
    const words = base.words.signal();
    if (words.length === 0 || base.suggest.signal().kind === "Loading") return "";
    if (words.length < MIN_WORDS) return str.STR_TOO_FEW_WORDS;
    return words.some((word) => trimText(word.text) === "") ? str.STR_EMPTY_WORD : "";
  });
  return (
    <Show when={(emitted(text) ?? "") !== ""}>
      <WpNote color="blue">{emitted(text)}</WpNote>
    </Show>
  );
}

function Clues(props: ContentProps): JSX.Element {
  const base = untrack(() => props.base);
  const { words, crossword, selected, clueLoading, topic } = base;
  const rows = routedMemo(() =>
    clueRows(crossword.signal(), { words: words.signal(), selected: selected.signal(), loading: clueLoading.signal(), language: topic.signal().language }),
  );
  const placed = routedMemo(() => placedNote(crossword.signal(), words.signal()));
  /** Acts on the word of a row. */
  const atRow = (row: number, act: (index: number) => void): void => {
    const layout = crossword.get();
    const entry = layout === null ? undefined : clueOrder(layout, words.get())[row];
    if (entry !== undefined) act(entry.index);
  };
  const askAndRefresh = async (index: number): Promise<void> => {
    const word = words.get()[index];
    if (word === undefined) return;
    const isTeachers = word.clue.origin === "Teacher" && trimText(word.clue.text) !== "";
    if (isTeachers && !(await confirm({ title: str.STR_REPLACE_CLUE_TITLE, message: str.STR_REPLACE_CLUE, confirmText: str.STR_REPLACE, confirmColor: "blue" }))) return;
    refreshClue(base, index);
  };
  const toggle = (row: number, panel: Panel): void => atRow(row, (index) => togglePanel(base, index, panel));
  return (
    <>
      <Show when={topic.signal().language === "Hebrew"}>
        <WpClueLanguage value={clueLanguage(topic.signal())} onSelect={(language) => setClueLanguage(base, language)} />
      </Show>
      <ClueNote base={base} />
      <WpClueRows
        refresh={base.suggestionsAvailable.signal()}
        rows={emitted(rows) ?? []}
        onSelect={(row) => atRow(row, (index) => selected.setNeq(index))}
        onInput={(row, text) => atRow(row, (index) => inputClue(base, index, text))}
        onCommit={(row, text) => atRow(row, (index) => commitClue(base, index, text))}
        onRefresh={(row) => atRow(row, (index) => void askAndRefresh(index))}
        onPicture={(row) => toggle(row, "CluePicture")}
        onSound={(row) => toggle(row, "ClueSound")}
        openPanel={openPanel(base, { picture: "CluePicture", sound: "ClueSound" })}
        panel={<MediaPanel base={base} />}
      />
      <Show when={emitted(placed)} keyed>
        {({ color, heading, text }) => (
          <WpNote color={color} heading={heading}>
            {text}
          </WpNote>
        )}
      </Show>
    </>
  );
}

function ClueNote(props: ContentProps): JSX.Element {
  const base = untrack(() => props.base);
  const shown = routedMemo(() => ({
    isAvailable: base.suggestionsAvailable.signal(),
    isLoading: base.clueLoading.signal().size > 0,
    error: base.clueError.signal(),
    hasSuggested: base.words.signal().some(({ clue }) => clue.origin === "Suggested" && clue.text !== ""),
    topic: base.topic.signal(),
  }));
  return (
    <Show when={emitted(shown)} keyed>
      {({ isAvailable, isLoading, error, hasSuggested, topic }) => {
        if (!isAvailable) return null;
        if (isLoading) {
          return (
            <WpNote color="purple" loading>
              {str.STR_FINDING_CLUES}
            </WpNote>
          );
        }
        if (error !== undefined) {
          return (
            <WpNote color="red" onClose={() => base.clueError.set(undefined)}>
              {error}
            </WpNote>
          );
        }
        if (!hasSuggested || topic.text === "") return null;
        return (
          <WpNote color="purple">
            {`${str.STR_CLUES_SUGGESTED} `}
            <strong data-slot="strong">{`${topic.text}, ${str.STR_AGES} ${AGE_BAND_LABEL[topic.age]}`}</strong>
            {`. ${str.STR_CLUES_HINT}`}
          </WpNote>
        );
      }}
    </Show>
  );
}

/** Reactive: which of a tab's own panels is open. */
function openPanel(base: Base, kinds: { readonly picture: Panel; readonly sound: Panel }): "picture" | "sound" | undefined {
  const panel = base.panel.signal();
  if (panel === kinds.picture) return "picture";
  return panel === kinds.sound ? "sound" : undefined;
}

/** render_panel: made for one word and one kind; its heading keeps the word as it was then. */
function MediaPanel(props: ContentProps): JSX.Element {
  const base = untrack(() => props.base);
  const open = routedMemo(
    () => {
      const [index, panel, count] = [base.selected.signal(), base.panel.signal(), base.words.signal().length];
      return index === undefined || panel === undefined || index >= count ? undefined : { index, panel };
    },
    { equals: (a, b) => a?.index === b?.index && a?.panel === b?.panel },
  );
  return (
    <Show when={emitted(open)} keyed>
      {({ index, panel }) => {
        const word = untrack(() => base.words.get()[index]);
        if (word === undefined) return null;
        switch (panel) {
          case "WordSound":
          case "ClueSound":
            return <SoundPanel base={base} index={index} panel={panel} word={word} />;
          case "WordPicture":
          case "CluePicture":
            return <PicturePanel base={base} index={index} panel={panel} word={word} />;
        }
      }}
    </Show>
  );
}

interface WordPanelProps<Kind extends Panel> extends ContentProps {
  readonly index: number;
  readonly panel: Kind;
  /** The word when the panel opened. */
  readonly word: WordItem;
}

function SoundPanel(props: WordPanelProps<"WordSound" | "ClueSound">): JSX.Element {
  const { base, index, panel, word } = untrack(() => ({ base: props.base, index: props.index, panel: props.panel, word: props.word }));
  const isWord = panel === "WordSound";
  // An upload can end after the panel closed: words may have been removed by then, or undo made the editor again.
  const setAudio = (audio: WordItem["audio"]): void => {
    const at = base.words.get().findIndex(({ id }) => id === word.id);
    if (at === -1 || !isOpen(base)) return;
    updateWord(base, at, (current) => (isWord ? { ...current, audio } : { ...current, clue: { ...current.clue, audio } }));
  };
  const input = createAudioInput({
    extAudio: () => {
      const current = base.words.signal()[index];
      return isWord ? current?.audio : current?.clue.audio;
    },
    onAdd: setAudio,
    onDelete: () => setAudio(null),
  });
  // The next word's panel closes this one, also during a recording. When the whole editor goes, there is no word to keep it for.
  routedOnCleanup(() => (isOpen(base) ? leaveInput(input) : input.recorder.close()));
  return (
    <WpPanelSection heading={isWord ? `${word.text} ${str.STR_SOUND_SUFFIX}` : `${str.STR_CLUE_SOUND} ${word.text}`} onClose={() => base.panel.set(undefined)}>
      <AudioInput state={input} />
    </WpPanelSection>
  );
}

function PicturePanel(props: WordPanelProps<"WordPicture" | "CluePicture">): JSX.Element {
  const { base, index, panel, word } = untrack(() => ({ base: props.base, index: props.index, panel: props.panel, word: props.word }));
  const isWord = panel === "WordPicture";
  const search = createImageSearch(
    { kind: "Sticker" },
    { onSelect: (image) => updateWord(base, index, (current) => (isWord ? { ...current, image } : { ...current, clue: { ...current.clue, image } })) },
  );
  return (
    <WpPanelSection heading={isWord ? `${word.text} ${str.STR_PICTURE_SUFFIX}` : `${str.STR_CLUE_PICTURE} ${word.text}`} onClose={() => base.panel.set(undefined)}>
      <ImageSearch state={search} />
    </WpPanelSection>
  );
}
