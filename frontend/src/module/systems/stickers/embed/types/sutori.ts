// Sutori stories (components/src/stickers/embed/types/sutori.rs). Cases: types.test.ts.
// Not offered in the picker, so no new link comes here. This is the parser of Google spreadsheets, message included: it
// does not know the links of Sutori itself.
import { shareLinkParser, WORD } from "./url";

export const SUTORI_URL = shareLinkParser({
  shareUrlBase: "https://docs.google.com/spreadsheets/d/e/",
  idLength: 86,
  id: new RegExp(`^2PACX-[${WORD}|\\-]{80}$`, "u"),
  invalid: "Not a valid Google Sheet url",
});
