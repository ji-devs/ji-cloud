import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createTestBase, textPair } from "../../../../../groups/cards/edit/testing";
import { createMemoryExtra } from "../state";
import { SidebarSettings } from "./sidebar";

let dispose: (() => void) | undefined;
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

function mount(count: number, assessReview = false) {
  const pairs = Array.from({ length: count }, () => textPair("a", "1"));
  const test = createTestBase({ pairs, assessReview, step: "Three" }, createMemoryExtra);
  const container = document.createElement("div");
  document.body.appendChild(container);
  dispose = render(() => <SidebarSettings base={test.base} />, container);
  flush();
  return { ...test, container };
}

it("offers all pairs or a number, and the time limit", () => {
  const { container } = mount(3);
  expect(container.textContent).toContain("Should student view all pairs?");
  expect(container.textContent).not.toContain("show max");
});

it("says show max with more pairs than a play can show", () => {
  expect(mount(15).container.textContent).toContain("show max");
});

it("has no all-pairs button for an Assess & Review activity", () => {
  expect(mount(15, true).container.textContent).not.toContain("show max");
});
