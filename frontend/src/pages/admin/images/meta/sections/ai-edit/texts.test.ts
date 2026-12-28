import { expect, it } from "vitest";
import { makeRun, makeSession, makeVariation, uuid } from "../../../testing";
import { busyLabel, costNote, detailsOf, formatUsd, statusLine, thinkingLabel } from "./texts";

it.each([
  [0, "$0.00"],
  [130_000, "$0.13"],
  [35_000, "$0.035"],
  [62_500, "$0.062"],
  [187_500, "$0.188"],
  [1_234_567, "$1.235"],
  [2_000_000, "$2.00"],
])("%i micro-dollars are %s", (micro, text) => {
  expect(formatUsd(micro)).toBe(text);
});

it("the words beside the dots have no ellipsis, and asking is thinking", () => {
  expect([null, "", " Generating… ", "Reading...", "Asking the assistant…"].map(thinkingLabel)).toEqual(["Thinking", "Thinking", "Generating", "Reading", "Thinking"]);
  expect([null, "Generating…"].map(busyLabel)).toEqual(["Working out the change", "Generating"]);
});

it("names the current version, the count, the cost and the calls of a turn", () => {
  expect(statusLine(makeSession({ variations: [makeVariation(0), makeVariation(1)], current_variation_id: uuid(401) }))).toBe("Showing Version 1 · 1 version");
  expect(statusLine(makeSession())).toBe("Showing Source · 0 versions");
  expect([0, 35_000].map((cost_micro_usd) => costNote(makeRun(1, { cost_micro_usd })))).toEqual(["Nothing was charged.", "This turn cost $0.035."]);
  const call = { operation: "edit", cost_micro_usd: 1 };
  expect(detailsOf(makeRun(1, { service_calls: [{ ...call, service: "gemini", summary: "Edited", prompt: "greener" }, { ...call, service: "other", summary: "Cut", prompt: "bg" }, { ...call, service: "other", summary: "Saved" }] }))).toBe(
    "Edited\nInstruction: greener\n\nCut\nPrompt: bg\n\nSaved",
  );
});
