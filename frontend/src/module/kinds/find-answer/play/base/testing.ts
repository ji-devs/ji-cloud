// A Find the Answer activity for the tests of the player.
//
// Owns: test helpers only. Consumers: the tests of module/kinds/find-answer. Cases: none of its own.
import { flush } from "solid-js";
import type { FindAnswerContent, FindAnswerMode, FindAnswerQuestion, Trace } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { setTranslation2d } from "../../../../../lib/math/transform";
import { identityTransform } from "../../../../../lib/module-body/body";
import { createMutable } from "../../../../../lib/mutable";
import type { ModulePlayPhase } from "../../../../shell/play/entry/state";
import { findAnswerBody } from "../../body";
import { createBase, type Base } from "./state";

export const JIG = "00000000-0000-4000-8000-0000000000a0";
export const AUDIO = { id: "00000000-0000-4000-8000-0000000000a1", lib: "User" } as const;
export const OTHER_AUDIO = { id: "00000000-0000-4000-8000-0000000000a2", lib: "User" } as const;

/** The content of a module with a mode: one text sticker, which shows the question, and no question. */
export function defaultContent(mode: FindAnswerMode): FindAnswerContent {
  return unwrapJi(findAnswerBody.newWithModeAndTheme(mode, "Chalkboard").content);
}

/** A silent answer. */
export function ellipse(content: Partial<Trace> = {}): Trace {
  return { shape: { Ellipse: [0.1, 0.1] }, transform: setTranslation2d(identityTransform(), 0.2, 0.2), kind: "Correct", audio: null, text: null, ...content };
}

export function question(content: Partial<FindAnswerQuestion> = {}): FindAnswerQuestion {
  return { title: "", question_text: "", question_audio: null, incorrect_audio: null, correct_audio: null, traces: [ellipse()], ...content };
}

export function activity(content: Partial<FindAnswerContent> = {}, playPhase: ModulePlayPhase = "Playing"): Base {
  return createBase({
    assetId: { jigId: JIG },
    moduleId: JIG,
    stableModuleId: JIG,
    asset: { jig: { id: JIG } } as never,
    raw: { content: { ...defaultContent("Family"), ...content } },
    source: "Load",
    themeId: "Chalkboard",
    playPhase: createMutable<ModulePlayPhase>(playPhase),
  });
}

export const shapes = (): SVGElement[] => [...document.querySelectorAll<SVGElement>('[data-testid="traces.shape"]')];

export function clickOn(target: Element | undefined): void {
  if (target === undefined) throw new Error("nothing to click on");
  target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  flush();
}

/** The labels on the page. */
export const bubbles = (): string[] => [...document.querySelectorAll('[data-testid="traces.bubble"]')].map((bubble) => bubble.textContent.trim());
