// The sidebar of a Find the Answer module, open on a step, for the tests of the sidebar.
//
// Owns: test helpers only. Consumers: the tests of module/kinds/find-answer/edit/base/sidebar. Cases: none of its own.
import { flush } from "solid-js";
import type { FindAnswerContent, FindAnswerStep } from "../../../../../../contract/index";
import { click, get, mount } from "../../../../../../ui/overlay/testing";
import { OverlayContainer } from "../../../../../../ui/overlay-container/overlay-container";
import { createSidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { Main } from "../main/main";
import { createTestBase } from "../testing";
import { FindAnswerSidebar } from "./sidebar";

/** The sticker that shows the question, in a module that is new. */
export const FIELD = 1;

/** The stage is there too: the sidebar writes the question in its sticker. */
export function openSidebar(first: FindAnswerStep, content: Partial<FindAnswerContent> = {}) {
  const test = createTestBase(content, first);
  const sidebar = createSidebarState(test.base);
  mount(() => (
    <>
      <Main base={test.base} />
      <FindAnswerSidebar state={sidebar} />
      <OverlayContainer />
    </>
  ));
  flush();
  const goTo = (step: FindAnswerStep): void => {
    test.step.set(step);
    flush();
  };
  const next = (): boolean => {
    const handled = test.base.continueNext();
    flush();
    return handled;
  };
  return { ...test, sidebar, goTo, next };
}

export const byId = (id: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`[data-testid="findAnswer.${id}"]`)];
export function clickId(id: string, index = 0): void {
  const element = byId(id)[index];
  if (element === undefined) throw new Error(`no ${id} ${index}`);
  click(element);
}
export function clickTab(title: string): void {
  click(get(`[data-testid="moduleEditor.tabTitle"][title="${title}"]`, HTMLElement));
}
export const tabs = (): (string | null)[] => [...document.querySelectorAll('[data-testid="moduleEditor.tabTitle"]')].map((title) => title.getAttribute("title"));

export function type(element: HTMLInputElement | HTMLTextAreaElement, value: string, event: "input" | "change"): void {
  element.value = value;
  element.dispatchEvent(new Event(event, { bubbles: true }));
  flush();
}

/** Lets the text of a question that opens be written. */
export async function settleText(): Promise<void> {
  await Promise.resolve();
  flush();
}
