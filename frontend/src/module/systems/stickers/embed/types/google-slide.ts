// Published Google presentations (components/src/stickers/embed/types/google_slide.rs). Cases: types.test.ts.
// Legacy behavior: the id pattern also takes "|" (frontend/apps/crates/components/src/stickers/embed/types/google_slide.rs:101, PB-Q-embed-16).
import { shareLinkParser, WORD } from "./url";

export const GOOGLE_SLIDE_URL = shareLinkParser({
  shareUrlBase: "https://docs.google.com/presentation/d/e/",
  idLength: 86,
  id: new RegExp(`^2PACX-[${WORD}|\\-]{80}$`, "u"),
  invalid: "Not a valid Google Slide url",
});
