import type { JSX } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EmbedHost, GroupsDesignSticker } from "../../../../contract/index";
import { handleCrash, portingDefects } from "../../../../lib/crash";
import { VideoPlaybackReporter } from "../../../../lib/iframe";
import { EMPTY_RESIZE_INFO, setResizeInfo } from "../../../../lib/stage";
import { CrashBoundary } from "../../../../ui/crash-boundary";
import { click, component, get, hasComponent, mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import type { VideoYoutubePlayerProps, YoutubeStateName } from "../../../../ui/video-youtube-player/video-youtube-player";
import { Stickers } from "../stickers";
import { StickerRaw, StickersRaw } from "../stickers-raw";
import { createBoard, embed, setStage, text } from "../testing";
import { StickerEmbedRaw } from "./embed-raw";
import { StickerEmbed } from "./embed";
import { EDITOR_EMBED_TAGS, PLAYER_EMBED_TAGS, VIDEO_EDITOR_EMBED_TAGS, VIDEO_PLAYER_EMBED_TAGS } from "./tags";
import { frameUrl, type FrameHostKind } from "./frame-url";

let player: VideoYoutubePlayerProps | undefined;
let playerState: YoutubeStateName | undefined;
const play = vi.fn();
vi.mock("../../../../ui/video-youtube-player/video-youtube-player", () => ({
  VideoYoutubePlayer: (props: VideoYoutubePlayerProps) => {
    player = props;
    props.handle?.({ play, pause: vi.fn(), playerState: () => playerState });
    return <span data-component="VideoYoutubePlayer" {...props.host} />;
  },
}));

// The crash is recorded and not thrown again, which would end the test run.
vi.mock("../../../../lib/crash", async (original) => ({ ...(await original<typeof import("../../../../lib/crash")>()), handleCrash: vi.fn() }));

let isScreenshot = false;
vi.mock("../../../../lib/screenshot", () => ({ isScreenshotUrl: () => isScreenshot }));

const video = { url: "https://youtu.be/UQosz5VNsjY", start_at: 3, end_at: null, captions: true, muted: false, autoplay: false, done_action: null } as const;
const SHEET = "2PACX-1vQJ_SKKAS4a6sZ8Qyb7SQk1EzXinWx00EBmDciSVTgNoOiYtRCKa3Gifgvfp715PgawB6q_tTc3E5u-";

beforeEach(() => {
  stubBrowser();
  isScreenshot = false;
  player = undefined;
  playerState = undefined;
  play.mockReset();
  vi.mocked(handleCrash).mockReset();
  setStage(0.5);
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  setResizeInfo(EMPTY_RESIZE_INFO);
});
const test = (id: string) => get(`[data-testid="${id}"]`, HTMLElement);
const has = (id: string): boolean => document.querySelector(`[data-testid="${id}"]`) !== null;

describe("in an editor", () => {
  function show(host: EmbedHost, onEnded?: () => void, embedTags = VIDEO_EDITOR_EMBED_TAGS) {
    const { stickers } = createBoard([{ Embed: embed(host) }]);
    const sticker = stickers.list.get()[0];
    if (sticker?.kind !== "Embed") throw new Error("no embed");
    const state = sticker.embed;
    mount(() => <StickerEmbed stickers={stickers} index={() => 0} embed={state} embedTags={embedTags} onEnded={onEnded} />);
    return state;
  }

  it("shows the thumbnail with a play button, and the box although nothing is selected", () => {
    show({ Youtube: video });
    const { style } = test("board.embedThumbnail");
    expect([style.left, style.top, style.width, style.height]).toEqual(["240px", "135px", "480px", "270px"]);
    expect(component("TransformBox").dataset["resizelevel"]).toBe("keep-aspect-ratio");
    expect(test("board.embedPlay").parentElement?.style.position).toBe("relative");
    expect(hasComponent("VideoYoutubePlayer")).toBe(false);
  });

  it("plays over the still view, and comes back after the end or a pause that lasts", () => {
    vi.useFakeTimers();
    const onEnded = vi.fn();
    const state = show({ Youtube: video }, onEnded);
    click(test("board.embedPlay"));
    expect(has("board.embedThumbnail")).toBe(false);
    expect([player?.videoId, player?.autoplay, player?.start, player?.captions, player?.loop]).toEqual(["UQosz5VNsjY", true, 3, true, false]);
    expect(component("VideoYoutubePlayer").style.display).toBe("block");
    playerState = "buffering";
    player?.onYoutubePaused?.();
    vi.advanceTimersByTime(300);
    expect(state.isPlaying.get()).toBe(true);
    playerState = "paused";
    player?.onYoutubePaused?.();
    vi.advanceTimersByTime(299);
    expect(state.isPlaying.get()).toBe(true);
    vi.advanceTimersByTime(1);
    flush();
    expect(has("board.embedThumbnail")).toBe(true);
    // The player stays in the page, hidden, and is told to go on.
    expect(component("VideoYoutubePlayer").style.display).toBe("none");
    play.mockClear();
    click(test("board.embedPlay"));
    expect(play).toHaveBeenCalledTimes(1);
    player?.onYoutubeEnded?.();
    flush();
    expect([state.isPlaying.get(), onEnded.mock.calls.length]).toEqual([false, 1]);
    player?.onYoutubePlaying?.();
    expect(state.isPlaying.get()).toBe(true);
  });

  it("does not mind a player that is not ready", () => {
    play.mockImplementation(() => {
      throw new TypeError("playVideo is not a function");
    });
    show({ Youtube: video });
    click(test("board.embedPlay"));
    expect(play).toHaveBeenCalled();
    expect(hasComponent("VideoYoutubePlayer")).toBe(true);
  });

  it("gives a playing page its bare id as the address", () => {
    show({ GoogleSheet: { url: SHEET } });
    expect(test("board.embedThumbnail").getAttribute("src")).toBe(`https://docs.google.com/spreadsheets/d/e/${SHEET}/pubhtml?widget=true&amp;headers=false`);
    click(test("board.embedPlay"));
    expect(test("board.embedPlayer").getAttribute("src")).toBe(SHEET);
    expect(test("board.embedPlayer").dataset["host"]).toBe("google-sheet");
  });
});

describe("of a kind without YouTube elements", () => {
  function edit(host: EmbedHost): void {
    const { stickers } = createBoard([{ Embed: embed(host) }]);
    mount(() => <Stickers stickers={stickers} embedTags={EDITOR_EMBED_TAGS} />);
  }

  it("the editor has an empty box in the place of the thumbnail, and nothing to play with", () => {
    edit({ Youtube: video });
    const box = test("board.embedThumbnail");
    expect([box.childNodes.length, box.style.left, box.style.width]).toEqual([0, "240px", "480px"]);
    expect([has("board.embedPlay"), hasComponent("VideoYoutubePlayButton"), hasComponent("VideoYoutubePlayer")]).toEqual([false, false, false]);
    expect(hasComponent("TransformBox")).toBe(true);
  });

  it("the editor shows the frame of another host, which cannot be played either", () => {
    edit({ GoogleSheet: { url: SHEET } });
    expect(test("board.embedThumbnail").getAttribute("src")).toBe(frameUrl("GoogleSheet", SHEET));
    expect([has("board.embedPlay"), hasComponent("VideoYoutubePlayButton")]).toEqual([false, false]);
  });

  it("the editor still crashes for a YouTube link without an id", () => {
    edit({ Youtube: { ...video, url: "https://example.com/" } });
    expect(vi.mocked(handleCrash)).toHaveBeenCalledTimes(1);
  });

  it("the player has an empty box, and the thumbnail in a screenshot", () => {
    const list: GroupsDesignSticker[] = [{ Embed: embed({ Youtube: video }) }];
    mount(() => <StickersRaw stickers={list} themeId="Chalkboard" embedTags={PLAYER_EMBED_TAGS} />);
    expect([test("board.embedPlayer").childNodes.length, test("board.embedPlayer").style.width, hasComponent("VideoYoutubePlayer")]).toEqual([0, "100%", false]);
    unmountAll();
    isScreenshot = true;
    mount(() => <StickersRaw stickers={list} themeId="Chalkboard" embedTags={PLAYER_EMBED_TAGS} />);
    expect(component("VideoYoutubeThumbnail").querySelector("img")).not.toBeNull();
    unmountAll();
    mount(() => <StickersRaw stickers={list} themeId="Chalkboard" embedTags={EDITOR_EMBED_TAGS} />);
    expect([test("board.embedThumbnail").childNodes.length, hasComponent("VideoYoutubeThumbnail")]).toEqual([0, false]);
  });
});

it.each<[FrameHostKind, string, string]>([
  ["Vimeo", "317852618", "https://player.vimeo.com/video/317852618"],
  ["GoogleDoc", SHEET, `https://docs.google.com/document/d/e/${SHEET}/pub?embedded=true`],
  ["GoogleForm", "1FAIpQLSeTmw5QSosWr6GoE93EPIXsAdzTnnMzRpQMT9XBawEUJVD_SA", "https://docs.google.com/forms/d/e/1FAIpQLSeTmw5QSosWr6GoE93EPIXsAdzTnnMzRpQMT9XBawEUJVD_SA/viewform?embedded=true"],
  ["GoogleSlide", SHEET, `https://docs.google.com/presentation/d/e/${SHEET}/embed`],
  ["Quizlet", "603057919", "https://quizlet.com/603057919/flashcards/embed"],
  ["Thinglink", "1460006433054523395", "https://www.thinglink.com/card/1460006433054523395"],
  ["Sutori", SHEET, `https://www.sutori.com/en/story/${SHEET}/embed`],
])("%s is shown at its own address", (kind, id, url) => {
  expect(frameUrl(kind, id)).toBe(url);
});

describe("in a player", () => {
  const setPlaying = () => vi.spyOn(VideoPlaybackReporter.prototype, "setPlaying").mockImplementation(() => undefined);

  it("reports when a YouTube video plays, stops and goes away", () => {
    const report = setPlaying();
    const onEnded = vi.fn();
    const { dispose } = mount(() => <StickerEmbedRaw embedTags={VIDEO_PLAYER_EMBED_TAGS} embed={embed({ Youtube: video })} opts={{ onEnded }} />);
    expect([player?.videoId, player?.autoplay, player?.start, player?.end]).toEqual(["UQosz5VNsjY", false, 3, null]);
    player?.onYoutubePlaying?.();
    player?.onYoutubePaused?.();
    player?.onYoutubeEnded?.();
    expect(report.mock.calls).toEqual([[true], [false], [false]]);
    expect(onEnded).toHaveBeenCalledTimes(1);
    dispose();
    flush();
    expect(report).toHaveBeenCalledTimes(4);
  });

  it("a video that plays pauses with the JIG player, and goes on with it", () => {
    mount(() => <StickerEmbedRaw embedTags={VIDEO_PLAYER_EMBED_TAGS} embed={embed({ Youtube: video })} />);
    const calls: string[] = [];
    player?.handle?.({ play: () => calls.push("play"), pause: () => calls.push("pause"), playerState: () => "playing" });
    const say = (data: string) => window.dispatchEvent(new MessageEvent("message", { data: { data } }));
    say("Pause");
    say("Play");
    expect(calls).toEqual([]);
    player?.onYoutubePlaying?.();
    say("Pause");
    player?.onYoutubePaused?.();
    say("Play");
    expect(calls).toEqual(["pause", "play"]);
  });

  it("gives the player every saved option", () => {
    mount(() => <StickerEmbedRaw embedTags={VIDEO_PLAYER_EMBED_TAGS} embed={embed({ Youtube: { ...video, start_at: null, end_at: 9, captions: false, muted: true, autoplay: true } })} />);
    expect([player?.start, player?.end, player?.captions, player?.muted, player?.autoplay, player?.loop]).toEqual([null, 9, false, true, true, false]);
  });

  it("does not report the end of a round of a loop", () => {
    const report = setPlaying();
    const onEnded = vi.fn();
    mount(() => <StickerEmbedRaw embedTags={VIDEO_PLAYER_EMBED_TAGS} embed={embed({ Youtube: { ...video, done_action: "Loop" } })} opts={{ onEnded }} />);
    expect(player?.loop).toBe(true);
    player?.onYoutubeEnded?.();
    expect([report.mock.calls.length, onEnded.mock.calls.length]).toEqual([0, 1]);
  });

  it("shows the thumbnail instead of the player in a screenshot", () => {
    isScreenshot = true;
    mount(() => <StickerEmbedRaw embedTags={VIDEO_PLAYER_EMBED_TAGS} embed={embed({ Youtube: video })} />);
    expect([has("board.embedThumbnail"), hasComponent("VideoYoutubePlayer")]).toEqual([true, false]);
  });

  it("pings the Vimeo frame as soon as it is in the page", () => {
    const postMessage = vi.fn();
    // Only postMessage is used of the frame's window.
    vi.spyOn(HTMLIFrameElement.prototype, "contentWindow", "get").mockReturnValue({ postMessage } as never);
    mount(() => <StickerEmbedRaw embedTags={VIDEO_PLAYER_EMBED_TAGS} embed={embed({ Vimeo: { ...video, url: "317852618" } })} />);
    expect(postMessage.mock.calls).toEqual([[{ method: "ping" }, "https://player.vimeo.com"]]);
  });

  it("listens to the Vimeo frame it shows, until it is removed", () => {
    const report = setPlaying();
    const { dispose } = mount(() => <StickerEmbedRaw embedTags={VIDEO_PLAYER_EMBED_TAGS} embed={embed({ Vimeo: { ...video, url: "317852618" } })} />);
    const frame = get("iframe", HTMLIFrameElement);
    expect(frame.style.display).toBe("block");
    const say = (data: unknown): void => {
      window.dispatchEvent(new MessageEvent("message", { data, origin: "https://player.vimeo.com", source: frame.contentWindow }));
    };
    const post = vi.spyOn(frame.contentWindow ?? window, "postMessage").mockImplementation(() => undefined);
    frame.dispatchEvent(new Event("load"));
    expect(post.mock.calls).toEqual([[{ method: "ping" }, "https://player.vimeo.com"]]);
    say({ event: "play" });
    expect(report.mock.calls).toEqual([[true]]);
    dispose();
    flush();
    expect(report.mock.calls).toEqual([[true], [false]]);
  });
});

describe("a saved sticker that cannot be shown", () => {
  const bad: [string, EmbedHost, string | RegExp][] = [
    ["Edpuzzle", { Edpuzzle: { url: "5f8e1b2c3d4e5f6a7b8c9d0e" } }, "not yet implemented"],
    ["Puzzel", { Puzzel: { url: "abc" } }, "not yet implemented"],
    ["a YouTube link without an id", { Youtube: { ...video, url: "https://example.com/" } }, /./],
    ["a Vimeo link without an id", { Vimeo: { ...video, url: "https://example.com/" } }, /./],
  ];
  /** The page with the sticker. The overlay of a crash takes its place in the document, but it lives on. */
  let view: HTMLElement;
  const stickers = () => view.querySelectorAll('[data-testid="board.sticker"]').length;
  const rest = () => view.querySelector("#rest")?.textContent;
  const crashes = () => vi.mocked(handleCrash).mock.calls.map(([error]) => (error instanceof Error ? error.message : String(error)));
  const page = (sticker: () => JSX.Element): void => {
    view = mount(() => (
      <CrashBoundary>
        <p id="rest">rest</p>
        {sticker()}
      </CrashBoundary>
    )).container;
  };

  it.each(bad)("%s is one routed crash, and the rest of the page stays", (_, host, message) => {
    page(() => <StickerRaw sticker={{ Embed: embed(host) }} themeId="Chalkboard" embedTags={VIDEO_PLAYER_EMBED_TAGS} />);
    expect(crashes()).toEqual([expect.stringMatching(message)]);
    expect(portingDefects()).toBe(0);
    expect([stickers(), rest()]).toEqual([0, "rest"]);
  });

  it("crashes the same way in a screenshot", () => {
    isScreenshot = true;
    page(() => <StickerEmbedRaw embedTags={VIDEO_PLAYER_EMBED_TAGS} embed={embed({ Youtube: { ...video, url: "https://example.com/" } })} />);
    expect([crashes().length, portingDefects(), stickers(), rest()]).toEqual([1, 0, 0, "rest"]);
  });

  it("shows the good ones of a list without a bad one", () => {
    page(() => <StickersRaw stickers={[text("a"), { Embed: embed({ Quizlet: { url: "603057919" } }) }]} themeId="Chalkboard" embedTags={VIDEO_PLAYER_EMBED_TAGS} />);
    expect([crashes(), stickers()]).toEqual([[], 2]);
  });

  it.each(bad)("%s takes the stickers drawn with it, in one crash", (_, host) => {
    const list: GroupsDesignSticker[] = [text("a"), { Embed: embed(host) }, { Embed: embed(host) }, text("b")];
    page(() => <StickersRaw stickers={list} themeId="Chalkboard" embedTags={VIDEO_PLAYER_EMBED_TAGS} />);
    expect([crashes().length, portingDefects(), stickers(), rest()]).toEqual([1, 0, 0, "rest"]);
  });
});
