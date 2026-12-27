// Saved Alef-Bet Wheel rows through the editor's load and save.
import { afterEach, beforeAll, beforeEach, vi } from "vitest";
import { corpusTests, JIG_ID } from "../../../shell/edit/testing";
import * as debug from "./debug";
import { alefBetWheelEditStrategy } from "./state";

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

corpusTests(alefBetWheelEditStrategy);
