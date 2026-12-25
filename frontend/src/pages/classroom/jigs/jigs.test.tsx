import { afterEach, expect, it, vi } from "vitest";
import { mount, unmountAll } from "../../../ui/overlay/testing";
import { JIG_ID, makeCode, makeJig, settle, textOf, type FakeClient } from "../testing";
import { Jigs } from "./jigs";

const fake = vi.hoisted((): FakeClient => ({ calls: [], answers: {} }));
vi.mock("../../../lib/async-loader", async () => (await import("../testing")).loaderOf(fake));
vi.mock("../../../ui/asset-card/asset-card", () => ({ AssetCard: () => <i>card</i> }));

afterEach(unmountAll);

const open = async (): Promise<void> => {
  mount(() => <Jigs />);
  await settle();
};
const links = (): [string | null, string][] => [...document.querySelectorAll("a")].map((link) => [link.getAttribute("href"), textOf(link)]);

it("links each JIG to its codes and its first five codes to their sessions (PB-Q-classroom-06)", async () => {
  const codes = [1, 2, 3, 4, 5, 6].map((index) => makeCode({ index, name: index === 2 ? null : `Class ${index}` }));
  fake.answers = { "jig.codes.JigsWithCodes": { jigs: [{ jig: makeJig(), codes }] } };
  await open();
  const jig = `/classroom/codes/${JIG_ID}`;
  expect(links()).toEqual([
    [jig, "card"],
    [`${jig}/000001/sessions`, "Class 1000001"],
    [`${jig}/000002/sessions`, "000002"],
    [`${jig}/000003/sessions`, "Class 3000003"],
    [`${jig}/000004/sessions`, "Class 4000004"],
    [`${jig}/000005/sessions`, "Class 5000005"],
    [jig, "See all"],
  ]);
  expect(document.querySelector("progress")).toBeNull();
});

it("keeps the progress bar after an error (PB-Q-classroom-04)", async () => {
  fake.answers = {};
  await open();
  expect(document.querySelector("progress")).not.toBeNull();
});
