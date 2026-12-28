import { render } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { afterEach, expect, it } from "vitest";
import { ListVertical } from "./list-vertical";

afterEach(() => { document.body.innerHTML = ""; });

it("shows a heading only for a label, and marks an error", () => {
  const [label, setLabel] = createSignal<string | undefined>(undefined);
  const [error, setError] = createSignal(false);
  render(() => <ListVertical label={label()} error={error()}><b>item</b></ListVertical>, document.body);
  flush();
  expect(document.querySelector("p")).toBeNull();
  expect(document.querySelector("ul")?.textContent).toBe("item");
  const plain = document.querySelector("main")?.className;
  setLabel("Ages");
  setError(true);
  flush();
  expect(document.querySelector("p")?.textContent).toBe("Ages");
  expect(document.querySelector("main")?.className).not.toBe(plain);
});
