import { describe, expect, it } from "vitest";
import { defaultShoreshWheelPlaySettings } from "../../../../lib/module-body/shoresh-wheel";
import { createRandom } from "../../../../lib/random";
import { conjugate } from "../verbs/conjugate";
import { playableRoots, unusedRoots, type GameContent } from "./choices";
import { drawQuestions, tensesToTurn } from "./questions";

const content = (choice: Partial<GameContent> = {}): GameContent => ({ mode: "MakeTheVerb", roots: [], binyanim: [], tenses: [], play_settings: defaultShoreshWheelPlaySettings(), ...choice });
const random = () => {
  let seed = 7;
  return createRandom(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
};
const draw = (choice: Partial<GameContent>, count = 20) => drawQuestions(content(choice), count, random());

describe("drawQuestions", () => {
  it("asks easy verbs without a choice: each root once, in its first binyan", () => {
    const drawn = draw({}, 18);
    expect(new Set(drawn.map(({ root }) => root)).size).toBe(18);
    expect(new Set(drawn.map(({ tense }) => tense))).toEqual(new Set(["Past", "Present", "Future"]));
    expect(drawn.find(({ root }) => root.letters === "דבר")?.binyan).toBe("Piel");
    expect(drawn.find(({ root }) => root.letters === "כתב")?.binyan).toBe("Paal");
  });

  it("asks only what the teacher chose, and only verbs that exist", () => {
    const drawn = draw({ roots: ["כתב", "למד", "דבר"], binyanim: ["Paal", "Pual"], tenses: ["Command", "Past"] });
    expect(new Set(drawn.map(({ root }) => root.letters))).toEqual(new Set(["כתב", "למד"]));
    expect(new Set(drawn.map(({ tense }) => tense))).toEqual(new Set(["Command", "Past"]));
    for (const { root, binyan, person, tense } of drawn) expect(conjugate(root, binyan, person, tense).words).not.toHaveLength(0);
  });

  it("does not ask a verb twice while there are others", () => {
    const drawn = draw({ roots: ["כתב"], tenses: ["Past"] }, 10);
    expect(new Set(drawn.map(({ person }) => person)).size).toBe(10);
    expect(draw({ roots: ["כתב"], tenses: ["Infinitive"] }, 3)).toHaveLength(3);
  });

  it("falls back where the choices leave nothing", () => {
    expect(draw({ roots: ["כתב"], binyanim: ["Pual"], tenses: ["Command"] }, 2).every(({ tense }) => tense !== "Command")).toBe(true);
    expect(draw({ roots: ["דבר"], binyanim: ["Paal"] }, 1)[0]?.binyan).toBe("Piel");
    expect(draw({ roots: ["אבג"] }, 1)).toHaveLength(1);
  });
});

it("tells which chosen roots a choice of binyanim leaves out", () => {
  const choice = content({ roots: ["כתב", "דבר"], binyanim: ["Paal"] });
  expect(unusedRoots(choice).map(({ letters }) => letters)).toEqual(["דבר"]);
  expect(playableRoots(choice).map(({ letters }) => letters)).toEqual(["כתב"]);
});

it("keeps the other tenses on the star when the only one is the same for everybody", () => {
  expect([tensesToTurn(content({ tenses: ["Infinitive"] })), tensesToTurn(content({ tenses: ["Past"] }))]).toEqual([[], ["Past"]]);
});
