// Published Google spreadsheets (components/src/stickers/embed/types/google_sheet.rs). Cases: types.test.ts.
// The pattern takes a "|", for links that were saved with one.
import { shareLinkParser, WORD } from "./url";

export const GOOGLE_SHEET_URL = shareLinkParser({
  shareUrlBase: "https://docs.google.com/spreadsheets/d/e/",
  idLength: 86,
  id: new RegExp(`^2PACX-[${WORD}|\\-]{80}$`, "u"),
  invalid: "Not a valid Google Sheet url",
});
