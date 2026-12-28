// Old module rows through the edit shell's real load and save (case C-corpus-editor-gate, contract/corpus). Here every
// kind runs with its real body functions and a base that keeps nothing; a kind's own base and strategy object are under
// test in its own folder (corpusTests with the kind's strategy).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cardQuizBodyExt } from "../../../lib/module-body/card-quiz";
import { coverBodyExt } from "../../../lib/module-body/cover";
import { embedBodyExt } from "../../../lib/module-body/embed";
import { findAnswerBodyExt } from "../../../lib/module-body/find-answer";
import { flashcardsBodyExt } from "../../../lib/module-body/flashcards";
import { htmlPackageBodyExt } from "../../../lib/module-body/html-package";
import { legacyBodyExt } from "../../../lib/module-body/legacy";
import { matchingBodyExt } from "../../../lib/module-body/matching";
import { posterBodyExt } from "../../../lib/module-body/poster";
import { resourceCoverBodyExt } from "../../../lib/module-body/resource-cover";
import { tappingBoardBodyExt } from "../../../lib/module-body/tapping-board";
import { tracingBodyExt } from "../../../lib/module-body/tracing";
import { videoBodyExt } from "../../../lib/module-body/video";
import { wordPuzzlesBodyExt } from "../../../lib/module-body/word-puzzles";
import { alefBetWheelBodyExt } from "../../../lib/module-body/alef-bet-wheel";
import { shoreshWheelBodyExt } from "../../../lib/module-body/shoresh-wheel";
import { digSiteBodyExt } from "../../../lib/module-body/dig-site";
import { sayItBodyExt } from "../../../lib/module-body/say-it";
import type { BodyExt } from "../../../lib/module-body/body";
import { memoryBodyExt } from "../../../lib/module-body/memory";
import { dragDropBodyExt } from "../../../lib/module-body/drag-drop";
import type { BaseExt } from "./entry/strategy";
import { corpus, corpusTests, throughBody } from "./testing";

vi.mock("../../../lib/audio/mixer");
vi.mock("../../../lib/screenshot");

beforeEach(() => {
  vi.spyOn(window, "postMessage").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const described: string[] = ["Legacy"];
const nothing = { render: () => null };

function describeKind<RawData, Mode, Step>(body: BodyExt<RawData, Mode, Step>): void {
  described.push(body.kind);
  describe(body.kind, () =>
    corpusTests<RawData, Mode, Step, BaseExt<Step>>({
      body,
      initFromRaw: ({ assetId, moduleId }) => ({
        base: { allowedStepChange: () => true, canContinueNext: () => true, continueNext: () => false, getAssetId: () => assetId, getModuleId: () => moduleId },
        main: nothing,
        sidebar: { ...nothing, tabKind: () => undefined },
        header: nothing,
        footer: nothing,
        overlay: nothing,
      }),
    }),
  );
}

describeKind(cardQuizBodyExt);
describeKind(coverBodyExt);
describeKind(dragDropBodyExt);
describeKind(embedBodyExt);
describeKind(findAnswerBodyExt);
describeKind(flashcardsBodyExt);
describeKind(htmlPackageBodyExt);
describeKind(matchingBodyExt);
describeKind(memoryBodyExt);
describeKind(posterBodyExt);
describeKind(resourceCoverBodyExt);
describeKind(tappingBoardBodyExt);
describeKind(tracingBodyExt);
describeKind(videoBodyExt);
describeKind(wordPuzzlesBodyExt);
describeKind(alefBetWheelBodyExt);
describeKind(shoreshWheelBodyExt);
describeKind(digSiteBodyExt);
describeKind(sayItBodyExt);

// Its editor is a page of the debug build only and waits for a click before it loads: no author ever saves one.
describe("Legacy", () => {
  for (const { name, served, request } of corpus().get("Legacy") ?? []) it(`${name}: read and written`, () => expect(throughBody(legacyBodyExt, served)).toBe(request));
});

it("covers every kind of the corpus", () => {
  expect(described.sort()).toEqual([...corpus().keys()].sort());
  for (const [kind, cases] of corpus()) expect(cases.length, kind).toBeGreaterThan(0);
});
