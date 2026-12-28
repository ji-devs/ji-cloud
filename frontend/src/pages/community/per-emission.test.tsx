import { flush } from "solid-js";
import { afterEach, expect, it } from "vitest";
import { createMutable } from "../../lib/mutable";
import { get, mount, unmountAll } from "../../ui/overlay/testing";
import { PerEmission } from "./per-emission";

afterEach(unmountAll);

it("is made again when an equal value is set, and is gone with null", () => {
  const popup = createMutable<string | null>("Bio");
  mount(() => <PerEmission of={popup}>{(name) => <b>{name}</b>}</PerEmission>);
  const first = get("b", HTMLElement);
  popup.set("Bio");
  flush();
  expect([get("b", HTMLElement).textContent, get("b", HTMLElement) === first]).toEqual(["Bio", false]);
  popup.set(null);
  flush();
  expect(document.querySelector("b")).toBeNull();
});
