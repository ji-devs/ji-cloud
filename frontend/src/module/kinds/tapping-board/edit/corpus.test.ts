// Old Listen & Learn rows through the editor's load and save (case C-corpus-editor-gate).
import { afterEach, beforeAll, beforeEach, expect, vi } from "vitest";
import { corpusTests, JIG_ID } from "../../../shell/edit/testing";
import * as debug from "./debug";
import { tappingBoardEditStrategy } from "./state";

vi.mock("../../../../lib/audio/mixer");
vi.mock("../../../../lib/screenshot");

// A path that mixes absolute and relative commands is a crash (PB-Q-tapping-board-14).
const CRASHES = ["tapping-board-trace-aliases"];
const CRASH = "panicked: cannot calc bounds in shape when relative changes";

// createState does it once per page.
beforeAll(() => debug.init(JIG_ID));
beforeEach(() => {
  vi.spyOn(window, "postMessage").mockImplementation(() => undefined);
  vi.spyOn(console, "error");
});
afterEach(({ task }) => {
  const errors = vi.mocked(console.error).mock.calls.map(([message]) => message as unknown);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  // corpusTests takes any crash of these rows; it must be this one.
  if (CRASHES.some((name) => task.name.startsWith(`${name}:`))) expect(errors).toEqual([CRASH]);
});

corpusTests(tappingBoardEditStrategy, { crashesOn: CRASHES });
