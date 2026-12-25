// The KidZone characters, stickers and card pictures (frontend/apps/crates/components/src/kidzone/art.rs).
//
// Owns: imageUrl and the pictures under art/. They are small, so they ship inside the bundle rather than on the media
// server, and are shown from object URLs: no request is made for them.
// Consumers: ui/kidzone, pages/kids, pages/classroom/kidzones. Cases: art.test.ts.
import type { FeedbackSticker } from "../../contract/index";
import { index, unwrapOkJi } from "../../lib/crash";
import cardLogo from "./art/card-logo.png?inline";
import m0 from "./art/m0.png?inline";
import m1 from "./art/m1.png?inline";
import m2 from "./art/m2.png?inline";
import m3 from "./art/m3.png?inline";
import m4 from "./art/m4.png?inline";
import mascot from "./art/mascot.png?inline";
import s0 from "./art/s0.png?inline";
import s1 from "./art/s1.png?inline";
import s2 from "./art/s2.png?inline";
import s3 from "./art/s3.png?inline";
import s4 from "./art/s4.png?inline";
import s5 from "./art/s5.png?inline";

const CHARACTERS = [m0, m1, m2, m3, m4];
const STICKERS: Readonly<Record<FeedbackSticker, string>> = { loveIt: s0, starWork: s1, correct: s2, goodJob: s3, bravo: s4, keepWorking: s5 };

const DATA_URI = /^data:([^;,]+);base64,(.*)$/s;

const urls = new Map<string, string>();

/** image_url: an object URL for a picture of the bundle (a `?inline` import), made once for the life of the page. */
export function imageUrl(dataUri: string): string {
  const known = urls.get(dataUri);
  if (known !== undefined) return known;
  const [, type = "", base64 = ""] = DATA_URI.exec(dataUri) ?? unwrapOkJi<RegExpExecArray, string>({ ok: false, error: "not a picture" });
  const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  urls.set(dataUri, url);
  return url;
}

/** The picture of a student's character; any number has one (rem_euclid). */
export function characterUrl(character: number): string {
  const count = CHARACTERS.length;
  return imageUrl(index(CHARACTERS, ((character % count) + count) % count));
}

export function stickerUrl(sticker: FeedbackSticker): string {
  return imageUrl(STICKERS[sticker]);
}

export function mascotUrl(): string {
  return imageUrl(mascot);
}

export function cardLogoUrl(): string {
  return imageUrl(cardLogo);
}
