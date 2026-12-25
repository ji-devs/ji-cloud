// Google forms (components/src/stickers/embed/types/google_form.rs). Cases: types.test.ts.
// The pattern takes a "|", for links that were saved with one.
import { shareLinkParser, WORD } from "./url";

export const GOOGLE_FORM_URL = shareLinkParser({
  shareUrlBase: "https://docs.google.com/forms/d/e/",
  idLength: 56,
  id: new RegExp(`^[${WORD}|\\-]{56}$`, "u"),
  invalid: "Not a valid Google Form url",
});
