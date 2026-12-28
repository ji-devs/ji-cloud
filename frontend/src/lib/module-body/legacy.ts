// A legacy activity's body: the ids of its files and its BodyExt. It has no modes, no steps and no theme.
//
// Copies shared/rust/src/domain/module/body/legacy.rs. Used by: index.ts and module/kinds/legacy.
// Checked by: module-body.test.ts against contract/generated/fixtures/module-body.json, and a unit test there for what
// has no output to write (no new body, nothing stored).
import { bodyToBodyByKind, legacyBody, PanicError, type LegacyModuleData } from "../../contract/index";
import { BODY_EXT_DEFAULTS, cannotConvert, UNIT_MODE, UNIT_STEP, type BodyExt } from "./body";

/** ModuleData::default() */
export function defaultLegacyModuleData(): LegacyModuleData {
  return { game_id: "", slide_id: "" };
}

/** `impl BodyExt<(), ()> for ModuleData`, BodyConvert (converts to nothing) and TryFrom<Body> */
export const legacyBodyExt: BodyExt<LegacyModuleData, null, null> = {
  ...BODY_EXT_DEFAULTS,
  kind: "Legacy",
  modes: UNIT_MODE,
  steps: UNIT_STEP,
  chooseModeList: UNIT_MODE.list,
  isLegacy: true,
  hasPreload: true,
  asBody: legacyBody,
  tryFromBody: (body) => {
    const value = bodyToBodyByKind(body);
    return value.kind === "Legacy" ? { ok: true, value: value.data } : { ok: false, error: "cannot convert body to legacy!" };
  },
  isComplete: () => true,
  newWithModeAndTheme: () => {
    // unimplemented!()
    throw new PanicError("not implemented: can't create new legacy modules!");
  },
  mode: () => undefined,
  requiresChooseMode: () => false,
  getTheme: () => undefined,
  setTheme: () => {},
  getEditorStateStep: () => undefined,
  setEditorStateStep: () => {},
  getEditorStateStepsCompleted: () => undefined,
  setEditorStateStepsCompleted: () => {},
  insertEditorStateStepCompleted: () => {},
  convertToBody: (_raw, target) => cannotConvert(target),
};
