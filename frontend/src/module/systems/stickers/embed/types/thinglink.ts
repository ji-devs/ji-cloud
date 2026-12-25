// ThingLink cards (components/src/stickers/embed/types/thinglink.rs). Cases: types.test.ts.
// Legacy behavior: the id pattern also takes "|" (frontend/apps/crates/components/src/stickers/embed/types/thinglink.rs:101, PB-Q-embed-16).
import { shareLinkParser } from "./url";

export const THINGLINK_URL = shareLinkParser({
  shareUrlBase: "https://www.thinglink.com/card/",
  idLength: 19,
  id: /^[a-z|0-9]{19}$/,
  invalid: "Not a valid Thinglink url",
});
