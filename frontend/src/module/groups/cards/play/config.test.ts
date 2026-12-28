import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { INIT_WORDS } from "./config";

it("has the words of editor.json, which the editor still reads", () => {
  const { init } = JSON.parse(readFileSync("config/module/_groups/cards/editor.json", "utf8"));
  expect(INIT_WORDS).toEqual({ singleListWords: init.single_list_words, dualListWords: init.dual_list_words });
});

it("crashes before init, and has the words after", async () => {
  vi.resetModules();
  const config = await import("./config");
  expect(() => config.getDebugPairs("Lettering")).toThrow();
  config.init();
  expect(config.getDebugPairs("Duplicate")).toHaveLength(5);
  expect(config.getDebugPairs("WordsAndImages")[1]).toEqual(["Sun", ""]);
  expect(config.getDebugPairs("Images")).toEqual([["", ""]]);
  expect(config.getDebugPairs("Lettering")).toHaveLength(3);
  document.body.innerHTML = "";
});
