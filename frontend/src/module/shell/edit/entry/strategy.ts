// What a module kind gives the shared editor shell: its body functions, its step list and its sections.
//
// Owns: the strategy interfaces. The shell knows no kind: every per-kind type is a type parameter and every per-kind
// function is a member of ModuleEditStrategy, built in module/kinds/<kind> (body.ts and edit/state.ts). Its `body` is the
// kind's BodyExt (lib/module-body/body.ts); the rest stands for the traits BaseExt, MainExt, SidebarExt, HeaderExt,
// FooterExt and OverlayExt, and for BaseInit (components/src/module/_common/edit/entry/base/state.rs).
// Consumers: module/shell/edit, module/groups/*/edit, module/kinds/*/edit.
// Cases: none of its own; entry/state.test.ts drives the shell with a small strategy.
import type { JSX } from "@solidjs/web";
import type { Component } from "solid-js";
import type { Asset, AssetId, CardPair, ModuleId, ModuleKind, ThemeId } from "../../../../contract/index";
import type { BodyExt } from "../../../../lib/module-body/body";
import type { Mutable } from "../../../../lib/mutable";
import type { MenuTabKind } from "../../../../ui/tabs/state";
import type { HistoryState } from "../history/state";

export type InitSource = "ForceRaw" | "Load" | "History" | "ChooseMode";

/** BaseInitFromRawArgs: passed to the kind to get a BaseInit. */
export interface BaseInitFromRawArgs<RawData, Step> {
  /** Not meant to be changed lower down, except while the base is created. */
  readonly step: Mutable<Step>;
  readonly stepsCompleted: Mutable<ReadonlySet<Step>>;
  readonly themeId: Mutable<ThemeId>;
  readonly assetId: AssetId;
  readonly moduleId: ModuleId;
  readonly asset: Asset;
  readonly raw: RawData;
  readonly source: InitSource;
  readonly history: HistoryState<RawData>;
  readonly moduleKind: ModuleKind;
}

/** ContinueNextFn: the custom continue function of a step; returns whether it handled the navigation. */
export type ContinueNextFn = Mutable<(() => boolean) | undefined>;

/** BaseExt. */
export interface BaseExt<Step> {
  /** Whether the step can be changed from the step bar. */
  allowedStepChange(from: Step, to: Step): boolean;
  /** A locked step is shown with a lock and never opens. Absent: false. */
  isStepLocked?(step: Step): boolean;
  /** Whether a step's header help is left out. Absent: false. */
  hidesStepHelp?(step: Step): boolean;
  /** Reactive: the line under the title, for a kind whose mode can change while it is open. Absent: the mode it was opened with. */
  modeLabel?(): string;
  /** Reactive: whether Continue can go on. */
  canContinueNext(): boolean;
  /** Custom navigation; false when it did not handle the navigation. */
  continueNext(): boolean;
  getAssetId(): AssetId;
  getModuleId(): ModuleId;
}

/** DomRenderable: `render` is called once per page body, in the owner of its section. */
export interface DomRenderable {
  render(): JSX.Element;
}

export interface MainExt extends DomRenderable {
  /** Separate, because the main area can scroll and the background does not count towards that. */
  renderBg?(): JSX.Element;
}

export interface SidebarExt extends DomRenderable {
  /** Reactive: the open tab, for the header tips. */
  tabKind(): MenuTabKind | undefined;
}

/** BaseInit. */
export interface BaseInit<Step, Base extends BaseExt<Step>> {
  readonly forceStep?: Step | undefined;
  readonly forceTheme?: ThemeId | undefined;
  readonly base: Base;
  readonly main: MainExt;
  readonly sidebar: SidebarExt;
  readonly header: DomRenderable;
  readonly footer: DomRenderable;
  readonly overlay: DomRenderable;
}

/** The cards a kind prints (get_card_pairs of components/src/module/_common/edit/jig/post_preview/print/cards.rs). */
export interface CardsPrint<RawData> {
  /** single: a card per side of a pair. double: a card has both sides. */
  readonly layout: "single" | "double";
  readonly pairs: (raw: RawData) => readonly CardPair[];
}

/** The content as a new activity of the same kind, in another mode. */
export interface OtherMode<RawData, Mode> {
  readonly mode: Mode;
  readonly make: () => RawData;
}

/** How the wasm build writes some fields of a kind's raw data, by field name; for the message to the preview frame. */
export interface RawFields {
  /** The #[serde(skip_serializing_if)] fields, by the empty value that leaves them out. */
  readonly leftOut?: Readonly<Record<string, "empty list" | "none">>;
  /** The f32 fields. */
  readonly singlePrecision?: readonly string[];
}

/** Everything the shell needs from one kind. */
export interface ModuleEditStrategy<RawData, Mode, Step, Base extends BaseExt<Step>> {
  readonly body: BodyExt<RawData, Mode, Step>;
  /** The component shown in a choose-mode option while the option's image cannot load (choose_mode_fallback_element). */
  readonly ChooseModeFallback?: Component<{ mode: string }>;
  /**
   * What the print button of the post-preview page prints: its cards, or "design", the picture of the module. Absent:
   * no print button (components/src/module/_common/edit/jig/post_preview/dom.rs:55-100).
   */
  readonly prints?: CardsPrint<RawData> | "design";
  /** The content in the kind's other modes, which the post-preview page offers as new activities. Absent: none. */
  readonly otherModes?: (raw: RawData) => readonly OtherMode<RawData, Mode>[];
  /** Absent: no such fields. */
  readonly rawFields?: RawFields;
  /** Runs for every phase change to Base: load, choose mode, undo and redo. Has no Solid owner: only Mutables and plain functions. */
  initFromRaw(args: BaseInitFromRawArgs<RawData, Step>): BaseInit<Step, Base> | Promise<BaseInit<Step, Base>>;
}

/** StateOpts. */
export interface StateOpts<RawData> {
  skipSaveForDebug: boolean;
  skipLoadJig: boolean;
  assetId: AssetId;
  moduleId: ModuleId;
  isMainScrollable: boolean;
  forceRaw: RawData | undefined;
}

/** StateOpts::new. */
export function createStateOpts<RawData>(assetId: AssetId, moduleId: ModuleId): StateOpts<RawData> {
  return { skipSaveForDebug: false, skipLoadJig: false, assetId, moduleId, isMainScrollable: true, forceRaw: undefined };
}
