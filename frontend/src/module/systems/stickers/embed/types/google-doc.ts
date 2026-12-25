// Published Google documents (components/src/stickers/embed/types/google_doc.rs). Cases: types.test.ts.
// Legacy behavior: the id pattern also takes "|" (frontend/apps/crates/components/src/stickers/embed/types/google_doc.rs:101, PB-Q-embed-16).
import { shareLinkParser, WORD } from "./url";

export const GOOGLE_DOC_URL = shareLinkParser({
  shareUrlBase: "https://docs.google.com/document/d/e/",
  idLength: 86,
  id: new RegExp(`^2PACX-[${WORD}|\\-]{80}$`, "u"),
  invalid: "Not a valid Google Doc url",
});
