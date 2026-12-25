// Google forms (components/src/stickers/embed/types/google_form.rs). Cases: types.test.ts.
// Legacy behavior: the id pattern also takes "|" (frontend/apps/crates/components/src/stickers/embed/types/google_form.rs:101, PB-Q-embed-16).
import { shareLinkParser, WORD } from "./url";

export const GOOGLE_FORM_URL = shareLinkParser({
  shareUrlBase: "https://docs.google.com/forms/d/e/",
  idLength: 56,
  id: new RegExp(`^[${WORD}|\\-]{56}$`, "u"),
  invalid: "Not a valid Google Form url",
});
