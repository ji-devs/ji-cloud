import { expect, it } from "vitest";
import type { CoverContent } from "../../../contract/index";
import { defaultDesignBaseContent } from "../../../lib/module-body/design";
import { coverBody } from "./body";

const content = (editor_state: CoverContent["editor_state"]): CoverContent => ({ editor_state, base: defaultDesignBaseContent("Chalkboard"), audio: null, play_settings: { next: "Auto" } });

it("opens a cover that was stored on the preview step on the settings, and reads every other body as it is", () => {
  const read = (value: CoverContent | null) => coverBody.tryFromBody(coverBody.asBody({ content: value }));
  expect(read(content({ step: "Four", steps_completed: ["Three", "Four", "One"] }))).toEqual({ ok: true, value: { content: content({ step: "Three", steps_completed: ["Three", "One"] }) } });
  const stored = content({ step: "Two", steps_completed: ["One"] });
  expect(read(stored)).toEqual({ ok: true, value: { content: stored } });
  expect(read(null)).toEqual({ ok: true, value: { content: null } });
});
