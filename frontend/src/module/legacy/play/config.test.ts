import { expect, it } from "vitest";
import * as config from "./config";

// entry/module/legacy/play/src/config.rs
it("the player's times and limits are those of the old one", () => {
  expect(config).toEqual(
    expect.objectContaining({
      MAX_WORKERS: 8,
      HINT_TIME_MS: 3000,
      ASK_QUESTION_WAIT_RE_ASK: 3000,
      WRONG_TRIES_UNTIL_HINT: 2,
      PUZZLE_DISTANCE_THRESHOLD: 0.05,
      PUZZLE_PREVIEW_DURATION: 1000,
      PUZZLE_PREVIEW_DELAY: 500,
      PUZZLE_FINISH_DELAY: 3000,
    }),
  );
});
