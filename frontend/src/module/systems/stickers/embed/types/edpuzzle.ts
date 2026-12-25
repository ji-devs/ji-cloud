// Edpuzzle links (components/src/stickers/embed/types/edpuzzle.rs). Cases: types.test.ts.
// Not offered in the picker, so no new link comes here. Its own links have another form, which this parser does not know.
import { shareLinkParser } from "./url";

export const EDPUZZLE_URL = shareLinkParser({
  shareUrlBase: "https://www.edpuzzle.com/card/",
  idLength: 19,
  id: /^[a-z|0-9]{19}$/,
  invalid: "Not a valid Edpuzzle url",
});
