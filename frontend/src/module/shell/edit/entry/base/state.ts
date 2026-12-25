// The editor of a module whose content exists: step, steps done, history and the sections the kind gave.
//
// Owns: AppBase and the init arguments the kind gets (components/src/module/_common/edit/entry/base/state.rs). One AppBase
// lives per load, mode choice, undo and redo; a step change keeps it.
// The step can be written by the kind only while its base is created (an Assess & Review JIG starts at step Two).
// Consumers: entry/actions.ts creates it; base.tsx renders it. Cases: entry/state.test.ts.
import type { Asset, AssetId, ModuleId, ThemeId } from "../../../../../contract/index";
import { DEFAULT_THEME_ID, type BodyExt } from "../../../../../lib/module-body/body";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { HistoryState } from "../../history/state";
import type { BaseExt, BaseInit, BaseInitFromRawArgs, InitSource, ModuleEditStrategy, RawFields } from "../strategy";

export interface AppBase<RawData, Mode, Step, Base extends BaseExt<Step>> extends Pick<BaseInit<Step, Base>, "base" | "main" | "sidebar" | "header" | "footer" | "overlay"> {
  readonly body: BodyExt<RawData, Mode, Step>;
  readonly prints: ModuleEditStrategy<RawData, Mode, Step, Base>["prints"];
  readonly rawFields: RawFields | undefined;
  readonly step: Mutable<Step>;
  readonly asset: Asset;
  readonly stepsCompleted: Mutable<ReadonlySet<Step>>;
  readonly history: HistoryState<RawData>;
  /**
   * Only for JIGs. Legacy behavior: components/src/module/_common/edit/entry/base/state.rs:166 (PB-Q-base-39): never set
   * back to false, so the post-preview page is left only by undo or redo, which make a new AppBase.
   */
  readonly jigIsPostPreview: Mutable<boolean>;
  /**
   * The mode the module was opened with, for the line under the title.
   * Legacy behavior: shared/rust/src/domain/module/body/word_puzzles.rs:281 (PB-BH2-word-puzzles-heading): Word Puzzles
   * can change its mode while it is open, and the line stays until the editor is opened again.
   */
  readonly mode: Mode | undefined;
}

/** BaseInitFromRawArgs::new. */
export function createBaseInitFromRawArgs<RawData, Mode, Step>(
  body: BodyExt<RawData, Mode, Step>,
  args: { assetId: AssetId; moduleId: ModuleId; asset: Asset; raw: RawData; source: InitSource; history: HistoryState<RawData> },
): BaseInitFromRawArgs<RawData, Step> {
  const { raw } = args;
  return {
    ...args,
    step: createMutable(body.getEditorStateStep(raw) ?? body.steps.default),
    stepsCompleted: createMutable<ReadonlySet<Step>>(new Set(body.getEditorStateStepsCompleted(raw) ?? [])),
    themeId: createMutable<ThemeId>(body.getTheme(raw) ?? DEFAULT_THEME_ID),
    moduleKind: body.kind,
  };
}

/** AppBase::new: asks the kind for its sections, then applies the debug overrides. */
export async function createAppBase<RawData, Mode, Step, Base extends BaseExt<Step>>(
  strategy: ModuleEditStrategy<RawData, Mode, Step, Base>,
  args: BaseInitFromRawArgs<RawData, Step>,
): Promise<AppBase<RawData, Mode, Step, Base>> {
  const mode = strategy.body.mode(args.raw);
  const init = await strategy.initFromRaw(args);
  if (init.forceStep !== undefined) args.step.setNeq(init.forceStep);
  if (init.forceTheme !== undefined) args.themeId.setNeq(init.forceTheme);
  return {
    body: strategy.body,
    prints: strategy.prints,
    rawFields: strategy.rawFields,
    step: args.step,
    asset: args.asset,
    base: init.base,
    main: init.main,
    sidebar: init.sidebar,
    header: init.header,
    footer: init.footer,
    overlay: init.overlay,
    stepsCompleted: args.stepsCompleted,
    history: args.history,
    jigIsPostPreview: createMutable(false),
    mode,
  };
}
