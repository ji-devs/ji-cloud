// The Cover module's body functions as the editor shell and the player take them.
//
// Owns: the names the kind uses for its body types, and its BodyExt, built from lib/module-body/cover
// (shared/rust/src/domain/module/body/cover.rs). A cover has no modes.
// Consumers: module/kinds/cover/edit, module/kinds/cover/play.
// Cases: body.test.ts, lib/module-body/module-body.test.ts.
import type { CoverModuleData, CoverStep } from "../../../contract/index";
import type { BodyExt } from "../../../lib/module-body/body";
import { coverBodyExt } from "../../../lib/module-body/cover";

export type RawData = CoverModuleData;
export type Step = CoverStep;

/** <Step as Deserialize>. Legacy behavior: cover.rs:142-154 (PB-Q-cover-01): a cover stored on the preview step opens on the settings. */
const readStep = (step: Step): Step => (step === "Four" ? "Three" : step);

/** BodyExt, BodyConvert and TryFrom<Body> of cover::ModuleData. */
export const coverBody: BodyExt<RawData, null, Step> = {
  ...coverBodyExt,
  tryFromBody: (body) => {
    const read = coverBodyExt.tryFromBody(body);
    if (!read.ok || read.value.content === null) return read;
    const { step, steps_completed } = read.value.content.editor_state;
    const editor_state = { step: readStep(step), steps_completed: [...new Set(steps_completed.map(readStep))] };
    return { ok: true, value: { content: { ...read.value.content, editor_state } } };
  },
};
