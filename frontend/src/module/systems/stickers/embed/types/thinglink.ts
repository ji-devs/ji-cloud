// ThingLink cards (components/src/stickers/embed/types/thinglink.rs). Cases: types.test.ts.
// The pattern takes a "|", for links that were saved with one.
import { shareLinkParser, urlParser } from "./url";

const INVALID = "Not a valid Thinglink url";
const CARD_URL = shareLinkParser({
  shareUrlBase: "https://www.thinglink.com/card/",
  idLength: 19,
  id: /^[a-z|0-9]{19}$/,
  invalid: INVALID,
});
/** A scene is the same picture under a longer address; its card shows it. The ids of old ones have 18 digits. */
const SCENE_URL = /https:\/\/www\.thinglink\.com\/(?:view\/)?(?:scene|card)\/(\d{18,19})(?!\d)/;

export const THINGLINK_URL = urlParser((url) => CARD_URL.findId(url) ?? SCENE_URL.exec(url)?.[1], (id) => /^[a-z\d]+$/.test(id), INVALID);
