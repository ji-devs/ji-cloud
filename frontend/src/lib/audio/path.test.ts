import { describe, expect, it } from "vitest";
import { AUDIO_FEEDBACK_NEGATIVE, AUDIO_FEEDBACK_NEGATIVE_DEFAULT, AUDIO_FEEDBACK_POSITIVE, AUDIO_FEEDBACK_POSITIVE_DEFAULT } from "./feedback";
import { audioPathBackground, audioPathCdn, audioPathLib, audioPathNegative, audioPathPositive, audioPathUrl } from "./path";

const ID = "00000000-0000-4000-8000-0000000000a1";

describe("audio paths", () => {
  it("library, CDN and plain URLs", () => {
    expect(audioPathLib({ id: ID, lib: "User" }).url).toBe(`http://localhost:9000/test-bucket/media/user/${ID}/audio.mp3`);
    expect(audioPathCdn("module/x.mp3").url).toBe("http://localhost:4102/audio/module/x.mp3");
    expect(audioPathUrl("https://a/b.mp3")).toEqual({ url: "https://a/b.mp3" });
  });

  it("the JIG's background and feedback sounds (mixer.rs:491-633)", () => {
    expect(audioPathBackground("funForKids").url).toBe("http://localhost:4102/audio/music-loop/fun-for-kids.mp3");
    expect(audioPathBackground("jigzi1").url).toBe("http://localhost:4102/audio/music-loop/jigzi1.mp3");
    expect(audioPathBackground("legacySunAndNoClouds").url).toBe("http://localhost:4102/audio/music-loop/legacy-sun-and-no-clouds.mp3");
    expect(audioPathPositive("voicesHurray").url).toBe("http://localhost:4102/audio/module/feedback-positive/voices-hurray.mp3");
    expect(audioPathNegative("jumpWrong").url).toBe("http://localhost:4102/audio/module/feedback-negative/jump-wrong.mp3");
  });
});

describe("feedback lists (shared jig.rs:374-479)", () => {
  it("twelve of each, and the defaults", () => {
    expect(new Set(AUDIO_FEEDBACK_POSITIVE).size).toBe(12);
    expect(new Set(AUDIO_FEEDBACK_NEGATIVE).size).toBe(12);
    expect(AUDIO_FEEDBACK_POSITIVE_DEFAULT).toEqual(["voiceYippee", "xylophone"]);
    expect(AUDIO_FEEDBACK_NEGATIVE_DEFAULT).toEqual(["boing", "buzz", "jumpWrong"]);
  });
});
