import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { PlaylistPlayerOptions } from "../../../../contract/index";
import { click, get, mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { JIG_ID, moduleId } from "../jig/testing";
import { makePlaylist, namedJig, PLAYLIST_ID } from "../testing";
import { PlaylistPlayer } from "./playlist-player";

const mock = vi.hoisted(() => ({ noAuth: vi.fn(), withAuth: vi.fn(), post: vi.fn(), dialog: vi.fn(), can: vi.fn(() => true), inFrame: vi.fn(() => true) }));
vi.mock("../../../../lib/iframe", async (original) => ({ ...(await original<object>()), postToPlayerPopup: mock.post }));
vi.mock("../jig/in-frame", () => ({ isInFrame: mock.inFrame }));
vi.mock("../../../../ui/share-asset/share-asset", () => ({ ShareAsset: () => null }));
vi.mock("../../../../lib/paywall", () => ({ canPlayJig: mock.can }));
vi.mock("../../../../ui/paywall-dialog/paywall-dialog", () => ({ dialogPremium: mock.dialog }));
const popups = vi.hoisted(() => [] as { assetId: object; playerOptions: { Jig: { is_student: boolean; quota: boolean } }; onClose: () => void }[]);
vi.mock("../../../../ui/player-popup/player-popup", () => ({
  PlayerPopup: (props: (typeof popups)[number]) => {
    popups.push(props);
    return <b>popup</b>;
  },
}));
vi.mock("../../../../lib/async-loader", () => ({
  createAsyncLoader: () => ({
    load: (task: (run: <T>(wait: T) => T, client: object) => Promise<void>) => void task((wait) => wait, { noAuth: mock.noAuth, withAuth: mock.withAuth }),
    cancel: () => undefined,
  }),
}));

const SECOND = moduleId(2);
const OPTIONS: PlaylistPlayerOptions = { draft_or_live: "Live", is_student: true };
const items = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-component="PlaylistItem"]')];

beforeEach(() => {
  stubBrowser();
  vi.clearAllMocks();
  mock.can.mockReturnValue(true);
  popups.length = 0;
  mock.withAuth.mockResolvedValue({ ok: true, value: { resource_types: [] } });
  mock.noAuth.mockImplementation((key: string, path: { jig_id: string }) =>
    Promise.resolve({ ok: true, value: key.startsWith("playlist.") ? makePlaylist([JIG_ID, SECOND]) : namedJig(path.jig_id, path.jig_id === JIG_ID ? "One" : "Two") }),
  );
});
afterEach(unmountAll);

async function open(options = OPTIONS): Promise<void> {
  mount(() => <PlaylistPlayer playlistId={PLAYLIST_ID} options={options} />);
  await new Promise((resolve) => setTimeout(resolve));
  flush();
}

it("opens an item: its popup, a mark, and the parent hides its X until it closes", async () => {
  await open();
  expect(mock.noAuth.mock.calls).toEqual([["playlist.GetLive", { playlist_id: PLAYLIST_ID }], ["jig.GetLive", { jig_id: JIG_ID }], ["jig.GetLive", { jig_id: SECOND }]]);
  expect(items().map((item) => item.textContent.replace(/\s+/g, " ").trim())).toEqual(["1 One", "2 Two"]);
  click(items()[1] as HTMLElement);
  expect(items().map((item) => item.dataset["done"])).toEqual([undefined, ""]);
  expect(popups[0]).toMatchObject({ assetId: { jigId: SECOND }, playerOptions: { Jig: { is_student: true, quota: true } } });
  expect(mock.post.mock.calls).toEqual([[{ CloseButtonShown: false }]]);
  popups[0]?.onClose();
  flush();
  expect(document.querySelector("b")).toBeNull();
  expect(mock.post).toHaveBeenLastCalledWith({ CloseButtonShown: true });
});

it("opens the first JIG by the large button, marks it and tells the page around it", async () => {
  await open();
  click(get('[data-slot="play"]', HTMLElement));
  expect(popups[0]?.assetId).toEqual({ jigId: JIG_ID });
  expect(items()[0]?.dataset["done"]).toBe("");
  expect(mock.post).toHaveBeenCalledWith({ CloseButtonShown: false });
});

it("asks for the draft of the playlist and still for published JIGs", async () => {
  await open({ ...OPTIONS, draft_or_live: "Draft" });
  expect(mock.noAuth.mock.calls.map(([key]) => key as string)).toEqual(["playlist.GetDraft", "jig.GetLive", "jig.GetLive"]);
});

it("shows only the paywall when the person may not play it, but never a student (C-guard-paywall-play-playlist)", async () => {
  mock.can.mockReturnValue(false);
  await open({ ...OPTIONS, is_student: false });
  expect(mock.dialog).toHaveBeenCalledTimes(1);
  expect(document.querySelector('[data-component="PlaylistMain"]')).toBeNull();
  expect(mock.noAuth).toHaveBeenCalledTimes(1);
  await open();
  expect(mock.dialog).toHaveBeenCalledTimes(1);
  expect(document.querySelector('[data-component="PlaylistMain"]')).not.toBeNull();
});
