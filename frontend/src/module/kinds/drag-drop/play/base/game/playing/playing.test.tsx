import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { index as at } from "../../../../../../../lib/crash";
import { audioMixer } from "../../../../../../../lib/audio";
import { getResizeInfo } from "../../../../../../../lib/stage";
import { mount, unmountAll } from "../../../../../../../ui/overlay/testing";
import { getHitIndex } from "../../../../../../systems/collision/stickers-traces/pixels";
import { measure, pointer, stickers } from "../../../../testing";
import type { Base } from "../../state";
import { game, item, target } from "../../testing";
import { createGame } from "../state";
import { Playing } from "./playing";

vi.mock(import("../../../../../../../lib/audio"), { spy: true });
vi.mock(import("../../../../../../../lib/stage"), { spy: true });
vi.mock("../../../../../../systems/stickers/stickers-raw", () => import("../../../../testing"));
vi.mock("../../../../../../systems/collision/stickers-traces/pixels", () => ({ getHitIndex: vi.fn() }));

beforeEach(() => {
  document.elementFromPoint = () => null;
  vi.mocked(getResizeInfo).mockReturnValue({ ...getResizeInfo(), width: 1000, height: 1000 });
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  vi.mocked(audioMixer.playOneshot).mockImplementation(() => undefined);
  vi.mocked(getHitIndex).mockReset();
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

function open(): Base {
  const base = game({
    items: [item("a", "Interactive"), item("b", "Static"), item("c", "Interactive")],
    item_targets: [target(0, 0), target(2, 0)],
  });
  mount(() => <Playing game={createGame(base)} />);
  return base;
}
const sticker = (index: number): HTMLElement => at(stickers(), index);
const shown = (): string[] => stickers().map(({ style }) => style.display);
const settle = async (): Promise<void> => {
  await Promise.resolve();
  pointer("pointermove", 0, 0);
};

it("shows the items that can be dragged only when all of them are measured", () => {
  open();
  expect(shown()).toEqual(["none", "", "none"]);
  measure(sticker(0));
  expect(shown()).toEqual(["none", "", "none"]);
  measure(sticker(2));
  expect(shown()).toEqual(["block", "", "block"]);
});

it("draws only the thumbnail of a YouTube embed", () => {
  open();
  expect(stickers().map(({ dataset }) => dataset["embedtags"])).toEqual(["thumbnail", "thumbnail", "thumbnail"]);
});

it("moves an item with the primary pointer only, which lies over the others meanwhile", async () => {
  const base = open();
  measure(sticker(0));
  measure(sticker(2));
  pointer("pointerdown", 0, 0, sticker(0), false);
  pointer("pointermove", 100, 0);
  expect(sticker(0).dataset["at"]).toBe("0 0");
  pointer("pointerdown", 0, 0, sticker(0));
  pointer("pointermove", 50, 0, window, false);
  pointer("pointermove", 100, 0);
  expect(sticker(0).dataset["at"]).toBe("0.1 0");
  expect(stickers().map(({ textContent }) => textContent)).toEqual(["a", "b", "c"]);
  expect(stickers().map(({ dataset }) => dataset["raised"])).toEqual(["true", undefined, "false"]);
  pointer("pointerup", 100, 0, window, false);
  await settle();
  expect(base.playReport.items.get(0)?.failed_tries).toBe(0);
  pointer("pointercancel", 100, 0);
  await settle();
  expect(base.playReport.items.get(0)?.failed_tries).toBe(1);
  expect([sticker(0).dataset["at"], sticker(0).dataset["raised"]]).toEqual(["0 0", "false"]);
});

it("judges an item where the pointer is lifted, also beyond its last move", async () => {
  open();
  measure(sticker(0));
  measure(sticker(2));
  vi.mocked(getHitIndex).mockReturnValue(0);
  pointer("pointerdown", 0, 0, sticker(0));
  pointer("pointerup", 200, 0);
  expect(sticker(0).dataset["at"]).toBe("0.2 0");
  await settle();
  expect(sticker(0).style.cursor).toBe("initial");
});

it("no longer looks like a button when it is placed", async () => {
  open();
  measure(sticker(0));
  measure(sticker(2));
  expect([sticker(0).style.cursor, sticker(1).style.cursor]).toEqual(["pointer", ""]);
  vi.mocked(getHitIndex).mockReturnValue(0);
  pointer("pointerdown", 0, 0, sticker(0));
  pointer("pointermove", 100, 0);
  pointer("pointerup", 100, 0);
  await settle();
  expect(sticker(0).style.cursor).toBe("initial");
});
