import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import type { CoverModuleData, CoverNext, ModuleAssist } from "../../../../../../../../contract/index";
import { defaultModuleAssist } from "../../../../../../../../lib/module-body/body";
import { defaultDesignBaseContent } from "../../../../../../../../lib/module-body/design";
import { createMutable } from "../../../../../../../../lib/mutable";
import { createHistoryState } from "../../../../../../../shell/edit/history/state";
import { createContinueNext } from "../../continue-next";
import { createSidebarState } from "../state";
import { setNext } from "./play-settings/actions";
import { createStep3 } from "./state-cover-poster";
import { Step3CoverPoster } from "./step-3-cover-poster";

vi.mock("../../../../../../../../lib/audio/mixer");

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

function setup() {
  const raw: CoverModuleData = { content: { editor_state: { step: "Three", steps_completed: [] }, base: defaultDesignBaseContent(), audio: null, play_settings: { next: "Auto" } } };
  const saves: CoverModuleData[] = [];
  const base = {
    history: createHistoryState(raw, (value) => saves.push(structuredClone(value)), () => undefined),
    instructions: createMutable<ModuleAssist>(defaultModuleAssist()),
    continueNextFn: createContinueNext(),
    playSettings: { next: createMutable<CoverNext>("Auto") },
  };
  const sidebar = createSidebarState(base);
  return { base, sidebar, state: createStep3(sidebar), saves };
}

it("goes from the play settings to the instructions with Continue, and then lets the shell go on", () => {
  const { base, sidebar, state } = setup();
  dispose = render(() => <Step3CoverPoster state={state} PlaySettings={() => <p>kind settings</p>} />, document.body);
  flush();
  expect(sidebar.tabKind.get()).toBe("play-settings");
  expect(document.body.textContent).toContain("kind settings");
  expect(base.continueNextFn.run()).toBe(true);
  flush();
  expect(sidebar.tabKind.get()).toBe("instructions");
  expect(document.querySelector("textarea")).not.toBeNull();
  // Or the Hebrew controls above the text would be cut off.
  expect(document.querySelector<HTMLElement>('[data-component="ModuleSidebarBody"]')?.style.overflow).toBe("inherit");
  expect(base.continueNextFn.run()).toBe(false);
});

it("saves typed instructions without an undo step, and an undo step where the editor asks for one", () => {
  const { base, state, saves } = setup();
  base.continueNextFn.set(undefined);
  dispose = render(() => <Step3CoverPoster state={state} PlaySettings={() => null} />, document.body);
  base.continueNextFn.run();
  flush();
  const tab = state.tab.get();
  if (tab.kind !== "instructions") throw new Error("no editor");
  tab.editor.callbacks.save({ text: "typed", audio: null }, false);
  flush();
  expect(saves.at(-1)?.content?.base.instructions.text).toBe("typed");
  expect(base.history.undoable()).toBe(false);
  tab.editor.callbacks.save({ text: "done", audio: null }, true);
  flush();
  expect(saves).toHaveLength(2);
  expect(base.history.undoable()).toBe(true);
  expect(base.history.getCurrent().content?.base.instructions.text).toBe("done");
});

it("pushes every choice of what comes next, also the same one again", () => {
  const { base, saves } = setup();
  setNext({ base }, "ClickNext");
  setNext({ base }, "ClickNext");
  expect(base.playSettings.next.get()).toBe("ClickNext");
  expect(saves.map((raw) => raw.content?.play_settings.next)).toEqual(["ClickNext", "ClickNext"]);
});
