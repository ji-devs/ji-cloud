import { render, type JSX } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { AssessReviewBankPanel } from "./assess-review-bank-panel";
import { SidebarEmpty } from "./sidebar-empty";
import { ThemeBackgroundColor } from "./theme-background-color";

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});
function mount(ui: () => JSX.Element): string {
  dispose = render(ui, document.body);
  flush();
  return document.body.textContent ?? "";
}

it("the empty sidebar shows its label only without children, and moves the picture", () => {
  expect(mount(() => <SidebarEmpty label="Nothing" imagePath="a.svg" imageOffset={-12} />)).toBe("Nothing");
  expect(document.querySelector<HTMLElement>('[data-component="SidebarEmpty"]')?.style.getPropertyValue("--image-offset")).toBe("-12px");
  dispose?.();
  expect(mount(() => <SidebarEmpty label="Nothing">{null}</SidebarEmpty>)).toBe("Nothing");
  dispose?.();
  expect(mount(() => <SidebarEmpty label="Nothing">Else</SidebarEmpty>)).toBe("Else");
});

it("the colour box closes on a press outside", () => {
  const onClose = vi.fn();
  mount(() => <><ThemeBackgroundColor onClose={onClose} main={<i data-slot="main" />} /><b /></>);
  const press = (selector: string) => document.querySelector(selector)?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, composed: true }));
  press("i");
  expect(onClose).not.toHaveBeenCalled();
  press("b");
  expect(onClose).toHaveBeenCalledTimes(1);
});

it("the question bank panel counts the questions it does not show", () => {
  const onEditBank = vi.fn();
  const text = mount(() => <AssessReviewBankPanel perPlay={2} questionCount={5} preview={["a", "a"]} scored={false} text={(perPlay, count) => `${perPlay} of the ${count} words`} onEditBank={onEditBank} />);
  expect(text).toContain("2 of the 5 words");
  expect(text).toContain("…and 3 more");
  expect(text).toContain("This activity isn't scored.");
  document.querySelector("button")?.click();
  expect(onEditBank).toHaveBeenCalledTimes(1);
});
