// Old Resource Cover rows through the editor's load and save (case C-corpus-editor-gate).
import { afterEach, beforeAll, beforeEach, expect, vi } from "vitest";
import { corpusTests, JIG_ID } from "../../../shell/edit/testing";
import { resourceCoverEditStrategy } from "./state";
import * as debug from "./debug";

vi.mock("../../../../lib/audio/mixer");
vi.mock("../../../../lib/screenshot");

// A stored cover without content is a crash (PB-C5-resource-cover-without-content).
const CRASHES = ["resource-cover-empty-object", "resource-cover-content-null"];
const CRASH = "panicked: `unwrap_ji` failed";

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

corpusTests(resourceCoverEditStrategy, { crashesOn: CRASHES });
