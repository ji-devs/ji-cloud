import { expect, it } from "vitest";
import { takeJigPass } from "../../../../lib/jig-pass";
import { JIG_ID, makeJig, makeModule, moduleId } from "./testing";
import { assistText, emptyModuleUrl, isLegacyJig, isModuleValid, moduleUrl, progressPercent, scorePercentage } from "./view";

const never = (): boolean => false;

it("shows the open module as played", () => {
  expect([0, 1, 2].map((active) => progressPercent(3, active, never))).toEqual([33, 67, 100]);
  expect(progressPercent(3, null, never)).toBe(0);
  expect(progressPercent(3, 9, never)).toBe(100);
  expect(progressPercent(0, 0, never)).toBe(100);
});

it("leaves skipped modules out of the progress; an open one counts as the next", () => {
  const skipped = (index: number): boolean => index === 1;
  expect([0, 1, 2].map((active) => progressPercent(3, active, skipped))).toEqual([50, 100, 100]);
});

it("works out the percentage only with points to earn, and lets it pass 100", () => {
  expect([scorePercentage(1, 3), scorePercentage(4, 2), scorePercentage(4, 0)]).toEqual([33, 200, undefined]);
});

it("takes a module as valid unless it is there and incomplete; Legacy always is", () => {
  const jig = makeJig([], { modules: [makeModule("Memory", 0, false), makeModule("Legacy", 1, false), makeModule("Memory", 2)] });
  expect([0, 1, 2, 3, null].map((active) => isModuleValid(jig, active))).toEqual([false, true, true, true, true]);
  expect(isModuleValid(null, 0)).toBe(true);
  expect([isLegacyJig(jig), isLegacyJig(makeJig(["Legacy", "Cover"])), isLegacyJig(null)]).toEqual([false, true, false]);
});

it("builds the module's URL with the draft, the video session and the deal, in that order", () => {
  const frame = { jigId: JIG_ID, module: makeModule("Memory", 0), draftOrLive: "live" as const, videoSession: "0.5", deal: undefined };
  const live = new URL(moduleUrl(frame));
  expect(live.pathname).toBe(`/module/memory/play/jig/${JIG_ID}/${moduleId(0)}`);
  expect(live.search).toBe("?video_playback_session=0.5");
  const id = moduleId(5);
  const dealt = new URL(moduleUrl({ ...frame, draftOrLive: "draft", deal: { question_ids: [id, id], seed: 9n } }));
  expect(dealt.search).toBe(`?draft_or_live=draft&video_playback_session=0.5&ar_deal=${id}%2C${id}&ar_seed=9`);
});

it("hands the pass of a student's JIG on, after every other parameter", () => {
  const url = new URL(moduleUrl({ jigId: JIG_ID, module: makeModule("Memory", 0), draftOrLive: "draft", videoSession: "0.5", deal: { question_ids: [], seed: 9n } }));
  expect([url.search, url.hash]).toEqual(["?draft_or_live=draft&video_playback_session=0.5&ar_deal=&ar_seed=9", ""]);
  window.history.replaceState(null, "", "/#pass=P1");
  takeJigPass();
  const passed = new URL(moduleUrl({ jigId: JIG_ID, module: makeModule("Memory", 0), draftOrLive: "draft", videoSession: "0.5", deal: { question_ids: [], seed: 9n } }));
  expect([passed.search, passed.hash]).toEqual(["?draft_or_live=draft&video_playback_session=0.5&ar_deal=&ar_seed=9&is_student=true", "#pass=P1"]);
});

it("has a page for an empty player only in a local build", () => {
  expect(emptyModuleUrl("local")).toBe("http://localhost:4105/module/legacy/play/debug");
  expect([emptyModuleUrl("sandbox"), emptyModuleUrl("release")]).toEqual(["", ""]);
});

it("falls back to a text only for instructions", () => {
  const assist = { text: undefined, audio: undefined, alwaysShow: true };
  expect(assistText({ ...assist, type: "Instructions" })).toBe("1, 2, 3 Go!");
  expect(assistText({ ...assist, type: "Feedback" })).toBeUndefined();
  expect(assistText({ ...assist, text: "", type: "Instructions" })).toBe("");
});
