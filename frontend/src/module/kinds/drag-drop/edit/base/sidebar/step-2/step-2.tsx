// The second step's sidebar: texts and images for the scene. It always opens on the texts.
//
// Owns: entry/module/drag-drop/edit/src/base/sidebar/step_2. The state and the tabs are those of Find the Answer and Listen &
// Learn. Consumers: ../../init.ts. Cases: ../sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { createStep2 } from "../../../../../../groups/design/edit/kind/base/sidebar/step-2/state";
import { Step2FindAnswerTappingBoard } from "../../../../../../groups/design/edit/kind/base/sidebar/step-2/step-2-find-answer-tapping-board";
import { setPhases, type Sidebar } from "../state";

export function Step2(props: { readonly sidebar: Sidebar }): JSX.Element {
  const sidebar = untrack(() => props.sidebar);
  setPhases(sidebar, { kind: "Scene" }, undefined);
  return <Step2FindAnswerTappingBoard state={createStep2(sidebar, undefined)} />;
}
