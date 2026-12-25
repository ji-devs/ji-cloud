// What the four card editors (Memory, Matching, Flashcards, Card Quiz) share: the pairs of cards as they are edited, the
// selection, the background and the texts, with the shell's BaseExt.
//
// Owns: components/src/module/_groups/cards/edit/state.rs. The pairs live here and, as raw data, in the history; every
// function of actions.ts writes both. A card's text and image are Mutables of their own, shared by every copy of the card
// object, so typing never replaces the pair and its row stays.
// Consumers: every file of groups/cards/edit and module/kinds/<card kind>/edit.
// Cases: state.test.tsx.
import type {
  Audio,
  Background,
  Body,
  CardsBaseContent,
  CardsCard,
  CardsMode,
  CardsStep,
  Image,
  JigId,
  ModuleAssist,
  ModuleId,
  ModuleKind,
  ThemeId,
} from "../../../../contract/index";
import { clampedQuestionsPerPlay, clampPerPlay as clampActivityPerPlay } from "../../../../lib/assess-review";
import { panic, unwrapJi } from "../../../../lib/crash";
import { postToAssetEditor } from "../../../../lib/iframe";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { MIN_LIST_WORDS } from "../../../../lib/module-body/cards";
import { trim } from "../../../../lib/trim";
import type { ListError } from "../../../../ui/lists/list-error-tooltip";
import type { BaseExt, BaseInitFromRawArgs, ContinueNextFn } from "../../../shell/edit/entry/strategy";
import type { HistoryState } from "../../../shell/edit/history/state";
import { logInfo } from "../../../shell/edit/log";
import type { Side } from "../lookup";
import { startWithPair } from "./actions";
import type { DebugSettings } from "./debug";

/** RawDataExt: the saved data of a card kind. */
export interface CardsRawData {
  content: { base: CardsBaseContent } | null;
}

/** get_content and get_content_mut. */
export function getContent(raw: CardsRawData): CardsBaseContent | undefined {
  return raw.content?.base;
}

/** The texts stay in the Mutable while they are typed; the image too. */
export type CardContent =
  | { readonly kind: "Text"; readonly text: Mutable<string> }
  | { readonly kind: "Image"; readonly image: Mutable<Image | null> };

export interface Card {
  readonly audio: Audio | null;
  readonly content: CardContent;
}

/** A replaced pair is a new array, which makes a new row of cards. */
export type Pair = readonly [Card, Card];

export type SelectedSide = { readonly one: Side } | "both";

export interface Selection {
  readonly index: number;
  readonly side: SelectedSide;
}

export interface CardsBase<RawData extends CardsRawData, Extra> extends BaseExt<CardsStep> {
  readonly jigId: JigId;
  readonly moduleId: ModuleId;
  readonly moduleKind: ModuleKind;
  readonly history: HistoryState<RawData>;
  /** Read only here: the shell changes it. */
  readonly step: Pick<Mutable<CardsStep>, "get" | "signal">;
  readonly themeId: Mutable<ThemeId>;
  readonly instructions: Mutable<ModuleAssist>;
  readonly feedback: Mutable<ModuleAssist>;
  readonly mode: CardsMode;
  readonly listError: Mutable<ListError | null>;
  readonly pairs: Mutable<readonly Pair[]>;
  readonly selectedPair: Mutable<Selection | null>;
  readonly background: Mutable<Background | null>;
  readonly canContinue: Mutable<boolean>;
  /** Set through setContinueNext. */
  readonly continueNextFn: ContinueNextFn;
  readonly dropContinueNext: Mutable<(() => void) | undefined>;
  readonly extra: Extra;
  readonly debug: DebugSettings;
  /**
   * The module is an activity of an Assess & Review JIG: its cards come from the JIG's question bank, so the Content
   * step is locked.
   */
  readonly assessReview: boolean;
  /** Assess & Review JIGs: how many questions each play deals to this activity. */
  readonly perPlay: Mutable<number>;
  readonly asBody: (raw: RawData) => Body;
}

export interface CardsBaseOptions<RawData, Extra> {
  readonly asBody: (raw: RawData) => Body;
  readonly extra: Extra;
  readonly debug: DebugSettings;
}

/** CardsBase::new. */
export function createCardsBase<RawData extends CardsRawData, Extra>(
  args: BaseInitFromRawArgs<RawData, CardsStep>,
  options: CardsBaseOptions<RawData, Extra>,
): CardsBase<RawData, Extra> {
  const { raw, assetId, asset, moduleId, themeId, history, step, moduleKind } = args;
  const { asBody, extra, debug } = options;
  const content = unwrapJi(getContent(raw));

  // skip_serializing: an ordinary JIG has no assessReview field.
  const assessReview = debug.assessReview || ("jig" in asset && (asset.jig.jigData.assessReview ?? null) !== null);
  if (assessReview && step.get() === "One") step.set("Two");
  // Legacy behavior: components/src/module/_groups/cards/edit/state.rs:163 (PB-C11-cards-nonjig-editor-panic): only a JIG's
  // module can be edited.
  const jigId = "jigId" in assetId ? assetId.jigId : panic("explicit panic");

  // The sidebar's steps set it.
  const canContinue = createMutable(false);
  const continueNextFn: ContinueNextFn = createMutable<(() => boolean) | undefined>(undefined);
  const pairs = createMutable<readonly Pair[]>(content.pairs.map(([left, right]) => [cardFromRaw(left), cardFromRaw(right)]));

  // Without enough cards there is nothing to design or to preview, whatever step was saved last.
  if (!assessReview && !isValid(pairs.get())) step.set("One");

  const isStepLocked = (locked: CardsStep): boolean => assessReview && locked === "One";
  const base: CardsBase<RawData, Extra> = {
    jigId,
    moduleId,
    moduleKind,
    history,
    step,
    themeId,
    instructions: createMutable(content.instructions),
    feedback: createMutable(content.feedback),
    mode: content.mode,
    listError: createMutable<ListError | null>(null),
    pairs,
    selectedPair: createMutable<Selection | null>(null),
    background: createMutable(content.background),
    canContinue,
    continueNextFn,
    dropContinueNext: createMutable<(() => void) | undefined>(undefined),
    extra,
    debug,
    assessReview,
    perPlay: createMutable(clampedQuestionsPerPlay(asBody(raw)) ?? 0),
    asBody,

    getAssetId: () => ({ jigId }),
    getModuleId: () => moduleId,
    isStepLocked,
    allowedStepChange: (from, to) => !isStepLocked(to) && (from !== "One" || isValid(pairs.get())),
    canContinueNext: () => canContinue.signal(),
    continueNext: () => {
      if (!canContinue.get()) return false;
      const current = step.get();
      return (current === "One" || current === "Three") && (continueNextFn.get()?.() ?? false);
    },
  };

  // Images mode gives the teacher no list to start from, so it starts with one pair to drop images on.
  if (args.source !== "History" && base.mode === "Images" && pairs.get().length === 0) startWithPair(base);
  return base;
}

/** Assess & Review JIGs: a questions-per-play value inside this activity's range; other JIGs: unchanged. */
export function clampPerPlay<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>, value: number): number {
  return base.assessReview ? clampActivityPerPlay(base.moduleKind, value, base.pairs.get().length) : value;
}

/** Reads the questions-per-play value again after a settings change. */
export function refreshPerPlay<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>): void {
  const value = clampedQuestionsPerPlay(base.asBody(base.history.getCurrent()));
  if (value !== undefined) base.perPlay.setNeq(value);
}

/**
 * What Continue does inside the open step. The function owned its step's state (an Rc in the closure), so what the state
 * holds ends when the next step sets its own function, not when the step's sidebar goes: the design step sets none, and a
 * base that is replaced keeps it for good. `drop` ends it.
 */
export function setContinueNext<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>, next: () => boolean, drop?: () => void): void {
  const dropPrevious = base.dropContinueNext.get();
  base.continueNextFn.set(next);
  base.dropContinueNext.set(drop);
  dropPrevious?.();
}

/** Assess & Review JIGs: asks the JIG editor to open the question bank. */
export function openQuestionBank(): void {
  if (!postToAssetEditor("OpenQuestionBank").ok) logInfo("Couldn't post message to the editor");
}

/** The question side of each pair (text cards only), for the bank panel's preview. */
export function questionTexts(pairs: readonly Pair[]): string[] {
  return pairs.flatMap(([left]) => (left.content.kind === "Text" ? [left.content.text.get()] : []));
}

/** At least two pairs, and content on every card: what the server calls a finished module. */
export function isValid(pairs: readonly Pair[]): boolean {
  return pairs.length >= MIN_LIST_WORDS && emptyCards(pairs, "get") === 0;
}

/** The same; tracks the pairs and every card's content. */
export function isValidSignal<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>): boolean {
  const pairs = base.pairs.signal();
  const empty = emptyCards(pairs, "signal");
  return pairs.length >= MIN_LIST_WORDS && empty === 0;
}

/** How many cards have no content; a text of spaces is none. With "signal" it tracks every card. */
export function emptyCards(pairs: readonly Pair[], read: "get" | "signal"): number {
  return pairs.flat().filter(({ content }) => (content.kind === "Text" ? trim(content.text[read]()) === "" : content.image[read]() === null)).length;
}

/** Reactive: is_empty_signal. */
export function isEmptySignal<RawData extends CardsRawData, Extra>(base: CardsBase<RawData, Extra>): boolean {
  return base.pairs.signal().length === 0;
}

export function newTextCard(text: string): Card {
  return { audio: null, content: { kind: "Text", text: createMutable(text) } };
}

export function newImageCard(image: Image | null): Card {
  return { audio: null, content: { kind: "Image", image: createMutable(image) } };
}

/** as_text_mutable. */
export function textOf({ content }: Card): Mutable<string> {
  return content.kind === "Text" ? content.text : panic("not a text type!");
}

/** as_image_mutable. */
export function imageOf({ content }: Card): Mutable<Image | null> {
  return content.kind === "Image" ? content.image : panic("not an image type!");
}

export function cardFromRaw(raw: CardsCard): Card {
  const content = raw.card_content;
  const card = "Text" in content ? newTextCard(content.Text) : newImageCard(content.Image);
  return { ...card, audio: raw.audio };
}

export function cardToRaw({ audio, content }: Card): CardsCard {
  return { audio, card_content: content.kind === "Text" ? { Text: content.text.get() } : { Image: content.image.get() } };
}
