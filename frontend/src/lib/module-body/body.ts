// The parts of the module body every kind shares: the Extension traits BodyExt, ModeExt, StepExt and BodyConvert as
// interfaces a kind fills in, ModuleAssist, Transform, the animation ids and the theme default.
//
// Copies shared/rust/src/domain/module/body.rs (the `impl Body` functions over all kinds are in index.ts).
// Used by: the module shells, groups and systems (this file only) and every kind's file in this directory.
// Data is the backend's JSON form (None is null). The set* members write into the value they are given, as the Rust
// `&mut self` methods do: call them on the copy a history step hands out.
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json (written by
// shared/rust/tests/contract/module_body.rs); accessors and constructors by unit tests in the same file.
import type {
  Audio,
  Body,
  HoverAnimation,
  ModuleAssist,
  ModuleAssistUi,
  ModuleKind,
  Result,
  ShowHideAnimation,
  ThemeId,
  Transform,
} from "../../contract/index";

/** ThemeId::default() (body.rs:791-795). lib/themes.ts offers it too, from here. */
export const DEFAULT_THEME_ID: ThemeId = "Blank";

/** trait ModeExt: a kind's modes. A kind that ignores the mode uses UNIT_MODE (`impl ModeExt for ()`). */
export interface ModeExt<Mode> {
  /** Default::default() */
  readonly default: Mode;
  /** get_list() */
  readonly list: readonly Mode[];
  asStrId(mode: Mode): string;
  label(mode: Mode): string;
}

/** trait StepExt: a kind's editor steps. A kind that ignores the step uses UNIT_STEP (`impl StepExt for ()`). */
export interface StepExt<Step> {
  /** Default::default() */
  readonly default: Step;
  /** get_list() */
  readonly list: readonly Step[];
  /** get_preview() */
  readonly preview: Step;
  next(step: Step): Step | undefined;
  asNumber(step: Step): number;
  label(step: Step): string;
}

/** StepExt::is_preview */
export function isPreview<Step>(ext: StepExt<Step>, step: Step): boolean {
  return step === ext.preview;
}

/** `impl ModeExt for ()`: serde writes () as null. */
export const UNIT_MODE: ModeExt<null> = {
  default: null,
  list: [],
  asStrId: () => "",
  label: () => "",
};

/** `impl StepExt for ()` */
export const UNIT_STEP: StepExt<null> = {
  default: null,
  list: [],
  preview: null,
  next: () => undefined,
  asNumber: () => 0,
  label: () => "",
};

/**
 * traits BodyExt + BodyConvert + TryFrom<Body> of one kind's ModuleData (`RawData`).
 * choose_mode_fallback_element is not here: it names a component, so it is a member of the kind's strategy object.
 */
export interface BodyExt<RawData, Mode, Step> {
  /** kind() */
  readonly kind: ModuleKind;
  readonly modes: ModeExt<Mode>;
  readonly steps: StepExt<Step>;
  /** choose_mode_list() */
  readonly chooseModeList: readonly Mode[];
  /** choose_mode_header(): the choose-mode screen's header, if not the module's default. */
  readonly chooseModeHeader: string | undefined;
  /** choose_mode_subtitle() */
  readonly chooseModeSubtitle: string | undefined;
  /** is_legacy() */
  readonly isLegacy: boolean;
  /** has_preload(): wait for a manual phase change to Init. */
  readonly hasPreload: boolean;
  /** convertable_list() */
  readonly convertableList: readonly ModuleKind[];
  asBody(raw: RawData): Body;
  /** TryFrom<Body> */
  tryFromBody(body: Body): Result<RawData, string>;
  isComplete(raw: RawData): boolean;
  newWithModeAndTheme(mode: Mode, themeId: ThemeId): RawData;
  mode(raw: RawData): Mode | undefined;
  requiresChooseMode(raw: RawData): boolean;
  getTheme(raw: RawData): ThemeId | undefined;
  setTheme(raw: RawData, themeId: ThemeId): void;
  getEditorStateStep(raw: RawData): Step | undefined;
  setEditorStateStep(raw: RawData, step: Step): void;
  /** A new Set each time, or undefined without content. */
  getEditorStateStepsCompleted(raw: RawData): Set<Step> | undefined;
  setEditorStateStepsCompleted(raw: RawData, stepsCompleted: Iterable<Step>): void;
  insertEditorStateStepCompleted(raw: RawData, step: Step): void;
  convertToBody(raw: RawData, kind: ModuleKind): Result<Body, string>;
}

/** The members with a default in the Rust traits; a kind overrides what its impl overrides. */
export const BODY_EXT_DEFAULTS = {
  chooseModeHeader: undefined,
  chooseModeSubtitle: undefined,
  isLegacy: false,
  hasPreload: false,
  convertableList: [],
} as const satisfies Partial<BodyExt<never, never, never>>;

// Legacy behavior: shared/rust/src/domain/module/body.rs:307 (PB-Q-base-15): the error for
// Flashcards names matching. It only reaches a crash message.
const CONVERT_ERRORS: Readonly<Record<ModuleKind, string>> = {
  Memory: "cannot convert to memory game!",
  Matching: "cannot convert to matching!",
  Flashcards: "cannot convert to matching!",
  CardQuiz: "cannot convert to quiz game!",
  Poster: "cannot convert to talking poster!",
  TappingBoard: "cannot convert to Listen & Learn!",
  DragDrop: "cannot convert to drag & drop!",
  Cover: "cannot convert to cover!",
  ResourceCover: "cannot convert to resource cover!",
  FindAnswer: "cannot convert to answer this!",
  Tracing: "cannot convert to tracing!",
  WordPuzzles: "cannot convert to word puzzles!",
  Video: "cannot convert to video!",
  Embed: "cannot convert to embed!",
  HtmlPackage: "cannot convert to custom activity!",
  AlefBetWheel: "cannot convert to Alef-Bet Wheel!",
  ShoreshWheel: "cannot convert to Shoresh Wheel!",
  DigSite: "cannot convert to dig site!",
  SayIt: "cannot convert to say it!",
  Legacy: "cannot convert to legacy!",
};

/** The default body of every BodyConvert::convert_to_*: a kind that cannot become `kind` (itself included). */
export function cannotConvert(kind: ModuleKind): Result<Body, string> {
  return { ok: false, error: CONVERT_ERRORS[kind] };
}

/** The kinds whose steps are the first of these, one screen per step, the last one the preview (every kind but Legacy). */
export function stepExt<Step extends string>(labels: Readonly<Record<Step, string>>): StepExt<Step> {
  const list = Object.keys(labels) as Step[];
  const [first, last] = [list[0], list.at(-1)];
  if (first === undefined || last === undefined) throw new Error("a StepExt needs a step");
  return {
    default: first,
    list,
    preview: last,
    next: (step) => list[list.indexOf(step) + 1],
    asNumber: (step) => list.indexOf(step) + 1,
    label: (step) => labels[step],
  };
}

/** A ModeExt from its table: the keys in the order of get_list(), each with as_str_id() and label(). */
export function modeExt<Mode extends string>(defaultMode: Mode, table: Readonly<Record<Mode, readonly [strId: string, label: string]>>): ModeExt<Mode> {
  return {
    default: defaultMode,
    list: Object.keys(table) as Mode[],
    asStrId: (mode) => table[mode][0],
    label: (mode) => table[mode][1],
  };
}

/** What a kind whose ModuleData is `{ content }` adds to the members all of them write alike. */
export interface ContentKind<Content, Mode, Step> {
  readonly kind: ModuleKind;
  readonly modes: ModeExt<Mode>;
  readonly steps: StepExt<Step>;
  readonly chooseModeHeader?: string;
  readonly chooseModeSubtitle?: string;
  asBody(raw: { content: Content | null }): Body;
  tryFromBody(body: Body): Result<{ content: Content | null }, string>;
  newContent(mode: Mode, themeId: ThemeId): Content;
  /** The content's mode. Absent for a kind without modes: mode() is None and no mode has to be chosen. */
  mode?(content: Content): Mode;
  /** The part of the content that holds the theme. */
  themed(content: Content): { theme: ThemeId };
  /** is_complete() of a body with content; absent when having content is enough. */
  isContentComplete?(content: Content): boolean;
}

/** BodyExt of a kind whose ModuleData is `{ content }`, apart from the card kinds (cards.ts). */
export function contentBodyExt<Content extends { editor_state: { step: Step; steps_completed: Step[] } }, Mode, Step>(
  kind: ContentKind<Content, Mode, Step>,
): BodyExt<{ content: Content | null }, Mode, Step> {
  type RawData = { content: Content | null };
  const setStepsCompleted = (raw: RawData, steps: Iterable<Step>): void => {
    if (raw.content !== null) raw.content.editor_state.steps_completed = [...new Set(steps)];
  };
  const getStepsCompleted = (raw: RawData): Set<Step> | undefined =>
    raw.content === null ? undefined : new Set(raw.content.editor_state.steps_completed);
  return {
    ...BODY_EXT_DEFAULTS,
    kind: kind.kind,
    modes: kind.modes,
    steps: kind.steps,
    chooseModeList: kind.modes.list,
    chooseModeHeader: kind.chooseModeHeader,
    chooseModeSubtitle: kind.chooseModeSubtitle,
    asBody: kind.asBody,
    tryFromBody: kind.tryFromBody,
    isComplete: (raw) => raw.content !== null && (kind.isContentComplete?.(raw.content) ?? true),
    newWithModeAndTheme: (mode, themeId) => ({ content: kind.newContent(mode, themeId) }),
    mode: (raw) => (raw.content === null ? undefined : kind.mode?.(raw.content)),
    requiresChooseMode: (raw) => kind.mode !== undefined && raw.content === null,
    getTheme: (raw) => (raw.content === null ? undefined : kind.themed(raw.content).theme),
    setTheme: (raw, themeId) => {
      if (raw.content !== null) kind.themed(raw.content).theme = themeId;
    },
    getEditorStateStep: (raw) => raw.content?.editor_state.step,
    setEditorStateStep: (raw, step) => {
      if (raw.content !== null) raw.content.editor_state.step = step;
    },
    getEditorStateStepsCompleted: getStepsCompleted,
    setEditorStateStepsCompleted: setStepsCompleted,
    insertEditorStateStepCompleted: (raw, step) => {
      const steps = getStepsCompleted(raw);
      if (steps !== undefined) setStepsCompleted(raw, steps.add(step));
    },
    convertToBody: (_raw, target) => cannotConvert(target),
  };
}

/** ModuleAssist::default() as the API sends it (always_show is never on the wire). */
export function defaultModuleAssist(): ModuleAssist {
  return { text: null, audio: null };
}

/** ModuleAssist::new: does not override the module assist behaviour. */
export function newModuleAssist(text: string | null, audio: Audio | null): ModuleAssistUi {
  return { text, audio, always_show: false };
}

/** ModuleAssist::has_content. Accepts the frame form too, where None is undefined. */
export function moduleAssistHasContent(assist: { readonly text?: string | null | undefined; readonly audio?: Audio | null | undefined }): boolean {
  return (assist.text ?? null) !== null || (assist.audio ?? null) !== null;
}

/** Transform::identity, which is also its Default. */
export function identityTransform(): Transform {
  return { translation: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1], origin: [0, 0, 0] };
}

/** HoverAnimation::as_str */
export const HOVER_ANIMATION_STR: Readonly<Record<HoverAnimation, string>> = {
  Grow: "grow",
  Tilt: "tilt",
  Buzz: "buzz",
};

/** ShowHideAnimation::as_str */
export const SHOW_HIDE_ANIMATION_STR: Readonly<Record<ShowHideAnimation, string>> = {
  Appear: "appear",
  FadeInTop: "fade-in-top",
  FadeInBottom: "fade-in-bottom",
  FadeInLeft: "fade-in-left",
  FadeInRight: "fade-in-right",
};
