import { expect, it } from "vitest";
import type { DigSiteStarter } from "../../../../contract/index";
import { isDigSiteArtifactComplete } from "../../../../lib/module-body/dig-site";
import { MODELS, modelNamed } from "./models";
import { hasTeachersWork, isUntouched, newArtifact, originalOf, setOf } from "./starter-sets";

const READY: readonly DigSiteStarter[] = ["SecondTemple", "FirstTemple", "AncientEgypt"];

it("has ten finished artifacts in each ready-made set, each with an id and a model of its own", () => {
  const all = READY.flatMap((starter) => setOf(starter).artifacts);
  expect(READY.map((starter) => setOf(starter).artifacts.length)).toEqual([10, 10, 10]);
  expect(all.every(isDigSiteArtifactComplete)).toBe(true);
  expect(new Set(all.map(({ id }) => id)).size).toBe(30);
  expect(new Set(all.map(({ model }) => model))).toEqual(new Set(MODELS.map(({ name }) => name)));
  expect(READY.every((starter) => setOf(starter).period.name !== "")).toBe(true);
});

it("knows what a teacher did to a set", () => {
  const { period, artifacts } = setOf("SecondTemple");
  const [first] = artifacts;
  if (first === undefined) throw new Error("no artifacts");
  const recorded = { ...first, audio: { id: "a", lib: "User" as const } };
  expect([isUntouched(first), isUntouched(recorded), originalOf(first.id)]).toEqual([true, false, first]);
  expect(hasTeachersWork("SecondTemple", { period, artifacts })).toBe(false);
  expect(hasTeachersWork("SecondTemple", { period, artifacts: [recorded, ...artifacts.slice(1)] })).toBe(true);
  expect(hasTeachersWork("SecondTemple", { period, artifacts: artifacts.slice(1) })).toBe(true);
  expect(hasTeachersWork("SecondTemple", { period: { ...period, name: "Bayit Sheni" }, artifacts })).toBe(true);
});

it("starts a teacher's own period with empty artifacts that look different", () => {
  const own = setOf("Own");
  expect(new Set(own.artifacts.map(({ model }) => model)).size).toBe(4);
  expect(hasTeachersWork("Own", own)).toBe(false);
  expect(hasTeachersWork("Own", { ...own, artifacts: [...own.artifacts, newArtifact(own.artifacts)] })).toBe(false);
  expect(hasTeachersWork("Own", { ...own, artifacts: own.artifacts.map((artifact) => ({ ...artifact, name: "Sword" })) })).toBe(true);
});

it("shows the first model for one that this version does not know", () => {
  expect([modelNamed("coin"), modelNamed("spaceship"), modelNamed(null)]).toEqual(["coin", "jar", "jar"]);
});
