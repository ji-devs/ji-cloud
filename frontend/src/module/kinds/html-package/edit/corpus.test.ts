// Saved Custom Activities through the editor's load and save (case C-corpus-editor-gate).
import { beforeAll, beforeEach, vi } from "vitest";
import { corpusTests, JIG_ID } from "../../../shell/edit/testing";
import * as debug from "./debug";
import { htmlPackageEditStrategy } from "./state";

vi.mock("../../../../lib/audio/mixer");
vi.mock("../../../../lib/screenshot");

beforeAll(() => debug.init(JIG_ID));
beforeEach(() => {
  vi.spyOn(window, "postMessage").mockImplementation(() => undefined);
});

corpusTests(htmlPackageEditStrategy);
