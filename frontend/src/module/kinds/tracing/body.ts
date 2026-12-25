// The Tracing module's body functions as the editor shell and the player take them.
//
// Owns: the names the kind uses for its body types, and its BodyExt (lib/module-body/tracing).
// Consumers: module/kinds/tracing/edit, module/kinds/tracing/play. Cases: body.test.ts, lib/module-body/module-body.test.ts.
import type { ItemSource, TraceItem, TracingContent, TracingModuleData, TracingPlaySettings, TracingStep } from "../../../contract/index";
import type { BodyExt } from "../../../lib/module-body/body";
import { TRACING_STEPS, tracingBodyExt } from "../../../lib/module-body/tracing";
import { readEditorState } from "../../shell/play/raw-data";

export type RawData = TracingModuleData;
export type Step = TracingStep;
export type { ItemSource, TraceItem, TracingContent, TracingPlaySettings };

const readState = readEditorState(TRACING_STEPS.list);

/** BodyExt, BodyConvert and TryFrom<Body> of tracing::ModuleData. */
export const tracingBody: BodyExt<RawData, null, Step> = {
  ...tracingBodyExt,
  tryFromBody: (body) => {
    const read = tracingBodyExt.tryFromBody(body);
    if (!read.ok || read.value.content === null) return read;
    // The player uses no editor state, but serde refuses content without a whole one (tracing.rs:138): reading it stops the page.
    return { ok: true, value: { content: { ...read.value.content, editor_state: readState(read.value.content.editor_state) } } };
  },
};
