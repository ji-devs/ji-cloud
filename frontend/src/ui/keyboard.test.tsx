import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { holdFocus, pressWithKey } from "./keyboard";
import { mount, stubBrowser, unmountAll } from "./overlay/testing";

beforeEach(stubBrowser);
afterEach(unmountAll);

const key = (target: Element, init: KeyboardEventInit): boolean => target.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));

it("Enter and Space press an element, but not through what is in it", () => {
  const onClick = vi.fn();
  const { container } = mount(() => <span id="line" tabindex={0} onKeyDown={pressWithKey} onClick={onClick}><b /></span>);
  const line = container.querySelector("#line");
  const inner = container.querySelector("b");
  if (line === null || inner === null) throw new Error("not drawn");
  for (const name of ["Enter", " ", "a"]) key(line, { key: name });
  key(inner, { key: "Enter" });
  expect(onClick).toHaveBeenCalledTimes(2);
});

it("keeps the focus in the window, and gives it back", async () => {
  const before = document.createElement("button");
  document.body.append(before);
  before.focus();
  function Box() {
    let box: HTMLDivElement | undefined;
    holdFocus(() => box);
    return <div id="box" tabindex={-1} ref={box}><button id="one" /><button id="two" /></div>;
  }
  const { dispose } = mount(() => <Box />);
  const focused = (): string | undefined => document.activeElement?.id;
  await Promise.resolve();
  expect(focused()).toBe("box");
  key(window.document.body, { key: "Tab", shiftKey: true });
  expect(focused()).toBe("two");
  key(window.document.body, { key: "Tab" });
  expect(focused()).toBe("one");
  before.focus();
  key(window.document.body, { key: "Tab" });
  expect(focused()).toBe("one");
  dispose();
  await Promise.resolve();
  expect(document.activeElement).toBe(before);
  before.remove();
});
