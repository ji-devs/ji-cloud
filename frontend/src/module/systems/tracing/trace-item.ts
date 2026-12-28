// A new item of a tracing activity.
//
// Owns: TraceItem::new of shared/rust/src/domain/module/body/tracing.rs. Consumers: glyphs.ts, the tracing kind.
// Cases: glyphs.test.ts.
import type { Stroke, TraceItem } from "../../../contract/index";

/** TraceItem::new: without a guide and without a sound. */
export function newItem(id: string, label: string, strokes: Stroke[], laneWidth: number): TraceItem {
  return { id, label, strokes, lane_width: laneWidth, guide: null, audio: null };
}
