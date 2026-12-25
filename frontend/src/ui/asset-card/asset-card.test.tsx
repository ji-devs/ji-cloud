import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fixtures, type Asset, type JigResponse, type PlaylistResponse, type ResourceResponse } from "../../contract/index";
import { AssetCard, type AssetCardProps } from "./asset-card";
import { assetAgeRanges, assetCover, assetId, assetPlays, assetType, firstResource } from "./asset-fields";

vi.mock("../share-asset/share-asset", () => ({ ShareAsset: () => <button data-testid="share">share</button> }));
vi.mock("../module-thumbnail/module-thumbnail", () => ({ ModuleThumbnail: () => null }));
vi.mock("../../lib/metadata", () => ({
  getAgeRanges: () => Promise.resolve([]),
  getResourceTypes: () => Promise.resolve([{ id: "type-1", display_name: "Lesson plan" }]),
}));

const JIG: JigResponse = fixtures.jigResponse;
const { modules: _modules, ...DATA } = JIG.jigData;
const PLAYLIST: PlaylistResponse = {
  id: "p1",
  publishedAt: null,
  creatorId: null,
  authorId: null,
  authorName: null,
  likes: 0,
  plays: 4,
  liveUpToDate: true,
  isLiked: false,
  shareUrl: "",
  studentShareUrl: "",
  adminData: { ...JIG.adminData },
  playlistData: { ...DATA, cover: null, items: ["j1"] },
};
const RESOURCE: ResourceResponse = {
  id: "r1",
  publishedAt: null,
  creatorId: null,
  authorId: null,
  authorName: null,
  likes: 2,
  views: 9,
  liveUpToDate: true,
  isLiked: false,
  adminData: { ...JIG.adminData },
  resourceData: {
    ...DATA,
    cover: null,
    additionalResources: [{ id: "a1", displayName: "", resourceTypeId: "type-1", link: "https://example.org/x" }],
  },
};

let dispose: (() => void) | undefined;
let outsideClicks = 0;
const count = (): void => {
  outsideClicks += 1;
};
beforeEach(() => {
  outsideClicks = 0;
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

function show(asset: Asset, props: Partial<AssetCardProps> = {}): HTMLElement {
  const root = document.createElement("div");
  document.body.appendChild(root);
  dispose = render(
    () => (
      <a href="#x" onClick={count}>
        <AssetCard asset={asset} {...props} />
      </a>
    ),
    root,
  );
  flush();
  const card = root.querySelector<HTMLElement>('[data-component="AssetCard"]');
  if (card === null) throw new Error("no card");
  return card;
}

const slot = (card: Element, name: string) => [...card.querySelectorAll(`[data-slot="${name}"]`)];

it("leaves out counts of zero", () => {
  expect(show({ playlist: PLAYLIST }).textContent).toMatch(/Plays\s*4/);
  dispose?.();
  document.body.innerHTML = "";
  const card = show({ jig: { ...JIG, plays: 0, likes: 0 } });
  expect(card.textContent).not.toContain("Plays");
  expect(card.textContent).not.toContain("Likes");
});

it("counts a playlist's items as units and names a resource's type once the metadata is in", async () => {
  expect(slot(show({ playlist: PLAYLIST }), "middle-indicator")[0]?.textContent).toBe("1 Units");
  dispose?.();
  document.body.innerHTML = "";
  const card = show({ resource: RESOURCE });
  expect(card.textContent).toMatch(/Views\s*9/);
  expect(slot(card, "middle-indicator")[0]?.textContent).toBe("");
  await new Promise((resolve) => setTimeout(resolve, 0));
  flush();
  expect(slot(card, "middle-indicator")[0]?.textContent).toBe("Lesson plan");
});

it("shows the ages with their icon, or their empty place (PB-Q-classroom-38), once the metadata is in", async () => {
  for (const emptyAges of [false, true]) {
    const card = show({ jig: { ...JIG, jigData: { ...JIG.jigData, ageRanges: [] } } }, { emptyAges });
    expect(slot(card, "ages")).toHaveLength(0);
    await new Promise((resolve) => setTimeout(resolve, 0));
    flush();
    expect(slot(card, "ages")).toHaveLength(1);
    expect([slot(card, "ages")[0]?.textContent.trim(), card.querySelectorAll('[data-slot="ages"] img').length]).toEqual(emptyAges ? ["", 0] : ["All Ages", 1]);
    dispose?.();
    document.body.innerHTML = "";
  }
});

it("has a middle indicator for a JIG only with a badge", () => {
  expect(show({ jig: JIG }).hasAttribute("data-has-middle-indicator")).toBe(false);
  dispose?.();
  document.body.innerHTML = "";
  expect(slot(show({ jig: JIG }, { jigBadge: "New" }), "middle-indicator")[0]?.textContent).toBe("New");
});

it("shows Draft, Private and the share button as the status", () => {
  const card = show(
    { jig: { ...JIG, liveUpToDate: false, jigData: { ...JIG.jigData, privacyLevel: "private" } } },
    { bottomIndicator: "Status", dense: true },
  );
  expect(slot(card, "bottom-indicator").map((e) => e.textContent.trim())).toEqual(["Draft", "Private", "share"]);
  expect(card.hasAttribute("data-dense")).toBe(true);
  dispose?.();
  document.body.innerHTML = "";
  const live = show({ jig: { ...JIG, liveUpToDate: true, jigData: { ...JIG.jigData, privacyLevel: "public" } } }, { bottomIndicator: "Status" });
  expect(slot(live, "bottom-indicator")).toHaveLength(1);
});

it("keeps the menu's clicks from the link around the card; the share button's only do not follow it", () => {
  const card = show({ jig: JIG }, { bottomIndicator: "Status", menu: <button data-testid="menu">menu</button> });
  const click = (id: string): MouseEvent => {
    const event = new MouseEvent("click", { bubbles: true, cancelable: true });
    card.querySelector(`[data-testid="${id}"]`)?.dispatchEvent(event);
    return event;
  };
  expect(click("menu").defaultPrevented).toBe(true);
  expect(outsideClicks).toBe(0);
  expect(click("share").defaultPrevented).toBe(true);
  expect(outsideClicks).toBe(1);
});

it("reads the fields of each type", () => {
  expect([assetId({ jig: JIG }), assetType({ jig: JIG })]).toEqual([{ jigId: JIG.id }, "jig"]);
  expect(assetCover({ jig: JIG })).toBe(JIG.jigData.modules[0] ?? null);
  expect(assetPlays({ resource: RESOURCE })).toBe(9);
  expect(firstResource({ resource: RESOURCE })?.id).toBe("a1");
  expect(firstResource({ playlist: PLAYLIST })).toBeUndefined();
  expect(assetAgeRanges({ jig: JIG })).toBe(JIG.jigData.ageRanges);
});
