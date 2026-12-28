// Typed mirror of fixtures/audio-mixer-messages.json: audio mixer messages. Written from the golden by the tooling that captured it; the
// tests check that it equals the golden, and tsc checks it against the hand-written types. Do not edit.
import type { AudioMessageFromTop, AudioMessageToTop } from "../audio-mixer.ts";
import type { IframeAction } from "../iframe.ts";

export const audioToTop = {
  "play": {
    data: {
      Play: {
        url: "http://localhost:4292/audio/user/00000000-0000-4000-8000-0000000000a1.mp3",
        auto_play: true,
        is_loop: false,
        settle_on_error: false,
        handle_id: "0.25",
      },
    },
  } satisfies IframeAction<AudioMessageToTop>,
  "play-loop-settle": {
    data: {
      Play: {
        url: "https://media.jigzi.org/audio/bg.mp3",
        auto_play: false,
        is_loop: true,
        settle_on_error: true,
        handle_id: "0.5",
      },
    },
  } satisfies IframeAction<AudioMessageToTop>,
  "init-silently": {
    data: "InitSilently",
  } satisfies IframeAction<AudioMessageToTop>,
  "pause-handle-called": {
    data: {
      PauseHandleCalled: "0.25",
    },
  } satisfies IframeAction<AudioMessageToTop>,
  "play-handle-called": {
    data: {
      PlayHandleCalled: "0.25",
    },
  } satisfies IframeAction<AudioMessageToTop>,
  "pause-all-empty": {
    data: {
      PauseAll: {
        except: [],
      },
    },
  } satisfies IframeAction<AudioMessageToTop>,
  "pause-all-one": {
    data: {
      PauseAll: {
        except: [
          "0.25",
        ],
      },
    },
  } satisfies IframeAction<AudioMessageToTop>,
  "play-all-empty": {
    data: {
      PlayAll: {
        except: [],
      },
    },
  } satisfies IframeAction<AudioMessageToTop>,
  "play-all-one": {
    data: {
      PlayAll: {
        except: [
          "0.5",
        ],
      },
    },
  } satisfies IframeAction<AudioMessageToTop>,
  "handle-dropped": {
    data: {
      HandleDropped: "0.25",
    },
  } satisfies IframeAction<AudioMessageToTop>,
  "broadcast-context-available": {
    data: "BroadcastContextAvailable",
  } satisfies IframeAction<AudioMessageToTop>,
};

export const audioFromTop = {
  "done-playing": {
    data: {
      DonePlaying: "0.25",
    },
  } satisfies IframeAction<AudioMessageFromTop>,
  "context-available-true": {
    data: {
      ContextAvailable: true,
    },
  } satisfies IframeAction<AudioMessageFromTop>,
  "context-available-false": {
    data: {
      ContextAvailable: false,
    },
  } satisfies IframeAction<AudioMessageFromTop>,
};
