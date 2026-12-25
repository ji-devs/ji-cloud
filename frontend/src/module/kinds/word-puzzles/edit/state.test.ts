import { expect, it, vi } from "vitest";
import { rawDataMessage } from "../../../shell/edit/entry/base/raw-data-message";
import { wordPuzzlesEditStrategy } from "./state";

vi.mock("../../../../lib/audio/mixer");
vi.mock("../../../../lib/screenshot");

// serde leaves the field out (word_puzzles.rs:180, skip_serializing_if); every other None is there as undefined.
it("the message to the preview has no assess_review where the content has none", () => {
  const rawData = { content: { word_search: null, assess_review: null } };
  expect(rawDataMessage(rawData, wordPuzzlesEditStrategy.rawFields)).toStrictEqual({ data: { content: { word_search: undefined } } });
});
