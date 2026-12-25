import { expect, it } from "vitest";
import { decodeRaw } from "./raw-data";

it("reads the two ids, and nothing else of the data", () => {
  expect(decodeRaw({ game_id: "g", slide_id: "s/1", other: 1 })).toEqual({ ok: true, value: { game_id: "g", slide_id: "s/1" } });
});

it.each([[null], [{ game_id: "g" }], [{ slide_id: "s" }], [{ game_id: 1, slide_id: "s" }], [{ content: null }]])("refuses %o", (value) => {
  expect(decodeRaw(value).ok).toBe(false);
});
