// What the trace editor changes in a Listen & Learn module: its areas, and the preview bubble that each one has.
//
// Owns: the Base part of entry/module/tapping-board/edit/src/base/actions.rs. The traces are kept by systems/traces/edit;
// these keep the bubbles and the history in step.
// Consumers: state.ts. Cases: actions.test.ts.
import type { Trace } from "../../../../../contract/index";
import { createTraceMeta, modifyContent, type Base } from "./state";

export function onTraceAdded(base: Base, trace: Trace): void {
  base.tracesMeta.update((metas) => [...metas, createTraceMeta()]);
  modifyContent(base.history, (content) => void content.traces.push(trace));
}

export function onTraceDeleted(base: Base, index: number): void {
  base.tracesMeta.update((metas) => metas.filter((_, at) => at !== index));
  modifyContent(base.history, (content) => void content.traces.splice(index, 1));
}

export function onTraceChanged(base: Base, index: number, trace: Trace): void {
  modifyContent(base.history, (content) => {
    content.traces[index] = trace;
  });
}
