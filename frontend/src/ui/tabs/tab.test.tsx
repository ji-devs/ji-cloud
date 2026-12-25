import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { expect, it } from "vitest";
import { createMenuTab } from "./state";
import { Tab } from "./tab";

it("is named by its label, and handles its click in the capture phase, before anything inside or around it that bubbles", () => {
  const log: string[] = [];
  const container = document.createElement("div");
  document.body.appendChild(container);
  const state = createMenuTab({ kind: "text", sizeable: false, enabled: true, active: () => true, onClick: () => log.push("tab") });
  const dispose = render(() => <div onClick={() => log.push("around")}><Tab state={state} host={{ "data-slot": "tabs" }} /></div>, container);
  flush();
  const tab = container.querySelector('[data-slot="tabs"]');
  const title = tab?.querySelector('[data-component="MenuTabTitle"]');
  title?.addEventListener("click", () => log.push("inside"));
  title?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  expect(log).toEqual(["tab", "inside", "around"]);
  expect([title?.getAttribute("title"), title?.getAttribute("aria-label")]).toEqual(["Text", "Text"]);
  dispose();
});
