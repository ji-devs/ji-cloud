import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { DoneAction, EmbedHost, GroupsDesignSticker } from "../../../../../../contract/index";
import { defaultDesignBaseContent, newYoutubeEmbed, textFromStr } from "../../../../../../lib/module-body/design";
import { createMutable } from "../../../../../../lib/mutable";
import { mount, stubBrowser, unmountAll } from "../../../../../../ui/overlay/testing";
import type { VideoYoutubePlayerProps } from "../../../../../../ui/video-youtube-player/video-youtube-player";
import type { ModulePlayPhase } from "../../../../../shell/play/entry/state";
import { newEmbed } from "../../../../../systems/stickers/embed/types/types";
import { setStage } from "../../../../../systems/stickers/testing";
import { BaseView } from "./base";
import { createBase, type Base } from "./state";

vi.mock("../../../../../../lib/audio/mixer");
let player: VideoYoutubePlayerProps | undefined;
vi.mock("../../../../../../ui/video-youtube-player/video-youtube-player", () => ({
  VideoYoutubePlayer: (props: VideoYoutubePlayerProps) => {
    player = props;
    return <span data-component="VideoYoutubePlayer" {...props.host} />;
  },
}));

const ID = "00000000-0000-4000-8000-0000000000a0";

beforeEach(() => {
  stubBrowser();
  player = undefined;
  setStage(1);
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

const embed = (host: EmbedHost): GroupsDesignSticker => ({ Embed: newEmbed(host) });
const youtube = (done_action: DoneAction | null) => ({ ...newYoutubeEmbed("UQosz5VNsjY"), done_action });
const TEXT: GroupsDesignSticker = { Text: textFromStr("a") };

function makeBase(...stickers: GroupsDesignSticker[]): Base {
  return createBase({
    assetId: { jigId: ID },
    moduleId: ID,
    stableModuleId: ID,
    asset: {} as never,
    raw: { content: { base: { ...defaultDesignBaseContent("Chalkboard"), stickers, backgrounds: { layer_1: { Color: { r: 1, g: 2, b: 3, a: 255 } }, layer_2: null } } } },
    source: "Load",
    themeId: "Chalkboard",
    playPhase: createMutable<ModulePlayPhase>("Playing"),
  });
}
function show(...stickers: GroupsDesignSticker[]) {
  const base = makeBase(...stickers);
  const { container } = mount(() => <BaseView base={base} />);
  flush();
  return { container, playPhase: base.playPhase };
}

it("shows the stickers in their order over the background, with the video player", () => {
  const { container } = show(TEXT, embed({ Youtube: youtube(null) }));
  const root = container.firstElementChild;
  expect(root?.getAttribute("data-slot")).toBe("main");
  expect([...container.querySelectorAll('[data-testid="board.sticker"]')].map((sticker) => sticker.getAttribute("data-sticker"))).toEqual(["text", "embed"]);
  expect(container.querySelector('[style*="background-color"]')).not.toBeNull();
  expect(player?.videoId).toBe("UQosz5VNsjY");
});

it.each([
  ["Next", { Ending: "Next" }],
  ["Loop", "Playing"],
  [null, "Playing"],
] as const)("the end of a video with the action %s leaves the phase %o", (action, phase) => {
  const { playPhase } = show(embed({ Youtube: youtube(action) }));
  player?.onYoutubeEnded?.();
  expect(playPhase.get()).toEqual(phase);
  const ended = playPhase.get();
  player?.onYoutubeEnded?.();
  // Not ended twice: the student would skip an activity.
  expect(playPhase.get()).toBe(ended);
});

it("does not go on after a Vimeo video that is set to", () => {
  const { container, playPhase } = show(embed({ Vimeo: { ...youtube("Next"), url: "123456789" } }));
  expect(container.querySelector("iframe")?.getAttribute("src")).toBe("https://player.vimeo.com/video/123456789");
  const source = container.querySelector("iframe")?.contentWindow ?? null;
  expect(source).not.toBeNull();
  window.dispatchEvent(new MessageEvent("message", { origin: "https://player.vimeo.com", source, data: { event: "ended" } }));
  flush();
  expect(playPhase.get()).toBe("Playing");
});

it("reads the old name of the YouTube host", () => {
  const { playPhase } = show({ embed: { host: { youtube: youtube("Next") }, transform: newEmbed({ Youtube: youtube(null) }).transform } } as never);
  player?.onYoutubeEnded?.();
  expect(playPhase.get()).toEqual({ Ending: "Next" });
});

it("an embed that cannot be shown takes nothing else away", () => {
  const { container } = show(TEXT, embed({ Edpuzzle: { url: "x" } }), embed({ Youtube: { ...youtube(null), url: "x" } }));
  expect(container.querySelectorAll('[data-testid="board.sticker"]')).toHaveLength(3);
  expect(player).toBeUndefined();
});

it("a video that starts by itself waits for the start of the play", () => {
  const base = makeBase(embed({ Youtube: { ...youtube(null), autoplay: true } }));
  base.playPhase.set("PreStart");
  mount(() => <BaseView base={base} />);
  flush();
  expect(player?.autoplay).toBe(false);
  base.playPhase.set("Playing");
  flush();
  expect(player?.autoplay).toBe(true);
});

it("a saved hide, show or hover effect works", () => {
  const { container } = show({ Text: { ...textFromStr("a"), hidden: { UntilClick: "FadeInTop" }, hover_animation: "Buzz" } });
  expect(container.querySelector('[data-testid="board.stickerHide"]')?.hasAttribute("data-visible")).toBe(false);
  expect(container.querySelector('[data-testid="board.stickerHover"]')).not.toBeNull();
});
