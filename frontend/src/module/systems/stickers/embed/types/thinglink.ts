// ThingLink cards (components/src/stickers/embed/types/thinglink.rs). Cases: types.test.ts.
// The pattern takes a "|", for links that were saved with one.
import { shareLinkParser } from "./url";

export const THINGLINK_URL = shareLinkParser({
  shareUrlBase: "https://www.thinglink.com/card/",
  idLength: 19,
  id: /^[a-z|0-9]{19}$/,
  invalid: "Not a valid Thinglink url",
});
