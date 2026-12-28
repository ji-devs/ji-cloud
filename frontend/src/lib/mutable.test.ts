import { createEffect, createRoot, flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { createMutable } from "./mutable";

describe("createMutable", () => {
  it("get sees a set at once, signal after the flush", () => {
    const value = createMutable(1);
    value.set(2);
    expect(value.get()).toBe(2);
    flush();
    expect(value.signal()).toBe(2);
    expect(value.update((current) => current + 1)).toBe(3);
    expect(value.replace(9)).toBe(3);
    expect(value.get()).toBe(9);
  });

  it("set notifies for an equal value too, setNeq does not", () => {
    const value = createMutable("a");
    const seen: string[] = [];
    const dispose = createRoot((end) => {
      createEffect(
        () => value.signal(),
        (now) => void seen.push(now),
      );
      return end;
    });
    flush();
    value.set("a");
    flush();
    value.setNeq("a");
    flush();
    value.setNeq("b");
    flush();
    expect(seen).toEqual(["a", "a", "b"]);
    dispose();
  });

  it("holds a function as a value", () => {
    const f = (): number => 1;
    const value = createMutable<() => number>(() => 0);
    value.set(f);
    flush();
    expect(value.signal()).toBe(f);
  });
});
