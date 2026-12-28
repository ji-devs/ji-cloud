// The areas a teacher drew, as older modules saved them.
//
// Owns: readStoredTrace, the #[serde(alias)] names of _groups/design.rs:469-502.
// Consumers: module/kinds/tapping-board/body.ts, module/kinds/find-answer/body.ts. Cases: the body.test.ts of both.
import type { Trace, TraceKind, TraceShape } from "../../contract/index";

const TRACE_KINDS: Readonly<Record<string, TraceKind>> = { wrong: "Wrong", correct: "Correct", regular: "Regular" };

type Points<Name extends string> = Extract<TraceShape, Readonly<Record<Name, unknown>>>[Name];
type OlderTraceShape = { readonly rect: Points<"Rect"> } | { readonly ellipse: Points<"Ellipse"> } | { readonly path: Points<"Path"> } | { readonly pathCommands: Points<"PathCommands"> };

function readShape(shape: TraceShape | OlderTraceShape): TraceShape {
  if ("rect" in shape) return { Rect: shape.rect };
  if ("ellipse" in shape) return { Ellipse: shape.ellipse };
  if ("path" in shape) return { Path: shape.path };
  if ("pathCommands" in shape) return { PathCommands: shape.pathCommands };
  return shape;
}

/** Trace with the older names of its kind and shape. */
export const readStoredTrace = (trace: Trace): Trace => ({ ...trace, kind: TRACE_KINDS[trace.kind] ?? trace.kind, shape: readShape(trace.shape) });
