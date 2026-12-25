// A Listen & Learn activity for the tests of the player.
//
// Owns: test helpers only. Consumers: the tests of module/kinds/tapping-board. Cases: none of its own.
import { flush } from "solid-js";
import type { TappingBoardContent, TappingBoardMode, Trace } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { setTranslation2d } from "../../../../../lib/math/transform";
import { identityTransform } from "../../../../../lib/module-body/body";
import { createMutable } from "../../../../../lib/mutable";
import type { ModulePlayPhase } from "../../../../shell/play/entry/state";
import { tappingBoardBody } from "../../body";
import { createBase, type Base } from "./state";

export const JIG = "00000000-0000-4000-8000-0000000000a0";
export const AUDIO = { id: "00000000-0000-4000-8000-0000000000a1", lib: "User" } as const;

/** The content of a module with a mode. */
export function defaultContent(mode: TappingBoardMode): TappingBoardContent {
  return unwrapJi(tappingBoardBody.newWithModeAndTheme(mode, "Chalkboard").content);
}

/** A silent area. */
export function ellipse(content: Partial<Trace> = {}): Trace {
  return { shape: { Ellipse: [0.1, 0.1] }, transform: setTranslation2d(identityTransform(), 0.2, 0.2), kind: "Regular", audio: null, text: null, ...content };
}

export function activity(content: Partial<TappingBoardContent> = {}): Base {
  return createBase({
    assetId: { jigId: JIG },
    moduleId: JIG,
    stableModuleId: JIG,
    asset: { jig: { id: JIG } } as never,
    raw: { content: { ...defaultContent("Words"), ...content } },
    source: "Load",
    themeId: "Chalkboard",
    playPhase: createMutable<ModulePlayPhase>("Playing"),
  });
}

export const shapes = (): SVGElement[] => [...document.querySelectorAll<SVGElement>('[data-testid="traces.shape"]')];

export function tap(index: number): void {
  const shape = shapes()[index];
  if (shape === undefined) throw new Error(`no area ${index}`);
  shape.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  flush();
}

/** The labels on the page. */
export const bubbles = (): string[] => [...document.querySelectorAll('[data-testid="traces.bubble"]')].map((bubble) => bubble.textContent.trim());
