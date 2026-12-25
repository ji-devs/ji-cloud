// A tracing activity for the tests of the player.
//
// Owns: test helpers only. Consumers: the tests of module/kinds/tracing/play. Cases: none of its own.
import { vi } from "vitest";
import type { TraceItem, TracingContent, TracingPlaySettings } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { defaultTracingPlaySettings } from "../../../../../lib/module-body/tracing";
import { createMutable } from "../../../../../lib/mutable";
import type { InitSource, ModulePlayPhase } from "../../../../shell/play/entry/state";
import { tracingBody } from "../../body";
import { newItem } from "../../../../systems/tracing/trace-item";
import { createBase, type Base } from "./state";

export const JIG = "00000000-0000-4000-8000-0000000000a0";
export const AUDIO = { id: "00000000-0000-4000-8000-0000000000a1", lib: "User" } as const;

/** One vertical stroke, which `drawLine` of components/testing.ts can follow. */
export function lineItem(label: string, content: Partial<TraceItem> = {}): TraceItem {
  return { ...newItem(`00000000-0000-4000-8000-0000000000b${label.length}`, label, [{ path: "M500 180 L500 780" }], 160), ...content };
}

export interface ActivityOptions {
  readonly content?: Partial<TracingContent>;
  readonly settings?: Partial<TracingPlaySettings>;
  readonly phase?: ModulePlayPhase;
  readonly source?: InitSource;
}

export function activity({ content = {}, settings = {}, phase = "Playing", source = "Load" }: ActivityOptions = {}): Base {
  const defaults = unwrapJi(tracingBody.newWithModeAndTheme(null, "Chalkboard").content);
  return createBase({
    assetId: { jigId: JIG },
    moduleId: JIG,
    stableModuleId: JIG,
    asset: { jig: { id: JIG } } as never,
    raw: { content: { ...defaults, items: [lineItem("A"), lineItem("BB")], ...content, play_settings: { ...defaultTracingPlaySettings(), ...settings } } },
    source,
    themeId: "Chalkboard",
    playPhase: createMutable<ModulePlayPhase>(phase),
  });
}

/** Collects what is posted to the JIG player. */
export function captureMessages(): unknown[] {
  const messages: unknown[] = [];
  vi.spyOn(window, "postMessage").mockImplementation((message: { data?: unknown }) => void messages.push(message.data));
  return messages;
}
