// Drag & Drop's body: its modes and steps, play settings, a new body's content and its BodyExt.
//
// Copies shared/rust/src/domain/module/body/drag_drop.rs and drag_drop/play_settings.rs. Used by: index.ts and
// module/kinds/drag-drop.
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json.
import {
  bodyToBodyByKind,
  dragDropBody,
  type DragDropContent,
  type DragDropItemKind,
  type DragDropMode,
  type DragDropModuleData,
  type DragDropPlaySettings,
  type DragDropStep,
  type Interactive,
  type ThemeId,
} from "../../contract/index";
import { contentBodyExt, DEFAULT_THEME_ID, defaultModuleAssist, modeExt, stepExt, type BodyExt, type ModeExt, type StepExt } from "./body";
import { defaultBackgrounds, defaultText } from "./design";

/** `impl ModeExt for Mode` */
export const DRAG_DROP_MODES: ModeExt<DragDropMode> = modeExt<DragDropMode>("SettingTable", {
  SettingTable: ["setting-table", "Set a Table"],
  Sorting: ["sorting", "Sorting"],
  WordBuilder: ["word-builder", "Build a Word"],
  SentenceBuilder: ["sentence-builder", "Build a Sentence"],
  Matching: ["matching", "Matching"],
  DressUp: ["dress-up", "Dress Up"],
  SceneBuilder: ["scene-builder", "Build a Scene"],
});

/** `impl StepExt for Step` */
export const DRAG_DROP_STEPS: StepExt<DragDropStep> = stepExt({
  One: "Design",
  Two: "Content",
  Three: "Interaction",
  Four: "Settings",
  Five: "Preview",
});

/** PlaySettings::default() */
export function defaultDragDropPlaySettings(): DragDropPlaySettings {
  return { time_limit: null, hint: "None" };
}

/** Interactive::default() */
export function defaultInteractive(): Interactive {
  return { audio: null, target_transform: null };
}

/** ItemKind::is_interactive */
export function isInteractive(kind: DragDropItemKind): kind is { Interactive: Interactive } {
  return kind !== "Static";
}

/** Content::default() with the given mode and theme (its Default is SettingTable and Blank): no items. */
export function defaultDragDropContent(mode: DragDropMode = DRAG_DROP_MODES.default, theme: ThemeId = DEFAULT_THEME_ID): DragDropContent {
  // item_targets stays absent: `skip_serializing_if = "Vec::is_empty"`.
  return {
    instructions: defaultModuleAssist(),
    theme,
    backgrounds: defaultBackgrounds(),
    items: [],
    editor_state: { step: DRAG_DROP_STEPS.default, steps_completed: [] },
    mode,
    target_areas: [],
    play_settings: defaultDragDropPlaySettings(),
    feedback: defaultModuleAssist(),
  };
}

/** `impl BodyExt<Mode, Step> for ModuleData`, BodyConvert (converts to nothing) and TryFrom<Body> */
export const dragDropBodyExt: BodyExt<DragDropModuleData, DragDropMode, DragDropStep> = contentBodyExt<DragDropContent, DragDropMode, DragDropStep>({
  kind: "DragDrop",
  modes: DRAG_DROP_MODES,
  steps: DRAG_DROP_STEPS,
  asBody: dragDropBody,
  tryFromBody: (body) => {
    const value = bodyToBodyByKind(body);
    return value.kind === "DragDrop" ? { ok: true, value: value.data } : { ok: false, error: "cannot convert body to drag & drop!" };
  },
  newContent: (mode, themeId) => ({
    ...defaultDragDropContent(mode, themeId),
    items: [{ sticker: { Text: defaultText() }, kind: "Static" }],
  }),
  mode: (content) => content.mode,
  themed: (content) => content,
});
