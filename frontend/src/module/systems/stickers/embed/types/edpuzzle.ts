// Edpuzzle links (components/src/stickers/embed/types/edpuzzle.rs). Cases: types.test.ts.
// Legacy behavior: the id pattern also takes "|", and the link needs "www." and "/card/", which the site's own links do not have
// (frontend/apps/crates/components/src/stickers/embed/types/edpuzzle.rs:57-99, PB-Q-embed-16).
import { shareLinkParser } from "./url";

export const EDPUZZLE_URL = shareLinkParser({
  shareUrlBase: "https://www.edpuzzle.com/card/",
  idLength: 19,
  id: /^[a-z|0-9]{19}$/,
  invalid: "Not a valid Edpuzzle url",
});
