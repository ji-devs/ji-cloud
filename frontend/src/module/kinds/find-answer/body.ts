// The Find the Answer module's body functions as the editor shell and the player take them.
//
// Owns: the names the kind uses for its body types, and its BodyExt, built from lib/module-body/find-answer
// (shared/rust/src/domain/module/body/find_answer.rs).
// Consumers: module/kinds/find-answer/edit, module/kinds/find-answer/play.
// Cases: body.test.ts, lib/module-body/module-body.test.ts.
import type { FindAnswerMode, FindAnswerModuleData, FindAnswerStep } from "../../../contract/index";
import type { BodyExt } from "../../../lib/module-body/body";
import { findAnswerBodyExt } from "../../../lib/module-body/find-answer";
import { readStoredTrace } from "../../../lib/module-body/trace";

export type RawData = FindAnswerModuleData;
export type Mode = FindAnswerMode;
export type Step = FindAnswerStep;

/** BodyExt, BodyConvert and TryFrom<Body> of find_answer::ModuleData. */
export const findAnswerBody: BodyExt<RawData, Mode, Step> = {
  ...findAnswerBodyExt,
  tryFromBody: (body) => {
    const read = findAnswerBodyExt.tryFromBody(body);
    if (!read.ok || read.value.content === null) return read;
    const { content } = read.value;
    // Every other field is there in all that was ever stored; without one of these the Rust body does not load at all.
    for (const field of ["question_field", "play_settings"]) {
      if (!(field in content)) return { ok: false, error: `missing field \`${field}\`` };
    }
    if (!("ordering" in content.play_settings)) return { ok: false, error: "missing field `ordering`" };
    return { ok: true, value: { content: { ...content, questions: content.questions.map((question) => ({ ...question, traces: question.traces.map(readStoredTrace) })) } } };
  },
};
