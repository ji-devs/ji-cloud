// A drop in a server build, which has no red canvas; actions.test.ts runs as a local build.
import { expect, it, vi } from "vitest";
import { audioMixer } from "../../../../../../../lib/audio";
import { debugRenderHitTrace, getHitIndex } from "../../../../../../systems/collision/stickers-traces/pixels";
import { game, item, target } from "../../testing";
import { createGame } from "../state";
import { evaluate } from "./actions";
import { createPlayState, interactiveItems } from "./state";

vi.mock("../../../../../../../lib/audio");
vi.mock(import("../../../../../../../lib/env"), async (original) => ({ ...(await original()), PANIC_MODE: "trap" as const }));
vi.mock("../../../../../../systems/collision/stickers-traces/pixels", () => ({ getHitIndex: vi.fn(), debugRenderHitTrace: vi.fn() }));

it.each([[1, false], [0, true]])("a drop on area %i leaves nothing on the page", async (trace, completed) => {
  vi.mocked(getHitIndex).mockReturnValue(trace);
  const content = { items: [item("a", "Interactive"), item("b", "Interactive")], item_targets: [target(0, 0), target(1, 1)] };
  const state = createPlayState(createGame(game(content)));
  const [dropped] = interactiveItems(state);
  if (dropped === undefined) throw new Error("no item");
  dropped.size.set([100, 50]);
  evaluate(state, 0, dropped);
  await Promise.resolve();
  expect(getHitIndex).toHaveBeenCalled();
  expect(dropped.completed.get()).toBe(completed);
  expect(audioMixer.playOneshot).toHaveBeenCalledTimes(1);
  expect(debugRenderHitTrace).not.toHaveBeenCalled();
});
