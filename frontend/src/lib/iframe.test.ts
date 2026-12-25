import { afterEach, describe, expect, it, vi } from "vitest";
import { wireFixtures } from "../contract/index";
import {
  assessReviewDealFromUrl,
  postReadyToPlayer,
  postToAssetEditor,
  postToJigEditor,
  postToJigPlayer,
  postToModulePlayer,
  postToPlayerPopup,
  readIframeMessage,
  shouldGetIframeData,
  VideoPlaybackReporter,
  type IframeReceiver,
} from "./iframe";
import { portingDefects } from "./crash";
import { goToUrl } from "./routes";

const golden = wireFixtures.iframeMessages;

afterEach(() => {
  vi.unstubAllGlobals();
  goToUrl("/");
});

/** The messages posted to this window (in a test it is its own top and parent). */
function posted(): Array<[unknown, unknown]> {
  const calls: Array<[unknown, unknown]> = [];
  vi.spyOn(window, "postMessage").mockImplementation(((message: unknown, target: unknown) => {
    calls.push([message, target]);
  }) as typeof window.postMessage);
  return calls;
}

const text = (value: unknown): string => JSON.stringify(value, (_key, inner: unknown) => (inner === undefined ? "<undefined>" : inner));

describe("senders write the old bytes and the old receivers read them", () => {
  const roundTrip = <M>(name: string, message: { data: M }, send: (data: M) => { ok: boolean }, receiver: IframeReceiver) => {
    it(name, () => {
      const calls = posted();
      expect(send(message.data)).toEqual({ ok: true, value: undefined });
      expect(calls).toHaveLength(1);
      expect(text(calls[0]?.[0])).toBe(text(message));
      expect(calls[0]?.[1]).toBe("*");
      expect(readIframeMessage(receiver, new MessageEvent("message", { data: calls[0]?.[0] }))).toStrictEqual(message.data);
    });
  };
  for (const [name, message] of Object.entries(golden.moduleToJigPlayer)) roundTrip(`module-to-jig-player/${name}`, message, postToJigPlayer, "jig-player");
  for (const [name, message] of Object.entries(golden.moduleToJigEditor)) roundTrip(`module-to-jig-editor/${name}`, message, postToJigEditor, "jig-editor-sidebar");
  for (const [name, message] of Object.entries(golden.moduleToAssetEditor)) roundTrip(`module-to-asset-editor/${name}`, message, postToAssetEditor, "asset-editor");
  for (const [name, message] of Object.entries(golden.assetPlayerToPlayerPopup)) roundTrip(`asset-player-to-player-popup/${name}`, message, postToPlayerPopup, "player-popup");

  for (const [name, message] of Object.entries(golden.jigToModulePlayer)) {
    it(`jig-to-module-player/${name}, for the frame's origin only`, () => {
      const calls = posted();
      expect(postToModulePlayer(window, message.data, "https://frame.example").ok).toBe(true);
      expect(text(calls[0]?.[0])).toBe(text(message));
      expect(calls[0]?.[1]).toBe("https://frame.example");
      expect(readIframeMessage("module-player-action", new MessageEvent("message", { data: calls[0]?.[0] }))).toStrictEqual(message.data);
    });
  }

  it("the ready message is IframeInit::empty()", () => {
    const calls = posted();
    expect(postReadyToPlayer().ok).toBe(true);
    expect(text(calls[0]?.[0])).toBe(text(golden.iframeInit.empty));
  });
});

describe("a refused post", () => {
  it("a post that throws is an error for the caller, not a crash", () => {
    const error = new DOMException("refused", "DataCloneError");
    vi.spyOn(window, "postMessage").mockImplementation(() => {
      throw error;
    });
    expect(postToJigPlayer("Next")).toEqual({ ok: false, error });
    expect(portingDefects()).toBe(0);
  });
});

describe("URL data", () => {
  it("iframe_data asks for the module data in a message", () => {
    expect(shouldGetIframeData()).toBe(false);
    goToUrl("/?iframe_data=true");
    expect(shouldGetIframeData()).toBe(true);
  });

  it("no assess & review parameters: no deal", () => {
    expect(assessReviewDealFromUrl()).toBeUndefined();
  });

  it("the questions and the seed of an assess & review deal", () => {
    const question = "00000000-0000-4000-8000-000000000001";
    goToUrl(`/?ar_deal=${question}&ar_seed=7`);
    expect(assessReviewDealFromUrl()).toEqual({ question_ids: [question], seed: 7n });
  });
});

describe("VideoPlaybackReporter", () => {
  it("reports changes only, under one video id, in a frame with a session", () => {
    goToUrl("/?video_playback_session=s-1");
    const calls = posted();
    const reporter = new VideoPlaybackReporter();
    reporter.setPlaying(false);
    reporter.setPlaying(true);
    reporter.setPlaying(true);
    reporter.setPlaying(false);
    const messages = calls.map(([message]) => (message as { data: { VideoPlaybackChanged: { session: string; video: string; playing: boolean } } }).data.VideoPlaybackChanged);
    expect(messages.map(({ session, playing }) => [session, playing])).toEqual([
      ["s-1", true],
      ["s-1", false],
    ]);
    expect(messages[0]?.video).toMatch(/^0(\.\d+)?$/);
    expect(messages[1]?.video).toBe(messages[0]?.video);
  });

  it("is silent without a session", () => {
    const calls = posted();
    new VideoPlaybackReporter().setPlaying(true);
    expect(calls).toEqual([]);
  });
});
