// Tracing's body: its steps, play settings, when its items are complete, and its BodyExt. It has no modes.
//
// Copies shared/rust/src/domain/module/body/tracing.rs. What only the kind calls (Attempts::allows_another,
// BuiltInSet::has_case, TraceItem::new, BASELINE_Y) comes with it. Used by: ../index.ts and module/kinds/tracing.
// Checked by: ../module-body.test.ts against contract/generated/fixtures/module-body.json; the limits by tracing.test.ts
// against tracing-validation.json.
import { bodyToBodyByKind, tracingBody, type TracingContent, type TracingModuleData, type TracingPlaySettings, type TracingStep } from "../../../contract/index";
import { contentBodyExt, stepExt, UNIT_MODE, type BodyExt, type StepExt } from "../body";
import { defaultDesignBaseContent } from "../design";
import { validateItem } from "./validation";

/** Most items one activity can hold (tracing.rs:37). */
export const MAX_ITEMS = 50;
/** Default passing score (tracing.rs:39). */
export const DEFAULT_PASSING_SCORE = 70;

/** `impl StepExt for Step` */
export const TRACING_STEPS: StepExt<TracingStep> = stepExt({ One: "Design", Two: "Content", Three: "Settings", Four: "Preview" });

/** PlaySettings::default() */
export function defaultTracingPlaySettings(): TracingPlaySettings {
  return {
    passing_score: DEFAULT_PASSING_SCORE,
    strictness: "Medium",
    attempts: "Unlimited",
    out_of_order: "StopAndShowStart",
    show_start: true,
    show_score: true,
    student_picks_color: true,
    unlock_cursors: true,
  };
}

/** Content::is_valid: 1 to MAX_ITEMS items, each valid. */
export function isTracingContentValid(content: Pick<TracingContent, "items">): boolean {
  const { items } = content;
  return items.length > 0 && items.length <= MAX_ITEMS && items.every((item) => validateItem(item).ok);
}

/** `impl BodyExt<(), Step> for ModuleData`, BodyConvert (converts to nothing) and TryFrom<Body> */
export const tracingBodyExt: BodyExt<TracingModuleData, null, TracingStep> = contentBodyExt<TracingContent, null, TracingStep>({
  kind: "Tracing",
  modes: UNIT_MODE,
  steps: TRACING_STEPS,
  asBody: tracingBody,
  tryFromBody: (body) => {
    const value = bodyToBodyByKind(body);
    return value.kind === "Tracing" ? { ok: true, value: value.data } : { ok: false, error: "cannot convert body to tracing!" };
  },
  newContent: (_mode, themeId) => ({
    base: defaultDesignBaseContent(themeId),
    editor_state: { step: TRACING_STEPS.default, steps_completed: [] },
    source: { BuiltIn: { set: "English", case: "Upper" } },
    selection: "One",
    items: [],
    play_settings: defaultTracingPlaySettings(),
  }),
  themed: (content) => content.base,
  isContentComplete: isTracingContentValid,
});
