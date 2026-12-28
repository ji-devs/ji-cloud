// Tracing: letters, numbers and shapes from Jigzi's own sets
// (frontend/apps/crates/entry/kids/src/kidzone/studio/tracing.rs).
//
// Consumers: editor.ts, tracing-view.tsx. Cases: tracing.test.tsx.
import { bodyToBodyByKind, tracingBody, type Body, type BuiltInSet, type TraceItem, type TracingModuleData } from "../../../../contract/index";
import { tracingBodyExt } from "../../../../lib/module-body/tracing";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { glyphToItem } from "../../../../module/systems/tracing/glyphs";
import type { Glyph } from "../../../../module/systems/tracing/glyph-set";
import type { EditorBase } from "../editor-base";
import { change, type Studio } from "../state";

const STR_NEED = "Choose at least one.";
const STR_FULL = "You can choose 6. Tap one again to take it out.";

const MOST = 6;

export interface TracingEditor extends EditorBase {
  readonly type: "Tracing";
  readonly set: Mutable<BuiltInSet>;
  readonly chosen: Mutable<readonly TraceItem[]>;
}

export function isSameGlyph(item: TraceItem, glyph: Glyph): boolean {
  return item.label === glyph.label && item.strokes.length === glyph.strokes.length && item.strokes.every(({ path }, i) => path === glyph.strokes[i]);
}

function withItems(firstSet: BuiltInSet, items: readonly TraceItem[]): TracingEditor {
  const set = createMutable(firstSet);
  const chosen = createMutable(items);
  return {
    type: "Tracing",
    set,
    chosen,
    isReady: () => chosen.signal().length > 0,
    need: () => STR_NEED,
    write: (_kind, body) => {
      const data = savedTracing(body);
      const { content } = data;
      if (content === null) return undefined;
      content.base.stickers = [];
      content.source = { BuiltIn: { set: set.get(), case: "Upper" } };
      content.selection = "Pick";
      content.items = structuredClone([...chosen.get()]);
      return tracingBody(data);
    },
  };
}

export function newTracing(): TracingEditor {
  return withItems("HebrewPrint", []);
}

export function openTracing({ content }: TracingModuleData): TracingEditor | undefined {
  if (content === null) return undefined;
  const { source, items } = content;
  return withItems(typeof source === "object" && "BuiltIn" in source ? source.BuiltIn.set : "HebrewPrint", items);
}

function savedTracing(body: Body | null): TracingModuleData {
  const value = body === null ? undefined : bodyToBodyByKind(body);
  if (value?.kind === "Tracing" && value.data.content !== null) return structuredClone(value.data);
  return tracingBodyExt.newWithModeAndTheme(null, "Jigzi");
}

/** Takes a sign, or takes it out again. */
export function tapGlyph(editor: TracingEditor, studio: Studio, glyph: Glyph): void {
  const chosen = editor.chosen.get();
  const index = chosen.findIndex((item) => isSameGlyph(item, glyph));
  if (index === -1 && chosen.length >= MOST) {
    studio.error.set(STR_FULL);
    return;
  }
  editor.chosen.set(index === -1 ? [...chosen, glyphToItem(glyph, crypto.randomUUID())] : chosen.filter((_, i) => i !== index));
  change(studio);
}
