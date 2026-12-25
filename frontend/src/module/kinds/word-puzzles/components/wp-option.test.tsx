import { createSignal, flush, For } from "solid-js";
import { afterEach, expect, it } from "vitest";
import { get, mount, unmountAll } from "../../../../ui/overlay/testing";
import { WpOption } from "./wp-option";

afterEach(unmountAll);

function show(first: string) {
  const [value, setValue] = createSignal(first);
  mount(() => (
    <select>
      <For each={["auto", "8", "12"]}>{(one) => <WpOption value={one} selected={one === value()}>{one}</WpOption>}</For>
    </select>
  ));
  flush();
  const select = get("select", HTMLSelectElement);
  const set = (next: string): void => {
    setValue(next);
    flush();
  };
  return { select, set };
}

it("the select shows the selected option and follows it", () => {
  const { select, set } = show("8");
  expect(select.value).toBe("8");
  set("12");
  expect(select.value).toBe("12");
  set("auto");
  expect(select.value).toBe("auto");
});

it("a choice that was not taken stays on screen", () => {
  const { select, set } = show("auto");
  select.value = "12";
  set("auto");
  expect(select.value).toBe("12");
});
