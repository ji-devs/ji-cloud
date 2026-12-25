// Old Tracing rows through the editor's load and save (case C-corpus-editor-gate).
import { afterEach, beforeAll, beforeEach, vi } from "vitest";
import { corpusTests, JIG_ID } from "../../../shell/edit/testing";
import * as debug from "./debug";
import { tracingEditStrategy } from "./state";

vi.mock(import("../../../../lib/auth"), async (original) => ({ ...(await original()), getUser: () => null }));
// The tests' server knows no alphabets.
vi.mock(import("./base/alphabets"), async (original) => ({ ...(await original()), loadAlphabets: () => Promise.resolve() }));
vi.mock("../../../../lib/audio/mixer");
vi.mock("../../../../lib/screenshot");

// createState does it once per page.
beforeAll(() => debug.init(JIG_ID));
beforeEach(() => {
  vi.spyOn(window, "postMessage").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// A new activity gets its content when it is opened, and that is saved.
corpusTests(tracingEditStrategy, { seedsContent: true });
