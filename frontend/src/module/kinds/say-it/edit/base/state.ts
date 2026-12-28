// The state of a Say It while it is edited: what students say, how it looks, and its settings.
//
// Consumers: ../state.ts, ./main, ./sidebar, ./suggest.ts. Cases: ../editor.test.tsx.
import type { ModuleAssist, SayItContent, SayItItem, SayItPlaySettings, SayItPronunciation, SayItUnit, ThemeId } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { isSayItContentComplete, isSayItTextComplete, SAY_IT_MAX_ITEMS } from "../../../../../lib/module-body/say-it";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { DesignExt } from "../../../../groups/design/edit/design-ext";
import { createContinueNext, type ContinueNext } from "../../../../groups/design/edit/kind/base/continue-next";
import type { BaseExt, BaseInitFromRawArgs } from "../../../../shell/edit/entry/strategy";
import type { HistoryState } from "../../../../shell/edit/history/state";
import { createBackgrounds, type Backgrounds } from "../../../../systems/backgrounds/state";
import { sayItBody, type RawData, type Step } from "../../body";
import { createSuggest, forgetIdeas, isWritten, type Suggest } from "./suggest";

/** The texts with a recording that the settings step edits. */
export type AssistKey = "instructions" | "passed" | "not_yet";

export interface Base extends BaseExt<Step>, DesignExt {
  readonly history: HistoryState<RawData>;
  readonly step: Pick<Mutable<Step>, "get" | "signal">;
  readonly themeId: Mutable<ThemeId>;
  readonly backgrounds: Backgrounds;
  readonly unit: Mutable<SayItUnit>;
  readonly pronunciation: Mutable<SayItPronunciation>;
  /** Always one at least. */
  readonly items: Mutable<readonly SayItItem[]>;
  /** The id of the item that the sidebar edits. */
  readonly selected: Mutable<string>;
  readonly playSettings: Mutable<SayItPlaySettings>;
  readonly assists: Readonly<Record<AssistKey, Mutable<ModuleAssist>>>;
  readonly suggest: Suggest;
  /** The teacher wanted to go on, and could not yet. */
  readonly isRefused: Mutable<boolean>;
  /** The settings step's next tab. */
  readonly continueNextFn: ContinueNext;
}

/** Undo and redo make the base again over the same history, and the teacher stays at the same item. */
const lastSelected = new WeakMap<HistoryState<RawData>, string>();

const newItem = (text = "", transliteration = ""): SayItItem => ({ id: crypto.randomUUID(), text, transliteration, audio: null });

/** A new activity has nothing to say yet. It gets an empty row to type in, which is no step to undo. */
function filled(content: SayItContent, history: HistoryState<RawData>): SayItContent {
  if (content.items.length > 0) return content;
  const items = [newItem()];
  history.saveCurrentModify((data) => {
    if (data.content !== null) data.content.items = items;
  });
  return { ...content, items };
}

export function createBase({ history, step, themeId, assetId, moduleId, raw }: BaseInitFromRawArgs<RawData, Step>): Base {
  const content = filled(unwrapJi(raw.content), history);
  const items = createMutable<readonly SayItItem[]>(content.items);
  const playSettings = createMutable(content.play_settings);
  const continueNextFn = createContinueNext();
  const isRefused = createMutable(false);
  const before = lastSelected.get(history);
  const isReady = (now: "get" | "signal"): boolean => isSayItContentComplete({ ...content, items: [...unlessBlank(items[now]())], play_settings: playSettings[now]() });

  const base: Base = {
    history,
    step,
    themeId,
    backgrounds: createBackgrounds(content.backgrounds, themeId.signal, { onChange: (backgrounds) => modifyContent(base, (saved) => void (saved.backgrounds = backgrounds)) }),
    unit: createMutable(content.unit),
    pronunciation: createMutable(content.pronunciation),
    items,
    selected: createMutable((content.items.find(({ id }) => id === before) ?? unwrapJi(content.items[0])).id),
    playSettings,
    assists: { instructions: createMutable(content.instructions), passed: createMutable(content.passed), not_yet: createMutable(content.not_yet) },
    suggest: createSuggest(history, content.items),
    isRefused,
    continueNextFn,

    // Nobody can say an empty word, so everything else comes after the words. Rows without anything in them, such as after
    // Enter in the last one, go away then.
    allowedStepChange: (_from, to) => {
      const isAllowed = to === "One" || isReady("get");
      isRefused.setNeq(!isAllowed);
      if (isAllowed && to !== "One") removeBlank(base);
      return isAllowed;
    },
    canContinueNext: () => isReady("signal"),
    continueNext: () => (step.get() === "Three" ? continueNextFn.run() : false),
    getAssetId: () => assetId,
    getModuleId: () => moduleId,

    getBackgrounds: () => base.backgrounds,
    getTheme: () => themeId,
    setTheme: (theme) => {
      themeId.set(theme);
      history.pushModify((data) => sayItBody.setTheme(data, theme));
    },
    getImageTagPriorities: () => [],
  };
  return base;
}

/** Changes the content, as a step of the history; `isSmall` saves it without one, so that undo does not go letter by letter. */
export function modifyContent({ history }: Pick<Base, "history">, modify: (content: SayItContent) => void, isSmall = false): void {
  const change = ({ content }: RawData): void => {
    if (content !== null) modify(content);
  };
  if (isSmall) history.saveCurrentModify(change);
  else history.pushModify(change);
}

export function setUnit(base: Base, unit: SayItUnit): void {
  if (base.unit.get() === unit) return;
  base.unit.set(unit);
  modifyContent(base, (content) => void (content.unit = unit));
}

export function setPronunciation(base: Base, pronunciation: SayItPronunciation): void {
  if (base.pronunciation.get() === pronunciation) return;
  base.pronunciation.set(pronunciation);
  // They say how each is said in the other one.
  forgetIdeas(base.suggest);
  modifyContent(base, (content) => void (content.pronunciation = pronunciation));
}

export function select(base: Base, id: string): void {
  base.selected.setNeq(id);
  lastSelected.set(base.history, id);
}

function setItems(base: Base, items: readonly SayItItem[], isSmall = false): void {
  base.items.set(items);
  base.isRefused.setNeq(false);
  modifyContent(base, (content) => void (content.items = [...items]), isSmall);
}

export function changeItem(base: Base, id: string, change: Partial<Omit<SayItItem, "id">>, isSmall = false): void {
  setItems(base, base.items.get().map((item) => (item.id === id ? { ...item, ...change } : item)), isSmall);
}

const roomFor = (items: readonly SayItItem[]): number => SAY_IT_MAX_ITEMS - items.length;

/** An empty item under the others, unless the last one is still empty. */
export function addItem(base: Base): void {
  const items = base.items.get();
  const last = unwrapJi(items.at(-1));
  if (isBlank(last)) {
    select(base, last.id);
    return;
  }
  if (roomFor(items) < 1) return;
  const item = newItem();
  // Before it is shown, so that nothing is selected in between.
  setItems(base, [...items, item]);
  select(base, item.id);
}

/** Reactive: how many of the chosen suggestions there is room for. */
export const chosenCount = ({ suggest, items }: Base): number =>
  Math.min(suggest.ideas.signal().filter(({ isChosen }) => isChosen).length, roomFor(items.signal().filter((item) => !isBlank(item))));

/** Adds what the teacher chose of the suggestions, in place of rows without anything in them. */
export function addChosen(base: Base): void {
  const { ideas, isOpen } = base.suggest;
  const written = base.items.get().filter((item) => !isBlank(item));
  const added = ideas
    .get()
    .filter(({ isChosen }) => isChosen)
    .slice(0, roomFor(written))
    .map(({ text, transliteration }) => newItem(text, transliteration));
  const [first] = added;
  if (first === undefined) return;
  setItems(base, [...written, ...added]);
  select(base, first.id);
  ideas.update((all) => all.filter(({ isChosen }) => !isChosen));
  isOpen.set(false);
}

const isBlank = (item: SayItItem): boolean => !isWritten(item) && item.transliteration.trim() === "" && item.audio === null;

/** Those with something in them; all of them if there is none. */
function unlessBlank(items: readonly SayItItem[]): readonly SayItItem[] {
  const written = items.filter((item) => !isBlank(item));
  return written.length === 0 ? items : written;
}

function removeBlank(base: Base): void {
  const before = base.items.get();
  const items = unlessBlank(before);
  if (items.length === before.length) return;
  if (!items.some(({ id }) => id === base.selected.get())) select(base, unwrapJi(items.at(-1)).id);
  setItems(base, items);
}

/** The one after it is selected, or the one before it if it was the last. The only one leaves an empty row. */
export function removeItem(base: Base, id: string): void {
  const before = base.items.get();
  const at = before.findIndex((item) => item.id === id);
  const left = before.filter((item) => item.id !== id);
  const items = left.length === 0 ? [newItem()] : left;
  if (base.selected.get() === id) select(base, unwrapJi(items[Math.min(at, items.length - 1)]).id);
  setItems(base, items);
}

export function moveItem(base: Base, id: string, by: -1 | 1): void {
  const items = [...base.items.get()];
  const from = items.findIndex((item) => item.id === id);
  const [item] = items.slice(from);
  if (item === undefined || from + by < 0 || from + by >= items.length) return;
  items.splice(from, 1);
  items.splice(from + by, 0, item);
  setItems(base, items);
}

export function updateSettings(base: Base, change: Partial<SayItPlaySettings>): void {
  const settings = { ...base.playSettings.get(), ...change };
  base.playSettings.set(settings);
  modifyContent(base, (content) => void (content.play_settings = settings));
}

/** Reactive: how many of all the words are not written yet. */
export function unfinished({ items }: Base): { readonly left: number; readonly all: number } {
  const all = unlessBlank(items.signal());
  return { left: all.filter(({ text }) => !isSayItTextComplete(text)).length, all: all.length };
}
