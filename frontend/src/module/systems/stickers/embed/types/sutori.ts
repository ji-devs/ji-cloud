// Sutori stories (components/src/stickers/embed/types/sutori.rs). Cases: types.test.ts.
// Legacy behavior: this is the parser of Google spreadsheets, message included, so no Sutori link is ever accepted
// (frontend/apps/crates/components/src/stickers/embed/types/sutori.rs:63-99, PB-Q-embed-15).
import { shareLinkParser, WORD } from "./url";

export const SUTORI_URL = shareLinkParser({
  shareUrlBase: "https://docs.google.com/spreadsheets/d/e/",
  idLength: 86,
  id: new RegExp(`^2PACX-[${WORD}|\\-]{80}$`, "u"),
  invalid: "Not a valid Google Sheet url",
});
